/* Web Audio synthesizer; no editor or persistence dependencies. */
(function (root) {
'use strict';
const E=root.FeltEnvelope;
class FeltSynth {
  constructor(params,bpm,instrument='soft',envelope=null,sample=null) {
    this.sample=sample;
    this.instrument=instrument; this.envelope=E.normalize(envelope); this.params=params.slice(); this.bpm=bpm; this.muted=false; this.volume=100; this.context=null; this.voices=new Set();
  }
  async resume(sharedContext=null,output=null) {
    if(!this.context) {
      const Ctor=window.AudioContext||window.webkitAudioContext;
      if(!Ctor) throw new Error('Web Audio unavailable');
      const ac=this.context=sharedContext||new Ctor();
      this.master=ac.createGain(); this.master.gain.value=this.muted?0:.55*this.volume/100;
      const comp=ac.createDynamicsCompressor(); comp.threshold.value=-18; comp.ratio.value=4;
      this.analyser=ac.createAnalyser(); this.analyser.fftSize=1024;
      this.master.connect(comp).connect(this.analyser).connect(output||ac.destination);
      this.dry=ac.createGain(); this.dry.gain.value=.7; this.dry.connect(this.master);
      this.wet=ac.createGain(); this.wet.connect(this.master);
      this.delay=ac.createDelay(2); this.feedback=ac.createGain(); this.feedback.gain.value=.32;
      const lp=ac.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=2400;
      this.delay.connect(lp).connect(this.feedback).connect(this.delay); lp.connect(this.wet);
      this.effects();
    }
    if(typeof this.context.startRendering!=='function')await this.context.resume();
    return this.context;
  }
  settings(params,bpm) {
    this.params=params.slice();this.bpm=bpm;this.effects();
    if(this.instrument==='harmonium'&&this.context){
      for(const v of this.voices)v.shape?.(this.params,this.context.currentTime);
    }
    if(this.instrument==='atmosphere'&&this.context)for(const v of this.voices)if(v.atmosphere){
      const {kind,filter,body,motion,depth}=v.atmosphere,p=this.params.map(x=>x/100),now=this.context.currentTime;
      filter.frequency.setTargetAtTime(Math.min(this.context.sampleRate*.44,[900,4500,600,8700,1400,650][kind]*Math.pow(2,(.5-p[1])*2.8)),now,.08);
      body.gain.setTargetAtTime(.25+p[0]*.75,now,.08);
      motion.frequency.setTargetAtTime(.075+p[4]*.65,now,.08);
      depth.gain.setTargetAtTime(p[4]*(.25+p[0]*.75)*.28,now,.08);
    }
  }
  setEnvelope(envelope){this.envelope=E.normalize(envelope);}
  effects() {
    if(!this.context)return;
    const t=this.context.currentTime;
    this.wet.gain.setTargetAtTime(this.params[5]/100*.6,t,.1);
    this.delay.delayTime.setTargetAtTime(60/this.bpm*.75,t,.15);
    this.feedback.gain.setTargetAtTime(.15+this.params[5]/100*.42,t,.15);
  }
  setMuted(muted) {
    this.muted=muted;
    this.updateGain();
  }
  setVolume(volume){this.volume=volume;this.updateGain();}
  updateGain(){if(this.context)this.master.gain.setTargetAtTime(this.muted?0:.55*this.volume/100,this.context.currentTime,.035);}
  dispose(){this.stopAll();if(this.context){this.master.disconnect();this.analyser.disconnect();this.feedback.disconnect();this.delay.disconnect();}}
  voice(m,t,duration,velocity=96) {
    if(this.instrument==='harmonium')return this.reedVoice(m,t,duration,velocity);
    if(this.instrument==='sample')return this.sampleVoice(m,t,duration,velocity);
    if(this.instrument==='atmosphere')return this.atmosphereVoice(t,duration,velocity);
    if(this.instrument==='piano-original')return this.originalPiano(m,t,duration,velocity);
    if(this.instrument==='piano')return this.pianoVoice(m,t,duration,velocity);
    if(this.instrument==='ghost')return this.ghostVoice(m,t,duration,velocity);
    const ac=this.context;if(!ac)return null;
    const p=this.params.map(x=>x/100),f=440*Math.pow(2,(m-69)/12),
      env=ac.createGain(),filter=ac.createBiquadFilter(),a=ac.createOscillator(),b=ac.createOscillator(),
      sub=ac.createOscillator(),ag=ac.createGain(),bg=ac.createGain(),sg=ac.createGain(),lfo=ac.createOscillator(),lg=ac.createGain();
    a.type=p[0]<.33?'sine':p[0]<.66?'triangle':'sawtooth';b.type=p[0]<.5?'triangle':'sawtooth';sub.type='sine';
    a.frequency.value=b.frequency.value=f;sub.frequency.value=f/2;
    a.detune.value=-p[1]*22;b.detune.value=p[1]*22;ag.gain.value=.48;bg.gain.value=.16+p[0]*.19;sg.gain.value=.16;
    filter.type='lowpass';filter.frequency.value=160*Math.pow(55,p[2]);filter.Q.value=.7+p[3]*.5;
    lfo.frequency.value=.15+p[4]*4;lg.gain.value=p[4]*filter.frequency.value*.32;lfo.connect(lg).connect(filter.frequency);
    a.connect(ag).connect(filter);b.connect(bg).connect(filter);sub.connect(sg).connect(filter);
    filter.connect(env);env.connect(this.dry);env.connect(this.delay);
    const envelope=E.resolve(this.instrument,this.params,this.envelope),peak=.13*velocity/127;
    E.start(env.gain,t,peak,envelope);
    const all=[a,b,sub,lfo],v={env,all,envelope,peak,ended:false,start:t,releaseAt:Infinity};
    this.voices.add(v);all.forEach(o=>o.start(t));
    a.onended=()=>{v.ended=true;this.voices.delete(v);[...all,ag,bg,sg,filter,env,lg].forEach(n=>n.disconnect());};
    if(duration!=null)this.release(v,t+Math.max(this.envelope ? .001 : envelope.attack,duration));
    return v;
  }
  reedVoice(m,t,duration,velocity){
    const ac=this.context;if(!ac)return null;
    const [mix,spread,brightness,,motion]=this.params.map(x=>x/100);
    const hz=440*2**((m-69)/12);
    // Two free reeds, with a slightly different upper spectrum on the second rank.
    if(!this.reeds)this.reeds=[
      [0,1,.59,.42,.19,.26,.12,.13,.084,.05,.06,.04,.02],
      [0,1,.48,.57,.28,.19,.16,.08,.11,.07,.04,.03]
    ].map(partials=>ac.createPeriodicWave(new Float32Array(partials.length),Float32Array.from(partials)));
    const body=ac.createBiquadFilter(),pressure=ac.createGain(),env=ac.createGain();
    body.frequency.value=Math.min(ac.sampleRate*.44,hz+520*10**brightness);
    body.Q.value=1.1;
    const gains=[];
    const all=this.reeds.map((wave,i)=>{
      const reed=ac.createOscillator(),gain=ac.createGain();
      reed.setPeriodicWave(wave);reed.frequency.value=hz;
      const cents=(i?1:-1)*spread*9;
      reed.detune.setValueAtTime(cents-7,t);
      reed.detune.setTargetAtTime(cents,t,.021);
      gains.push(gain);
      gain.gain.value=i?mix*.6:1-mix*.38;
      reed.connect(gain).connect(body);
      return reed;
    });
    const pump=ac.createOscillator(),depth=ac.createGain();
    pump.frequency.value=.66+motion*.6;depth.gain.value=.21*motion;
    pump.connect(depth).connect(pressure.gain);all.push(pump);
    body.connect(pressure).connect(env);env.connect(this.dry);env.connect(this.delay);
    const envelope=E.resolve(this.instrument,this.params,this.envelope),peak=.108*velocity/127;
    E.start(env.gain,t,peak,envelope);
    const v={env,all,envelope,peak,ended:false,start:t,releaseAt:Infinity};
    v.shape=(values,now)=>{
      const [blend,width,tone,,air]=values.map(x=>x/100);
      const smooth=(param,value)=>param.setTargetAtTime(value,now,.03);
      smooth(gains[0].gain,1-blend*.38);smooth(gains[1].gain,blend*.6);
      smooth(all[0].detune,-width*9);smooth(all[1].detune,width*9);
      smooth(body.frequency,Math.min(ac.sampleRate*.44,hz+520*10**tone));
      smooth(pump.frequency,.66+air*.6);smooth(depth.gain,air*.21);
    };
    this.voices.add(v);
    all[0].onended=()=>{
      v.ended=true;this.voices.delete(v);
      [...all,depth,body,pressure,env].forEach(node=>node.disconnect());
    };
    all.forEach(o=>o.start(t));
    if(duration!=null)this.release(v,t+duration);
    return v;
  }
  sampleVoice(m,t,duration,velocity){
    const ac=this.context,s=this.sample,S=root.FeltSample;
    if(!ac||!s)return null;
    if(this.bufferSample!==s){
      const data=S.decode(s);
      this.sampleBuffer=S.buffer(ac,data,0,data.length,false);this.bufferSample=s;
    }
    const source=ac.createBufferSource(),env=ac.createGain();
    source.buffer=this.sampleBuffer;source.loop=s.loop;
    source.playbackRate.value=2**((m-60)/12);
    source.connect(env);env.connect(this.dry);env.connect(this.delay);
    const envelope=E.resolve('sample',this.params,this.envelope),peak=velocity/127;
    E.start(env.gain,t,peak,envelope);
    const v={env,all:[source],envelope,peak,ended:false,start:t,releaseAt:Infinity};
    this.voices.add(v);
    source.onended=()=>{v.ended=true;this.voices.delete(v);source.disconnect();env.disconnect();};
    source.start(t);
    if(duration!=null)this.release(v,t+Math.max(.001,duration));
    return v;
  }
  atmosphereVoice(t,duration,velocity=100) {
    const ac=this.context;if(!ac)return null;
    const p=this.params.map(x=>x/100),kind=Math.round(p[3]*5);
    // Seamless looping, seeded procedural stereo sound beds. No network or samples.
    const seconds=12,frames=Math.round(ac.sampleRate*seconds),key=kind+':'+ac.sampleRate;
    this.noises??=new Map();
    if(!this.noises.has(key)){
      const buffer=ac.createBuffer(2,frames,ac.sampleRate);
      for(let ch=0;ch<2;ch++){
        const data=buffer.getChannelData(ch);let seed=123456789+kind*45679+ch*947,slow=0,fast=0,drop=0;
        const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
        for(let i=0;i<frames;i++){
          const n=random()*2-1,phase=i/frames;
          slow=.997*slow+.003*n;fast=.87*fast+.13*n;
          if(random()<.00042)drop=.2+random()*.8;drop*=.986;
          const drift=.6+.4*Math.sin(2*Math.PI*(phase*3+ch*.13));
          data[i]=kind===0?slow*5+fast*.18:
            kind===1?fast*.65+n*.17+drop*n*.8:
            kind===2?slow*7*drift+fast*.12:
            kind===3?n*.43+fast*.10:
            kind===4?slow*6*drift+fast*.28*drift:
            slow*5+fast*.09;
        }
        // Fade only the short seam, preventing clicks at the buffer wrap.
        const seam=Math.round(ac.sampleRate*.025);
        for(let i=0;i<seam;i++){data[i]*=i/seam;data[frames-1-i]*=i/seam;}
      }
      this.noises.clear();this.noises.set(key,buffer);
    }
    const source=ac.createBufferSource(),filter=ac.createBiquadFilter(),high=ac.createBiquadFilter(),
      env=ac.createGain(),motion=ac.createOscillator(),depth=ac.createGain(),body=ac.createGain();
    source.buffer=this.noises.get(key);source.loop=true;
    high.type='highpass';high.frequency.value=kind===3?250:45;
    filter.type='lowpass';filter.frequency.value=Math.min(ac.sampleRate*.44,[900,4500,600,8700,1400,650][kind]*Math.pow(2,(.5-p[1])*2.8));filter.Q.value=kind===5?2:.5;
    body.gain.value=.25+p[0]*.75;motion.frequency.value=.075+p[4]*.65;depth.gain.value=p[4]*body.gain.value*.28;motion.connect(depth).connect(body.gain);
    source.connect(high).connect(filter).connect(body).connect(env);env.connect(this.dry);env.connect(this.delay);
    const envelope={attack:.09,decay:.2,sustain:1,release:.12},peak=.32*velocity/127;
    E.start(env.gain,t,peak,envelope);
    const all=[source,motion],v={env,all,envelope,peak,ended:false,start:t,releaseAt:Infinity,atmosphere:{kind,filter,body,motion,depth}};
    this.voices.add(v);source.start(t);motion.start(t);
    source.onended=()=>{v.ended=true;this.voices.delete(v);[...all,high,filter,env,depth,body].forEach(n=>n.disconnect());};
    if(duration!=null)this.release(v,t+Math.max(.1,duration));return v;
  }
  /* Original struck-string approximation. No sampled performances. */
  originalPiano(m,t,duration,velocity=96){
    const ac=this.context;if(!ac)return null;
    const p=this.params.map(x=>x/100),f=440*2**((m-69)/12),vel=velocity/127;
    const env=ac.createGain(),body=ac.createBiquadFilter(),all=[],nodes=[env,body];
    body.type='lowshelf';body.frequency.value=300;body.gain.value=(p[4]-.5)*9;
    body.connect(env);env.connect(this.dry);env.connect(this.delay);
    for(let h=1;h<=12;h++){
      const freq=f*h*Math.sqrt(1+.00024*h*h);if(freq>ac.sampleRate*.43)break;
      const osc=ac.createOscillator(),g=ac.createGain(),strength=(1/h**(1.65-p[2]*.65))*(h===1?1:.72+p[0]*.34)*Math.pow(vel,h===1?.1:.7);
      osc.frequency.value=freq;osc.detune.value=(p[1]-.5)*35;
      g.gain.setValueAtTime(strength,t);g.gain.setTargetAtTime(strength*.008,t+.006,(.9+p[4]*1.15)/(1+h*.68));
      osc.connect(g).connect(body);all.push(osc);nodes.push(g);
      if(h<=3&&m>47){
        const pair=ac.createOscillator(),level=ac.createGain();pair.frequency.value=freq;pair.detune.value=3.3+(p[1]-.5)*40;
        level.gain.setValueAtTime(strength*.27,t);level.gain.setTargetAtTime(0,t+.004,.41/h);pair.connect(level).connect(body);all.push(pair);nodes.push(level);
      }
    }
    const envelope=E.resolve('piano-original',this.params,this.envelope),peak=.15*vel**1.15;
    E.start(env.gain,t,peak,envelope);const v={env,all,envelope,peak,ended:false,start:t,releaseAt:Infinity};
    this.voices.add(v);all[0].onended=()=>{v.ended=true;this.voices.delete(v);[...all,...nodes].forEach(x=>x.disconnect());};
    all.forEach(o=>o.start(t));if(duration!=null)this.release(v,t+duration);return v;
  }
  pianoVoice(m,t,duration,velocity=96){
    const ac=this.context,data=root.FeltPianoSamples;if(!ac||!data)return null;
    const zone=data.zones.find(z=>m>=z.lo&&m<=z.hi);if(!zone)return null;
    const p=this.params.map(x=>x/100),vel=velocity/127,sample=data.samples[zone.sample];
    // PCM is already loaded as a static data asset. Decode once per audio
    // context, keeping playback, audition and offline export identical.
    const cache=FeltSynth.pianoBuffers??=new WeakMap();
    if(!cache.has(ac))cache.set(ac,new Map());
    const buffers=cache.get(ac);
    if(!buffers.has(zone.sample)){
      const binary=atob(sample.pcm),length=binary.length/2,buffer=ac.createBuffer(1,length,sample.rate),out=buffer.getChannelData(0);
      for(let i=0;i<length;i++){let v=binary.charCodeAt(2*i)|(binary.charCodeAt(2*i+1)<<8);if(v&32768)v-=65536;out[i]=v/32768;}
      buffers.set(zone.sample,buffer);
    }
    const source=ac.createBufferSource(),filter=ac.createBiquadFilter(),body=ac.createBiquadFilter(),env=ac.createGain();
    source.buffer=buffers.get(zone.sample);source.loop=true;source.loopStart=sample.loopStart/sample.rate;source.loopEnd=sample.loopEnd/sample.rate;
    source.playbackRate.value=2**((m-zone.root+(zone.fine+(p[1]-.5)*40)/100)/12);
    filter.type='lowpass';filter.Q.value=.55;
    const brightness=Math.min(ac.sampleRate*.44,750*18**p[2]*(.6+.6*vel));
    filter.frequency.setValueAtTime(Math.min(ac.sampleRate*.44,brightness*(1+p[0]*.8)),t);
    filter.frequency.setTargetAtTime(brightness,t+.008,.11);
    body.type='lowshelf';body.frequency.value=320;body.gain.value=(p[4]-.5)*10;
    source.connect(filter).connect(body).connect(env);env.connect(this.dry);env.connect(this.delay);
    const envelope=E.resolve('piano',this.params,this.envelope),peak=.25*Math.pow(vel,1.35);
    E.start(env.gain,t,peak,envelope);
    const all=[source],v={env,all,envelope,peak,ended:false,start:t,releaseAt:Infinity};this.voices.add(v);
    source.onended=()=>{v.ended=true;this.voices.delete(v);[source,filter,body,env].forEach(n=>n.disconnect());};
    source.start(t);
    if(duration!=null)this.release(v,t+Math.max(.001,duration));return v;
  }
  ghostVoice(m,t,duration,velocity=96) {
    const ac=this.context;if(!ac)return null;
    const p=this.params.map(x=>x/100), f=440*2**((m-69)/12), vel=velocity/127;
    const env=ac.createGain(), filter=ac.createBiquadFilter(), carrier=ac.createOscillator(), mod=ac.createOscillator(), depth=ac.createGain(), tine=ac.createOscillator(), tineGain=ac.createGain(), drift=ac.createOscillator(), driftGain=ac.createGain();
    carrier.frequency.value=f;mod.frequency.value=f*2;tine.frequency.value=f*3.01;
    carrier.type=mod.type=tine.type='sine';
    depth.gain.setValueAtTime(f*(.08+p[0]*.7)*vel,t);
    depth.gain.setTargetAtTime(f*.025,t,.18);
    mod.connect(depth).connect(carrier.frequency);
    tineGain.gain.setValueAtTime(.025+.13*vel*p[0],t);tineGain.gain.setTargetAtTime(0,t,.12);
    drift.frequency.value=.22+p[4]*2;driftGain.gain.value=p[1]*13;drift.connect(driftGain).connect(carrier.detune);
    filter.type='lowpass';filter.frequency.value=450*12**p[2];filter.Q.value=.45;
    carrier.connect(filter);tine.connect(tineGain).connect(filter);filter.connect(env);env.connect(this.dry);env.connect(this.delay);
    const envelope=E.resolve(this.instrument,this.params,this.envelope),peak=.115*vel;
    E.start(env.gain,t,peak,envelope);
    const all=[carrier,mod,tine,drift],v={env,all,envelope,peak,ended:false,start:t,releaseAt:Infinity};
    this.voices.add(v);all.forEach(o=>o.start(t));
    carrier.onended=()=>{v.ended=true;this.voices.delete(v);[...all,env,filter,depth,tineGain,driftGain].forEach(n=>n.disconnect());};
    if(duration!=null)this.release(v,t+Math.max(this.envelope ? .001 : envelope.attack,duration));return v;
  }
  release(v,t=this.context?.currentTime,quick=false) {
    if(!v||v.ended||!this.context)return;
    const when=Math.max(t,this.context.currentTime);
    if(!quick&&when>=v.releaseAt)return;
    E.release(v.env.gain,when,v,quick);v.releaseAt=when;
    for(const o of v.all){try{o.stop(Math.max(v.start+.001,when+(quick?.06:v.envelope.release)));}catch(e){}}
  }
  stopAll(){if(this.context)for(const v of this.voices)this.release(v,this.context.currentTime,true);}
  wave(data){if(this.analyser)this.analyser.getByteTimeDomainData(data);else data.fill(128);}
}
root.FeltSynth=FeltSynth;
})(globalThis);


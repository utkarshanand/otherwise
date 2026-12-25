/* Web Audio synthesizer; no editor or persistence dependencies. */
(function (root) {
'use strict';
class FeltSynth {
  constructor(params,bpm,instrument='soft') {
    this.instrument=instrument; this.params=params.slice(); this.bpm=bpm; this.muted=false; this.volume=100; this.context=null; this.voices=new Set();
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
  settings(params,bpm) {this.params=params.slice();this.bpm=bpm;this.effects();}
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
    const attack=.008+p[3]*p[3]*.48,release=.06+p[3]*p[3]*1.1;
    env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(.13*velocity/127,t+attack);
    env.gain.setTargetAtTime(.095*velocity/127,t+attack,.15);
    const all=[a,b,sub,lfo],v={env,all,release,ended:false,start:t,releaseAt:Infinity};
    this.voices.add(v);all.forEach(o=>o.start(t));
    a.onended=()=>{v.ended=true;this.voices.delete(v);[...all,ag,bg,sg,filter,env,lg].forEach(n=>n.disconnect());};
    if(duration!=null)this.release(v,t+Math.max(attack,duration));
    return v;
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
    const attack=.006+p[3]*.035,release=.15+p[3]*1.3;
    env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(.115*vel,t+attack);env.gain.setTargetAtTime(.035*vel,t+attack,.55+p[3]);
    const all=[carrier,mod,tine,drift],v={env,all,release,ended:false,start:t,releaseAt:Infinity};
    this.voices.add(v);all.forEach(o=>o.start(t));
    carrier.onended=()=>{v.ended=true;this.voices.delete(v);[...all,env,filter,depth,tineGain,driftGain].forEach(n=>n.disconnect());};
    if(duration!=null)this.release(v,t+Math.max(attack,duration));return v;
  }
  release(v,t=this.context?.currentTime,quick=false) {
    if(!v||v.ended||!this.context)return;
    const when=Math.max(t,this.context.currentTime);
    if(!quick&&when>=v.releaseAt)return;v.releaseAt=when;
    const g=v.env.gain;
    if(quick&&when<v.start){g.cancelScheduledValues(0);g.setValueAtTime(0,when);}
    else if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(when);
    else{g.cancelScheduledValues(when);g.setValueAtTime(.095,when);}
    g.setTargetAtTime(0,when,quick?.012:v.release/4);
    for(const o of v.all){try{o.stop(Math.max(v.start+.001,when+(quick?.06:v.release)));}catch(e){}}
  }
  stopAll(){if(this.context)for(const v of this.voices)this.release(v,this.context.currentTime,true);}
  wave(data){if(this.analyser)this.analyser.getByteTimeDomainData(data);else data.fill(128);}
}
root.FeltSynth=FeltSynth;
})(globalThis);


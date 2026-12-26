const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),E=require('./envelope'),P=require('./project');
const context=vm.createContext({FeltEnvelope:E,atob:s=>Buffer.from(s,'base64').toString('latin1')});
for(const f of ['samples/piano/piano-samples.js','synth.js'])vm.runInContext(fs.readFileSync(__dirname+'/'+f,'utf8'),context);
const data=context.FeltPianoSamples;
test('acoustic piano PCM zones cover every supported pitch with original valid loop points',()=>{
 for(let m=36;m<=83;m++){
  const zones=data.zones.filter(z=>m>=z.lo&&m<=z.hi);assert.equal(zones.length,1);
  const s=data.samples[zones[0].sample],pcm=Buffer.from(s.pcm,'base64');
  assert.ok(s.loopStart>=0&&s.loopEnd>s.loopStart&&s.loopEnd<=pcm.length/2);
  assert.ok(pcm.length>5000);
  // Check waveform autocorrelation near the intended fundamental period.
  const z=zones[0],period=Math.round(s.rate*2**((m-z.root+z.fine/100)/12)/(440*2**((m-69)/12)));
  let xy=0,xx=0,yy=0;for(let i=800;i<4800;i++){const a=pcm.readInt16LE(i*2),b=pcm.readInt16LE((i+period)*2);xy+=a*b;xx+=a*a;yy+=b*b;}
  assert.ok(xy/Math.sqrt(xx*yy)>.8,'pitch '+m);
 }
});
test('piano voice schedules sample pitch, loop and release for live and offline engine',()=>{
 const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){},cancelAndHoldAtTime(){}});
 const nodes=[];
 const node=()=>({gain:param(),frequency:param(),Q:param(),playbackRate:param(),connect(n){return n;},disconnect(){},start(t){this.started=t;},stop(t){this.stopped=t;}});
 const ac={sampleRate:48000,currentTime:0,createBufferSource(){const n=node();nodes.push(n);return n;},createBiquadFilter:node,createGain:node,createBuffer(ch,len,rate){const pcm=new Float32Array(len);return {sampleRate:rate,getChannelData:()=>pcm};}};
 const synth=new context.FeltSynth(P.pianoPresets.grand,76,'piano');synth.context=ac;synth.dry=node();synth.delay=node();
 const voice=synth.voice(69,1,.3,80);
 assert.equal(nodes[0].started,1);assert.ok(nodes[0].loop);assert.ok(nodes[0].playbackRate.value>0);assert.ok(nodes[0].stopped>1.3);assert.ok(voice.envelope.attack<.01);
});

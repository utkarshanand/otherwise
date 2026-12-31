/* Amplitude envelope shared by project, user controls, and audio engine. */
(function(root,factory){
  const E=factory();
  if(typeof module==='object'&&module.exports)module.exports=E;else root.FeltEnvelope=E;
})(globalThis,function(){
  'use strict';
  const ranges={attack:[.002,2],decay:[.01,8],sustain:[0,1],release:[.03,2]};
  const keys=Object.keys(ranges),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function defaults(instrument,params){
    const p=clamp((Number(params?.[3])||0)/100,0,1);
    if(instrument==='harmonium')return {attack:.025+p*.11,decay:.32,sustain:.91,release:.09+p*.18};
    if(instrument==='sample')return {attack:.002,decay:.1,sustain:1,release:.05};
    if(['piano','piano-original'].includes(instrument))return {attack:.003,decay:1.8+p*3.2,sustain:.035,release:.15+p*.35};
    return instrument==='ghost'?{attack:.006+p*.035,decay:5*(.55+p),sustain:.035/.115,release:.15+p*1.3}:
      {attack:.008+p*p*.48,decay:.75,sustain:.095/.13,release:.06+p*p*1.1};
  }
  function normalize(raw){
    if(!raw||typeof raw!=='object'||keys.some(k=>typeof raw[k]!=='number'||!Number.isFinite(raw[k])))return null;
    return Object.fromEntries(keys.map(k=>[k,clamp(raw[k],...ranges[k])]));
  }
  const resolve=(instrument,params,custom)=>normalize(custom)||defaults(instrument,params);
  function fromSlider(key,value){
    const [min,max]=ranges[key],p=clamp(value/1000,0,1);
    return key==='sustain'?p:min*(max/min)**p;
  }
  function toSlider(key,value){
    const [min,max]=ranges[key],v=clamp(value,min,max);
    return Math.round(1000*(key==='sustain'?v:Math.log(v/min)/Math.log(max/min)));
  }
  // Decay is the time to reach within ~1% of sustain (five time constants).
  function amplitude(e,peak,elapsed){
    if(elapsed<=0)return 0;
    if(elapsed<e.attack)return peak*elapsed/e.attack;
    return peak*(e.sustain+(1-e.sustain)*Math.exp(-5*(elapsed-e.attack)/e.decay));
  }
  function start(g,t,peak,e){
    g.setValueAtTime(0,t);
    g.linearRampToValueAtTime(peak,t+e.attack);
    g.setTargetAtTime(peak*e.sustain,t+e.attack,e.decay/5);
  }
  // WebKit fallback when cancelAndHoldAtTime isn't implemented. Recreate the
  // truncated attack ramp, or pin the analytically calculated decay value.
  function release(g,t,v,quick){
    const level=t>v.releaseAt?amplitude(v.envelope,v.peak,v.releaseAt-v.start)*Math.exp(-4*(t-v.releaseAt)/v.envelope.release):amplitude(v.envelope,v.peak,t-v.start);
    if(t<v.start){g.cancelScheduledValues(0);g.setValueAtTime(0,t);}
    else if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(t);
    else{
      g.cancelScheduledValues(t);
      if(t>v.start&&t<v.start+v.envelope.attack)g.linearRampToValueAtTime(level,t);
      else g.setValueAtTime(level,t);
    }
    g.setTargetAtTime(0,t,quick?.012:v.envelope.release/4);
  }
  return Object.freeze({ranges,keys,defaults,normalize,resolve,fromSlider,toSlider,amplitude,start,release});
});

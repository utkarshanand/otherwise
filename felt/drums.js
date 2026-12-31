/* A local, user-authored drum grid. No automatic rhythm generation. */
(function(root,factory){
  const D=factory();
  if(typeof module==='object'&&module.exports)module.exports=D;else root.FeltDrums=D;
})(globalThis,function(){
  'use strict';
  const voices=['kick','snare','hat','open'];
  const labels={kick:'Kick',snare:'Snare',hat:'Closed hat',open:'Open hat'};
  const max=256, bar=16;
  const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
  function load(raw={}){
    raw=raw||{};
    const hits={};
    for(const voice of voices){
      hits[voice]=Array.from({length:max},(_,i)=>{
        const v=Number(raw.hits?.[voice]?.[i]);return Number.isFinite(v)?clamp(Math.round(v),0,127):0;
      });
    }
    const levels=Object.fromEntries(voices.map(v=>[v,raw.levels?.[v]==null?100:clamp(Math.round(Number(raw.levels[v])||0),0,150)]));
    return {kit:['original','tabla','legacy'].includes(raw.kit)?raw.kit:voices.some(v=>hits[v].some(Boolean))?'legacy':'original',hits,levels,volume:raw.volume==null?70:clamp(Math.round(Number(raw.volume)||0),0,150),muted:raw.muted===true,solo:raw.solo===true,swing:clamp(Math.round(Number(raw.swing)||0),0,60)};
  }
  function lastTick(d,limit){let last=0;for(const voice of voices)for(let i=0;i<limit;i++)if(d.hits[voice][i])last=Math.max(last,i+1);return last;}
  function repeat(d,source,bars){
    const next=load(d);
    for(const v of voices)for(let b=source+1;b<bars;b++)next.hits[v].splice(b*bar,bar,...next.hits[v].slice(source*bar,(source+1)*bar));
    return next;
  }
  function clear(d,b){const next=load(d);for(const v of voices)next.hits[v].fill(0,b*bar,(b+1)*bar);return next;}
  function hitsAt(d,tick){return voices.filter(v=>d.hits[v][tick]>0).map(v=>({voice:v,velocity:d.hits[v][tick]}));}
  const swingOffset=(d,tick,dt)=>tick%2?d.swing/100*dt:0;
  return Object.freeze({voices,labels,load,lastTick,repeat,clear,hitsAt,swingOffset});
});

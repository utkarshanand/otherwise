/* Read-only projection of the note model into compact, independently scaled lanes. */
(function(root,factory){
  const result=factory(typeof module==='object'&&module.exports?require('./model.js'):root.FeltModel);
  if(typeof module==='object'&&module.exports)module.exports=result;else root.FeltArrangement=result;
})(globalThis,function(M){
  'use strict';
  function pitchRange(notes,minSpan=12){
    if(!notes.length)return {low:48,high:60};
    const lo=Math.min(...notes.map(n=>n.m)),hi=Math.max(...notes.map(n=>n.m));
    const width=Math.min(M.MAX-M.MIN,Math.max(minSpan,hi-lo+4));
    const low=M.clamp(Math.floor((lo+hi-width)/2),M.MIN,M.MAX-width);
    return {low,high:low+width};
  }
  function project(notes,limit){
    const visible=notes.filter(n=>n.start<limit&&M.end(n)>0);
    const {low,high}=pitchRange(visible);
    return visible.map(n=>({id:n.id,m:n.m,start:n.start,vel:n.vel,
      x:n.start/limit*100,width:(Math.min(M.end(n),limit)-n.start)/limit*100,
      y:9+(high-n.m)/(high-low)*82}));
  }
  // Locate the relevant pitches near the chosen bar, without hiding other octaves.
  function focusPitch(notes,tick,limit){
    const start=Math.floor(tick/M.BAR)*M.BAR;
    const visible=notes.filter(n=>n.start<limit),near=visible.filter(n=>M.intersects(n,start,start+M.BAR));
    const relevant=near.length?near:visible;
    if(!relevant.length)return 64;
    return Math.min(M.MAX,Math.max(...relevant.map(n=>n.m))+3);
  }
  function tickAt(fraction,limit){return M.clamp(Math.floor(fraction*limit),0,limit-1);}
  return Object.freeze({pitchRange,project,focusPitch,tickAt});
});

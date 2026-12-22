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
  // Shared onsets are unambiguous; also expose staggered pitches that actually
  // sound together. Very close, accumulating attacks are one editable gesture.
  function voicings(notes,limit){
    const visible=notes.filter(n=>n.start<limit);
    const onsets=[...new Set(visible.map(n=>n.start))].sort((a,b)=>a-b),groups=[];
    for(const t of onsets){
      const exact=visible.filter(n=>n.start===t);
      const sounding=visible.filter(n=>n.start<=t&&M.end(n)>t);
      const events=(exact.length>=2?exact:sounding).slice().sort((a,b)=>a.m-b.m||a.start-b.start||String(a.id).localeCompare(String(b.id)));
      if(events.length<2)continue;
      const previous=groups.at(-1);
      // A strum may enter 1–2 grid steps apart. Do not absorb a later change
      // or a distinct simultaneous attack into the preceding chord.
      if(exact.length===1&&previous&&t-previous.tick<=3&&previous.events.every(n=>events.some(o=>o.id===n.id))){
        previous.events=events;continue;
      }
      const earliest=Math.min(...events.map(n=>n.start));
      const tick=exact.length===1&&t-earliest<=3&&(!previous||earliest>previous.tick)?earliest:t;
      groups.push({tick,events});
    }
    return groups;
  }
  // Added pitches begin at the latest original attack, for the duration of
  // their shared sounding interval. Existing pitches retain their own timing.
  function voicingTiming(original){
    const start=Math.max(...original.map(n=>n.start)),end=Math.min(...original.map(M.end));
    return {start,len:Math.max(1,end-start)};
  }
  function voicingAt(groups,tick){
    return groups.find(g=>g.tick===tick)
      || groups.filter(g=>g.tick<=tick&&g.events.some(n=>M.end(n)>tick)).at(-1)
      || groups.filter(g=>Math.floor(g.tick/M.BAR)===Math.floor(tick/M.BAR))
        .sort((a,b)=>Math.abs(a.tick-tick)-Math.abs(b.tick-tick))[0] || null;
  }
  function voicingEdit(notes,original,draft,limit){
    if(!original.length||!draft.length)return null;
    const ids=new Set(original.map(n=>n.id)),timing=voicingTiming(original),tick=timing.start;
    if(tick>=limit||original.some(n=>!notes.some(o=>o.id===n.id&&o.m===n.m&&o.start===n.start&&o.len===n.len&&o.vel===n.vel)))return null;
    const rest=notes.filter(n=>!ids.has(n.id)),seen=new Set(rest.map(n=>n.id));
    const result=rest.slice();
    for(const n of draft){
      const old=original.find(o=>o.id===n.id);
      if((old?(n.start!==old.start||n.len!==old.len):(n.start!==timing.start||n.len!==timing.len))||seen.has(n.id)||!M.fits(result,n,M.MAX_TICKS))return null;
      seen.add(n.id);result.push({...n});
    }
    return result;
  }
  // Give every onset its own non-overlapping hit region, without changing note lengths.
  function chordRegions(notes,limit){
    const groups=voicings(notes,limit);
    return groups.map((g,i)=>{
      const next=groups[i+1]?.tick??limit;
      const end=Math.min(next,limit,Math.max(...g.events.map(M.end)));
      return {tick:g.tick,x:g.tick/limit*100,width:(end-g.tick)/limit*100,count:g.events.length};
    });
  }
  // Deterministic, auditionable variants; no claim about mood or perceived quality.
  function shapeVoicing(notes,original,draft,limit,kind,makeId=()=> '__shape',velocity=96){
    const sorted=draft.slice().sort((a,b)=>a.m-b.m),low=sorted[0],high=sorted.at(-1);
    if(!low||sorted.length<2)return null;
    const valid=next=>voicingEdit(notes,original,next,limit)?next:null;
    const move=(n,m)=>draft.map(o=>o.id===n.id?{...o,m}:o);
    if(kind==='spread')return valid(move(low,low.m-12))||valid(move(high,high.m+12));
    if(kind==='close'){
      const span=high.m-low.m;
      const candidates=[move(low,low.m+12),move(high,high.m-12)];
      return candidates.find(next=>Math.max(...next.map(n=>n.m))-Math.min(...next.map(n=>n.m))<span&&valid(next))||null;
    }
    if(kind==='depth')return valid([...draft,{id:makeId(),m:low.m-12,...voicingTiming(original),vel:velocity}]);
    return null;
  }
  return Object.freeze({pitchRange,project,focusPitch,tickAt,voicings,voicingAt,voicingEdit,chordRegions,shapeVoicing,voicingTiming});
});

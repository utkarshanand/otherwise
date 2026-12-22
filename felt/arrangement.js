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
  // Treat simultaneous onsets as an editable voicing, not an inferred chord name.
  function voicings(notes,limit){
    const groups=new Map();
    for(const n of notes)if(n.start<limit){
      if(!groups.has(n.start))groups.set(n.start,[]);
      groups.get(n.start).push(n);
    }
    return [...groups].filter(([,events])=>events.length>=2)
      .sort(([a],[b])=>a-b).map(([tick,events])=>({tick,events:events.slice().sort((a,b)=>a.m-b.m)}));
  }
  function voicingAt(groups,tick){
    return groups.find(g=>g.tick===tick)
      || groups.filter(g=>g.tick<=tick&&g.events.some(n=>M.end(n)>tick)).at(-1)
      || groups.filter(g=>Math.floor(g.tick/M.BAR)===Math.floor(tick/M.BAR))
        .sort((a,b)=>Math.abs(a.tick-tick)-Math.abs(b.tick-tick))[0] || null;
  }
  function voicingEdit(notes,original,draft,limit){
    if(!original.length||!draft.length)return null;
    const ids=new Set(original.map(n=>n.id)),tick=original[0].start;
    if(tick>=limit||original.some(n=>!notes.some(o=>o.id===n.id&&o.m===n.m&&o.start===n.start&&o.len===n.len&&o.vel===n.vel)))return null;
    const rest=notes.filter(n=>!ids.has(n.id)),seen=new Set(rest.map(n=>n.id));
    const result=rest.slice();
    for(const n of draft){
      if(n.start!==tick||seen.has(n.id)||!M.fits(result,n,M.MAX_TICKS))return null;
      seen.add(n.id);result.push({...n});
    }
    return result;
  }
  // Give every onset its own non-overlapping hit region, without changing note lengths.
  function chordRegions(notes,limit){
    const groups=voicings(notes,limit);
    const onsets=[...new Set(notes.filter(n=>n.start<limit).map(n=>n.start))].sort((a,b)=>a-b);
    return groups.map(g=>{
      const next=onsets.find(t=>t>g.tick)??limit;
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
    if(kind==='depth')return valid([...draft,{id:makeId(),m:low.m-12,start:low.start,len:Math.min(...original.map(n=>n.len)),vel:velocity}]);
    return null;
  }
  return Object.freeze({pitchRange,project,focusPitch,tickAt,voicings,voicingAt,voicingEdit,chordRegions,shapeVoicing});
});

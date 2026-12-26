/* The external sketch boundary: validate all data before changing a project. */
(function(root,factory){
  const common=typeof module==='object'&&module.exports;
  const sketch=factory(common?require('./model.js'):root.FeltModel,common?require('./project.js'):root.FeltProject,common?require('./drums.js'):root.FeltDrums);
  if(common)module.exports=sketch;else root.FeltSketch=sketch;
})(globalThis,function(M,P,D){
  'use strict';
  const FORMAT='felt-sketch-v1', DRUM_FORMAT='felt-drums-v1', MAX_TEXT=65536, MAX_NOTES=512;
  const prompt='Create an original editable musical sketch for Felt based on the feeling, sound and direction we discuss. Return a single JSON code block with exactly {"format":"felt-sketch-v1","name":"Short sketch name","notes":[{"m":53,"start":0,"len":16,"vel":88}]}. Each note uses MIDI pitch m (integer 36–83), start and len in sixteenth-note ticks (16 ticks per 4/4 bar; start >= 0, len >= 1, start + len <= 256), and integer velocity vel (1–127). Use 1–512 notes with no overlapping events at the same pitch, at most 16 simultaneous notes, and a name of 1–40 characters. Use one layer per sketch. No tempo, key, or instrument fields. Let me choose the sound and edit the notes in Felt. Do not copy an existing song. For drums, instead return {"format":"felt-drums-v1","name":"Beat","startBar":5,"repeat":2,"bars":[{"kick":[[1,96],[11,96]],"snare":[[5,80],[13,80]],"hat":[[1,64],[3,64]],"open":[]}]}. startBar and each step are one-based; repeat is the number of times to repeat the bars array. Each hit is [step (1–16), velocity (1–127)]. Maximum 16 total project bars. Existing drum hits will not be overwritten. No extra fields.';
  const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
  function parse(text){
    if(typeof text!=='string'||!text.trim())throw new Error('Paste a sketch to begin.');
    if(text.length>MAX_TEXT)throw new Error('This sketch is too large.');
    let raw=text.trim();
    const fence=raw.match(/^\x60{3}(?:json)?\s*\r?\n([\s\S]*?)\r?\n\x60{3}$/i);if(fence)raw=fence[1];
    let data;try{data=JSON.parse(raw);}catch{throw new Error('Could not read this sketch. Copy the complete JSON block from GPT.');}
    if(data?.format===DRUM_FORMAT)return parseDrums(data);
    if(!exact(data,['format','name','notes'])||data.format!==FORMAT)throw new Error('Not a Felt v1 sketch. Use the GPT instructions below.');
    if(typeof data.name!=='string'||!data.name.trim()||data.name.trim().length>40||/[\u0000-\u001f\u007f]/.test(data.name))throw new Error('Use a sketch name of 1–40 characters.');
    if(!Array.isArray(data.notes)||!data.notes.length||data.notes.length>MAX_NOTES)throw new Error('A sketch must contain 1–512 notes.');
    const notes=[],counts=new Array(M.MAX_TICKS).fill(0);
    for(const [i,n] of data.notes.entries()){
      if(!exact(n,['m','start','len','vel'])||!M.valid(n)||!Number.isInteger(n.vel)||n.vel<1||n.vel>127)throw new Error('Note '+(i+1)+' is invalid or outside Felt’s pitch/time/velocity range.');
      if(notes.some(o=>o.m===n.m&&M.intersects(o,n.start,M.end(n))))throw new Error('Note '+(i+1)+' overlaps another note at the same pitch.');
      for(let tick=n.start;tick<M.end(n);tick++)if(++counts[tick]>16)throw new Error('A sketch supports at most 16 simultaneous notes.');
      notes.push({m:n.m,start:n.start,len:n.len,vel:n.vel});
    }
    const end=Math.max(...notes.map(M.end)),bars=M.BAR_COUNTS.find(b=>b*M.BAR>=end);
    return {name:data.name.trim(),notes,bars};
  }
  function parseDrums(data){
    if(!exact(data,['format','name','startBar','repeat','bars']))throw new Error('Invalid drum sketch fields.');
    if(typeof data.name!=='string'||!data.name.trim()||data.name.trim().length>40||/[\u0000-\u001f\u007f]/.test(data.name))throw new Error('Use a sketch name of 1–40 characters.');
    const {startBar,repeat,bars}=data;
    if(!Number.isInteger(startBar)||startBar<1||!Number.isInteger(repeat)||repeat<1||!Array.isArray(bars)||!bars.length||startBar-1+repeat*bars.length>M.MAX_BARS)throw new Error('Drum sketch must fit within bars 1–16.');
    const pattern=[];
    for(const [i,bar] of bars.entries()){
      if(!exact(bar,D.voices))throw new Error('Bar '+(i+1)+' must contain kick, snare, hat and open arrays.');
      for(const voice of D.voices){
        const seen=new Set(),hits=bar[voice];
        if(!Array.isArray(hits)||hits.length>16)throw new Error('Invalid '+voice+' hits in bar '+(i+1)+'.');
        for(const hit of hits){
          if(!Array.isArray(hit)||hit.length!==2||!Number.isInteger(hit[0])||hit[0]<1||hit[0]>16||!Number.isInteger(hit[1])||hit[1]<1||hit[1]>127||seen.has(hit[0]))throw new Error('Use unique [step,velocity] pairs for each drum voice.');
          seen.add(hit[0]);pattern.push({voice,tick:i*M.BAR+hit[0]-1,velocity:hit[1]});
        }
      }
    }
    if(!pattern.length)throw new Error('Drum sketch contains no hits.');
    const hits=Array.from({length:repeat},(_,r)=>pattern.map(h=>({...h,tick:h.tick+(startBar-1+r*bars.length)*M.BAR}))).flat();
    return {kind:'drums',name:data.name.trim(),startBar,repeat,hits,bars:M.BAR_COUNTS.find(b=>b>=startBar-1+repeat*bars.length),endBar:startBar-1+repeat*bars.length};
  }
  function plan(text,layers,active,barCount,makeId,drums){
    const sketch=parse(text);
    if(sketch.kind==='drums'){
      const next=D.load(drums);
      for(const h of sketch.hits){
        if(next.hits[h.voice][h.tick])throw new Error('Existing '+D.labels[h.voice]+' hit in bar '+(Math.floor(h.tick/M.BAR)+1)+' · step '+(h.tick%M.BAR+1)+'. Clear that hit first; nothing has changed.');
        next.hits[h.voice][h.tick]=h.velocity;
      }
      return {...sketch,drums:next,bars:Math.max(barCount,sketch.bars)};
    }
    const layer=P.addLayer(layers,'blank',makeId);
    if(!layer)throw new Error('All eight layers are in use. Free a layer before importing.');
    let name=sketch.name,n=2;
    while(layers.some(l=>l.name===name)){const suffix=' '+n++;name=sketch.name.slice(0,40-suffix.length)+suffix;}
    Object.assign(layer,{name,instrument:active.instrument,preset:active.preset,params:active.params.slice(),envelope:active.envelope?{...active.envelope}:null,notes:sketch.notes.map(note=>({...note,id:makeId()}))});
    return {layer,bars:Math.max(barCount,sketch.bars),sketchBars:sketch.bars};
  }
  return Object.freeze({FORMAT,DRUM_FORMAT,MAX_TEXT,MAX_NOTES,prompt,parse,plan});
});

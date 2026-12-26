/* The external sketch boundary: validate all data before changing a project. */
(function(root,factory){
  const common=typeof module==='object'&&module.exports;
  const sketch=factory(common?require('./model.js'):root.FeltModel,common?require('./project.js'):root.FeltProject);
  if(common)module.exports=sketch;else root.FeltSketch=sketch;
})(globalThis,function(M,P){
  'use strict';
  const FORMAT='felt-sketch-v1', MAX_TEXT=65536, MAX_NOTES=512;
  const prompt='Create an original editable musical sketch for Felt based on the feeling, sound and direction we discuss. Return a single JSON code block with exactly {"format":"felt-sketch-v1","name":"Short sketch name","notes":[{"m":53,"start":0,"len":16,"vel":88}]}. Each note uses MIDI pitch m (integer 36–83), start and len in sixteenth-note ticks (16 ticks per 4/4 bar; start >= 0, len >= 1, start + len <= 256), and integer velocity vel (1–127). Use 1–512 notes with no overlapping events at the same pitch, at most 16 simultaneous notes, and a name of 1–40 characters. Use one layer per sketch. No tempo, key, or instrument fields. Let me choose the sound and edit the notes in Felt. Do not copy an existing song.';
  const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
  function parse(text){
    if(typeof text!=='string'||!text.trim())throw new Error('Paste a sketch to begin.');
    if(text.length>MAX_TEXT)throw new Error('This sketch is too large.');
    let raw=text.trim();
    const fence=raw.match(/^\x60{3}(?:json)?\s*\r?\n([\s\S]*?)\r?\n\x60{3}$/i);if(fence)raw=fence[1];
    let data;try{data=JSON.parse(raw);}catch{throw new Error('Could not read this sketch. Copy the complete JSON block from GPT.');}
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
  function plan(text,layers,active,barCount,makeId){
    const sketch=parse(text);
    const layer=P.addLayer(layers,'blank',makeId);
    if(!layer)throw new Error('All eight layers are in use. Free a layer before importing.');
    let name=sketch.name,n=2;
    while(layers.some(l=>l.name===name)){const suffix=' '+n++;name=sketch.name.slice(0,40-suffix.length)+suffix;}
    Object.assign(layer,{name,instrument:active.instrument,preset:active.preset,params:active.params.slice(),envelope:active.envelope?{...active.envelope}:null,notes:sketch.notes.map(note=>({...note,id:makeId()}))});
    return {layer,bars:Math.max(barCount,sketch.bars),sketchBars:sketch.bars};
  }
  return Object.freeze({FORMAT,MAX_TEXT,MAX_NOTES,prompt,parse,plan});
});

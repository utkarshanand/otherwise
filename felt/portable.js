/* Portable user-authored projects: Standard MIDI File Type 1, project backups
   and dependency-free ZIP (stored entries). No audio, storage or DOM access. */
(function(root,factory){
  const common=typeof module==='object'&&module.exports;
  const X=factory(common?require('./project.js'):root.FeltProject,common?require('./drums.js'):root.FeltDrums,common?require('./model.js'):root.FeltModel);
  if(common)module.exports=X;else root.FeltPortable=X;
})(globalThis,function(P,D,M){
  'use strict';
  const FORMAT='felt-project-v1',PPQ=480,STEP=PPQ/4,DRUM_CHANNEL=9;
  const drumNotes={kick:36,snare:38,hat:42,open:46};
  const utf8=s=>new TextEncoder().encode(String(s)),json=data=>JSON.stringify(data,null,2)+'\n';
  function snapshot(state){
    return {format:FORMAT,schema:7,finish:['natural','balanced','present'].includes(state.finish)?state.finish:'balanced',name:state.name||'',bpm:state.bpm,root:state.root,mode:state.mode,barCount:state.barCount,activeLayerId:state.activeLayerId,
      layers:state.layers.map(l=>({...l,params:l.params.slice(),envelope:l.envelope?{...l.envelope}:null,notes:M.snapshot(l.notes)})),drums:D.load(state.drums)};
  }
  function newProject(id,scales){return {...P.load(null,50,id,scales),drums:D.load()};}
  function restore(raw,id,scales){
    if(typeof raw!=='string'||raw.length>8_000_000)throw new Error('This project file is too large.');
    let data;try{data=JSON.parse(raw);}catch(e){throw new Error('This is not a readable Felt project.');}
    if(!data||data.format!==FORMAT||data.schema!==7)throw new Error('Choose a Felt project (.felt) exported from Felt.');
    if(!Array.isArray(data.layers)||!data.layers.length||data.layers.length>P.MAX_LAYERS||!Number.isFinite(data.bpm)||data.bpm<45||data.bpm>200||
       !M.BAR_COUNTS.includes(data.barCount)||!Number.isInteger(data.root)||data.root<0||data.root>11||!Object.hasOwn(scales,data.mode))throw new Error('Invalid project settings.');
    for(const layer of data.layers){
      if(!layer||!Array.isArray(layer.notes)||layer.notes.length>48*M.MAX_TICKS||
         layer.notes.some(n=>!M.valid(n)||!Number.isInteger(n.vel)||n.vel<1||n.vel>127))throw new Error('Invalid notes in project.');
    }
    return {...P.load(data,70,id,scales),drums:D.load(data.drums)};
  }
  function basename(name,fallback='Felt project'){
    let s=String(name||'').normalize('NFC').trim().replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').replace(/\.(wav|mp3|zip|mid|felt)$/i,'').replace(/[. ]+$/g,'').slice(0,80).replace(/[. ]+$/g,'');
    if(!s||s==='.'||s==='..')s=fallback;
    if(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s))s='Felt-'+s;
    return s;
  }
  function vlq(n){
    if(!Number.isInteger(n)||n<0||n>0x0fffffff)throw new Error('MIDI delta outside supported range');
    const b=[n&127];while((n>>>=7))b.unshift((n&127)|128);return b;
  }
  const be16=n=>[(n>>>8)&255,n&255],be32=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
  function chunk(id,data){return [...utf8(id),...be32(data.length),...data];}
  const meta=(type,value)=>[255,type,...vlq(value.length),...value];
  function midiTrack(name,events,end){
    const data=[0,...meta(3,utf8(name))];let tick=0;
    // Note-offs precede note-ons at shared boundaries, preserving retriggers.
    events.sort((a,b)=>a.tick-b.tick||a.order-b.order);
    for(const ev of events){data.push(...vlq(ev.tick-tick),...ev.bytes);tick=ev.tick;}
    data.push(...vlq(Math.max(0,end-tick)),255,47,0);
    return chunk('MTrk',data);
  }
  function note(events,channel,pitch,vel,start,end){
    events.push({tick:start,order:1,bytes:[144|channel,pitch,vel]},
      {tick:end,order:0,bytes:[128|channel,pitch,0]});
  }
  function tracks(project,limit=project.barCount*M.BAR){
    const end=limit*STEP;
    const synth=project.layers.map((layer,index)=>{
      const events=[],channel=index;
      for(const n of layer.notes)if(layer.instrument!=='atmosphere'&&n.start<limit)note(events,channel,n.m,n.vel,n.start*STEP,Math.min(limit,n.start+n.len)*STEP);
      return {name:layer.name,events,channel,layer,index};
    });
    const drums=D.voices.map(voice=>{
      const events=[];
      for(let tick=0;tick<limit;tick++){
        const velocity=project.drums.hits[voice][tick];if(!velocity)continue;
        const start=tick*STEP+Math.round(D.swingOffset(project.drums,tick,STEP));
        note(events,DRUM_CHANNEL,drumNotes[voice],velocity,start,Math.min(end,start+STEP/2));
      }
      return {name:project.drums.kit==='tabla'?{kick:'Ge',snare:'Na',hat:'Tin',open:'Dha'}[voice]:D.labels[voice],events,channel:DRUM_CHANNEL,voice};
    });
    return {end,limit,synth,drums};
  }
  function midi(project,selection=null,limit=project.barCount*M.BAR){
    const T=tracks(project,limit),end=T.end;
    const tempo=Math.round(60_000_000/project.bpm),conductor=midiTrack(project.name||'Felt arrangement',[
      {tick:0,order:0,bytes:meta(81,[(tempo>>>16)&255,(tempo>>>8)&255,tempo&255])},
      {tick:0,order:1,bytes:meta(88,[4,2,24,8])}
    ],end);
    const selected=selection==null?[...T.synth.filter(t=>t.layer.instrument!=='atmosphere'),{name:'Drums',events:T.drums.flatMap(t=>t.events)}]:
      selection==='drums'?[{name:'Drums',events:T.drums.flatMap(t=>t.events)}]:
      typeof selection==='number'?[T.synth[selection]]:T.drums.filter(t=>t.voice===selection);
    if(!selected.length||selected.some(x=>!x))throw new Error('Track not found.');
    const chunks=[conductor,...selected.map(t=>midiTrack(t.name,t.events,end))];
    // Use an array of chunks instead of spreading large event arrays into a call.
    const header=Uint8Array.from(chunk('MThd',[0,1,...be16(chunks.length),...be16(PPQ)]));
    const bytes=new Uint8Array(header.length+chunks.reduce((n,t)=>n+t.length,0));bytes.set(header);
    let offset=header.length;for(const t of chunks){bytes.set(t,offset);offset+=t.length;}
    return bytes;
  }
  function manifest(project,plan){
    const limit=project.barCount*M.BAR, T=tracks(project,limit);
    const synth=T.synth.map(({layer,index,events})=>{
      const base=String(index+1).padStart(2,'0')+' - '+basename(layer.name,'Instrument');
      const ambient=layer.instrument==='atmosphere';
      return {name:layer.name,type:ambient?'atmosphere':'instrument',channel:ambient?null:index+1,midi:ambient?null:'MIDI/'+base+'.mid',
        stem:(ambient?layer.notes.some(n=>n.start<limit):events.length)?'Stems/'+base+'.wav':null,sound:P.soundName(layer),volume:layer.volume,muted:layer.muted,solo:layer.solo,color:layer.color};
    });
    const drumTracks=T.drums.map(({voice,name,events},i)=>{
      const base=String(project.layers.length+i+1).padStart(2,'0')+' - '+name;
      return {name,type:'drum',channel:10,note:drumNotes[voice],voice,midi:'MIDI/'+base+'.mid',
        sample:'Drum kit/'+name+'.wav',stem:events.length?'Stems/'+base+'.wav':null,volume:project.drums.volume,voiceLevel:project.drums.levels?.[voice]??100,muted:project.drums.muted,solo:project.drums.solo};
    });
    return {format:'felt-portable-v1',name:project.name||'Felt project',bpm:project.bpm,key:{root:project.root,mode:project.mode},
      bars:project.barCount,beatsPerBar:4,ppq:PPQ,swing:project.drums.swing,finish:project.finish,
      stemSampleRate:plan.sampleRate,stemFrames:plan.frames,arrangementSeconds:plan.seconds,tailSeconds:plan.tail,
      arrangementMidi:'Arrangement.mid',projectFile:'Project.felt',referenceMix:'Mix reference.wav',synth,drums:drumTracks,
      stemMix:'All populated tracks at full layer level before master processing; including muted or solo-excluded tracks. Original mix levels and mute/solo flags are listed above. The reference mix reflects the original audible mix and selected finishing mode. Empty tracks have MIDI but no stem.'};
  }
  function instructions(m){
    const tracks=[...m.synth,...m.drums].map(t=>'- '+t.name+' | '+(t.stem||'empty')+' | level '+t.volume+'%'+(t.type==='drum'?' · voice '+t.voiceLevel+'%':'')+(t.muted?' | muted':'')+(t.solo?' | solo':'')+(t.type==='drum'?' | GM note '+t.note:'')).join('\n');
    return `FELT — PORTABLE PROJECT\n${m.name}\nTempo: ${m.bpm} BPM · ${m.bars} bars · 4/4\n\nAtmosphere tracks are audio-only: use their aligned WAV stems, not MIDI.\n\nChoose a starting point:\n1. Editable notes: import Arrangement.mid (Standard MIDI File Type 1) into a new project. Use the per-track MIDI files if your DAW combines tracks. Select an instrument for each melodic channel; the original Felt synth is not a DAW plug-in. Drums use GM percussion on MIDI channel 10, and the Drum kit folder includes the original one-shots.\n2. Original sounds: set the DAW tempo to ${m.bpm} BPM. Drag all wanted WAVs from Stems into separate audio tracks at bar 1 / 0:00, without stretching or auto-warping. Each WAV includes leading silence and the same two-second tail. Use either the rendered sounds or their MIDI counterparts to avoid doubling. Set track levels (drums: group level multiplied by voice level) and mute/solo from Manifest.json, then compare with Mix reference.wav. Stems have their instrument effects baked in, not the nonlinear master processing; they may not sum exactly to the reference.\n\nFL Studio: File > Import > MIDI file and choose separate channels/tracks in the import dialog. For WAV stems, import into separate Playlist audio tracks using Producer Edition or its trial. In the time-unlimited FL Studio trial you can import MIDI/audio into a new session, but cannot reopen saved FLP projects until unlocked. This bundle is not an FLP file.\nAbleton Live: import Arrangement.mid or drag individual MIDI files to MIDI tracks. Set the tempo and disable automatic stretching when importing audio stems.\n\nTo continue in Felt: choose Open project and select Project.felt. The backup includes all original project data, including notes/hits outside the selected bar count. Audio and MIDI cover the visible arrangement once; the trailing effect tail is audio only.\n\nTracks:\n${tracks}\n\nEverything was generated locally from the Felt project.\n`;
  }
  // ZIP store method, UTF-8 names, CRC-32. Returns Blob-compatible parts
  // without duplicating the full archive into a contiguous buffer.
  const crcTable=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?(0xedb88320^(c>>>1)):(c>>>1);return c>>>0;});
  function crc32(bytes){let c=0xffffffff;for(let i=0;i<bytes.length;i++)c=crcTable[(c^bytes[i])&255]^(c>>>8);return(c^0xffffffff)>>>0;}
  function asBytes(data){if(typeof data==='string')return utf8(data);if(data instanceof Uint8Array)return data;if(data instanceof ArrayBuffer)return new Uint8Array(data);throw new Error('Missing or invalid project archive data.');}
  function zipParts(entries){
    if(!entries.length||entries.length>65535)throw new Error('Invalid ZIP file count.');
    const parts=[],directory=[],names=new Set();let offset=0,dirSize=0;
    for(const {name,data} of entries){
      if(typeof name!=='string'||name.split('/').some(p=>!p||p==='.'||p==='..')||name.includes('\\')||names.has(name))throw new Error('Invalid ZIP entry.');
      names.add(name);const path=utf8(name),bytes=asBytes(data),len=bytes.byteLength,crc=crc32(bytes);
      if(path.length>65535||len>0xffffffff||offset+30+path.length+len>0xffffffff)throw new Error('Project archive is too large.');
      const header=new Uint8Array(30+path.length),h=new DataView(header.buffer);
      h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(12,33,true);
      h.setUint32(14,crc,true);h.setUint32(18,len,true);h.setUint32(22,len,true);h.setUint16(26,path.length,true);header.set(path,30);
      const entry=new Uint8Array(46+path.length),v=new DataView(entry.buffer);
      v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint16(8,0x800,true);v.setUint16(14,33,true);
      v.setUint32(16,crc,true);v.setUint32(20,len,true);v.setUint32(24,len,true);v.setUint16(28,path.length,true);v.setUint32(42,offset,true);entry.set(path,46);
      parts.push(header,bytes);directory.push(entry);offset+=header.length+len;dirSize+=entry.length;
    }
    if(offset+dirSize+22>0xffffffff)throw new Error('Project archive is too large.');
    const end=new Uint8Array(22),e=new DataView(end.buffer);
    e.setUint32(0,0x06054b50,true);e.setUint16(8,entries.length,true);e.setUint16(10,entries.length,true);e.setUint32(12,dirSize,true);e.setUint32(16,offset,true);
    return [...parts,...directory,end];
  }
  return Object.freeze({FORMAT,PPQ,STEP,drumNotes,snapshot,newProject,restore,basename,midi,manifest,instructions,zipParts,json,crc32});
});

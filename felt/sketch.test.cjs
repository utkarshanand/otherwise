const {test}=require('node:test'),assert=require('node:assert/strict');
const S=require('./sketch.js'),P=require('./project.js');
let i=0;const id=()=>String(++i);
const note=(m=53,start=0,len=16,vel=88)=>({m,start,len,vel});
const json=(notes=[note()],name='Hazy dusk')=>JSON.stringify({format:S.FORMAT,name,notes});
const base=()=>P.load(null,50,id,{minor:[0,2,3,5,7,8,10,12]});
const fixture=[[53,56,60,63],[49,53,56,60],[56,60,63,67],[51,55,58,65]].flatMap((chord,b)=>chord.map((m,j)=>note(m,b*16,16,88-j*4)));
test('original four-bar sketch accepts raw JSON and a GPT code fence',()=>{
  const raw=json(fixture),p=S.parse(raw);assert.equal(p.notes.length,16);assert.equal(p.bars,4);assert.deepEqual(S.parse('\x60\x60\x60json\n'+raw+'\n\x60\x60\x60'),p);
});
test('malformed input, unknown fields, wrong version, empty/oversized sketches fail',()=>{
  for(const s of ['', '{', '{}', 'surrounding '+json(), json([]),json([note()],' '),json([note()],'a'.repeat(41)),json([note()],'bad\nname'),json(new Array(513).fill(note())),json().replace('felt-sketch-v1','felt-sketch-v2'),json().replace('"vel":88','"vel":88,"extra":true'),' '.repeat(65537)])assert.throws(()=>S.parse(s));
});
test('range, integer, velocity and duration validation',()=>{
  for(const n of [note(35),note(84),note('53'),note(53,-1),note(53,1.5),note(53,0,0),note(53,255,2),note(53,0,1.1),note(53,0,16,128),note(53,0,16,0),note(53,0,16,70.2)])assert.throws(()=>S.parse(json([n])));
  assert.equal(S.parse(json([note(36,127,1,1),note(83,0,128,127)])).bars,8);
});
test('reject overlaps and excessive simultaneous notes, allow adjacent notes and chords',()=>{
  assert.throws(()=>S.parse(json([note(),note(53,15)])),/overlaps/);
  assert.throws(()=>S.parse(json(Array.from({length:17},(_,j)=>note(36+j)))),/simultaneous/);
  assert.equal(S.parse(json([note(),note(53,16),note(54)])).notes.length,3);
});
test('import creates independent layer, keeps project/settings, expands only when needed',()=>{
  const p=base(),active=p.layers[0];active.name='Hazy dusk';active.notes=[{...note(50,96),id:id()}];active.params[0]=87;active.instrument='ghost';active.preset='custom';
  const before=JSON.stringify(p);
  const result=S.plan(json(fixture),p.layers,active,2,id);
  assert.equal(JSON.stringify(p),before);assert.equal(result.bars,4);assert.equal(result.layer.name,'Hazy dusk 2');
  assert.equal(result.layer.instrument,'ghost');assert.equal(result.layer.preset,'custom');assert.deepEqual(result.layer.params,active.params);
  assert.notEqual(result.layer.params,active.params);assert.equal(result.layer.volume,75);assert.equal(result.layer.muted,false);
  assert.equal(new Set(result.layer.notes.map(n=>n.id)).size,fixture.length);assert.equal(S.plan(json(fixture),p.layers,active,8,id).bars,8);
  const saved={...p,barCount:result.bars,layers:[...p.layers,result.layer],activeLayerId:result.layer.id};
  const restored=P.load(JSON.parse(JSON.stringify(saved)),70,id,{minor:[0,2,3,5,7,8,10,12]});
  assert.deepEqual(restored.layers[1].notes.map(({id,...n})=>n),fixture);assert.equal(restored.layers[0].notes[0].start,96);
});
test('full project is rejected without mutation',()=>{
  const p=base();while(p.layers.length<P.MAX_LAYERS)p.layers.push(P.addLayer(p.layers,'blank',id));
  const snapshot=JSON.stringify(p);assert.throws(()=>S.plan(json(),p.layers,p.layers[0],8,id),/eight layers/);assert.equal(JSON.stringify(p),snapshot);
});

test('a sketch placing notes in bars 9–16 expands the workspace without changing existing notes',()=>{
  const p=base(),pitches=[note(53,128,16),note(57,240,16),note(60,255,1)];
  const result=S.plan(json(pitches),p.layers,p.layers[0],8,id);
  assert.equal(result.bars,16);assert.equal(result.sketchBars,16);assert.equal(result.layer.notes[2].start,255);assert.equal(p.barCount,8);
});

test('drum sketch repeats a two-bar beat through bar 16 and keeps existing hits, mix and notes',()=>{
  const D=require('./drums'),p=base(),d=D.load({swing:15,volume:55});
  d.hits.kick[0]=100;
  const raw=JSON.stringify({format:S.DRUM_FORMAT,name:'Pocket',startBar:5,repeat:6,bars:[{kick:[[1,96]],snare:[[5,80]],hat:[],open:[]},{kick:[[12,90]],snare:[],hat:[[16,64]],open:[]}]});
  const result=S.plan(raw,p.layers,p.layers[0],8,id,d);
  assert.equal(result.bars,16);assert.equal(result.hits.length,24);assert.equal(result.drums.hits.kick[64],96);assert.equal(result.drums.hits.hat[255],64);
  assert.equal(result.drums.hits.kick[0],100);assert.equal(result.drums.swing,15);assert.equal(result.drums.volume,55);assert.equal(d.hits.kick[64],0);
  assert.throws(()=>S.plan(raw,p.layers,p.layers[0],16,id,result.drums),/Existing/);
});
test('drum parser rejects duplicates, out-of-range steps, unknown voices and repeats beyond 16 bars',()=>{
  const d={format:S.DRUM_FORMAT,name:'Pocket',startBar:1,repeat:1,bars:[{kick:[[1,96]],snare:[],hat:[],open:[]}]};
  for(const edit of [x=>x.startBar=0,x=>x.repeat=17,x=>x.bars[0].kick.push([1,90]),x=>x.bars[0].kick=[[17,100]],x=>x.bars[0].kick=[[1,128]],x=>x.bars[0].rim=[]]){
    const copy=structuredClone(d);edit(copy);assert.throws(()=>S.parse(JSON.stringify(copy)));
  }
});

const test=require('node:test'),assert=require('node:assert/strict'),P=require('./project.js'),M=require('./model.js');
let count=0;const id=()=>String(++count),scales={minor:[0,2,3,5,7,8,10,12],major:[0,2,4,5,7,9,11,12]};
const chord=[{id:'old',m:61,start:0,len:32,vel:90},{id:'old2',m:68,start:0,len:32,vel:80}];
test('schema 5 migrates existing notes, instrument, preset, parameter values and timing into a single layer',()=>{
  const data={schema:5,notes:chord,params:[42,25,45,48,20,65],instrument:'ghost',preset:'midnight',bpm:70,root:1,mode:'minor',barCount:8};
  const migrated=P.load(data,50,id,scales),l=migrated.layers[0];
  assert.deepEqual(l.notes.map(({id,...n})=>n),chord.map(({id,...n})=>n));
  assert.deepEqual(l.params,data.params);assert.equal(l.instrument,'ghost');assert.equal(l.preset,'midnight');assert.equal(migrated.bpm,70);assert.equal(l.volume,100);
  assert.equal(migrated.activeLayerId,l.id);
});
test('new layers never share note or parameter arrays; role starters choose distinct sounds',()=>{
  const p=P.load(null,50,id,scales),a=p.layers[0],b=P.addLayer(p.layers,'bass',id);p.layers.push(b);
  b.params[0]=99;b.notes.push({...chord[0]});
  assert.equal(a.notes.length,0);assert.notEqual(a.params[0],99);assert.equal(b.preset,'weight');assert.notEqual(a.color,b.color);
  assert.equal(P.addLayer(p.layers,'bass',id).name,'Bass 2');
});
test('layered projects round trip active track, sound, mixer state and notes',()=>{
  const p=P.load({notes:chord},50,id,scales),b=P.addLayer(p.layers,'melody',id);p.layers.push(b);p.activeLayerId=b.id;b.muted=true;b.volume=42;
  const q=P.load(JSON.parse(JSON.stringify(p)),70,id,scales);
  assert.equal(q.activeLayerId,b.id);assert.equal(q.layers[1].muted,true);assert.equal(q.layers[1].volume,42);assert.equal(q.layers[0].notes.length,2);
  assert.throws(()=>P.load({layers:[]},70,id,scales));
});
test('loop length follows all occupied layers, including muted layers, while preserving hidden notes',()=>{
  const a={notes:chord,muted:false},b={notes:[{m:55,start:64,len:8,vel:80}],muted:true};
  assert.equal(P.loopEnd([a,b],128),80);assert.equal(P.loopEnd([a,b],64),32);assert.equal(P.loopEnd([],128),16);
  assert.equal(b.notes.length,1);
});
test('mute/solo and global mute are independent of active editor',()=>{
  const a={muted:false,solo:false},b={muted:false,solo:true};
  assert.equal(P.audible(a,[a,b]),false);assert.equal(P.audible(b,[a,b]),true);
  b.muted=true;assert.equal(P.audible(b,[a,b]),false);assert.equal(P.audible(a,[a,b],true),false);
  b.solo=false;assert.equal(P.audible(a,[a,b]),true);
});
test('limit prevents uncontrolled layer growth',()=>{
  const layers=[];for(let i=0;i<P.MAX_LAYERS;i++)layers.push(P.addLayer(layers,'blank',id));assert.equal(P.addLayer(layers,'blank',id),null);
});

test('atmosphere layers preserve source and customized parameters; bar toggles merge and split clips',()=>{
  const p=P.load(null,50,id,scales),l=P.addLayer(p.layers,'atmosphere',id);
  assert.equal(l.instrument,'atmosphere');assert.equal(l.volume,30);assert.equal(Object.keys(P.bank(l.instrument)).length,6);
  l.preset='rain';l.params=P.bank(l.instrument).rain.slice();l.params[1]=19;
  for(const i of [0,1,2])l.notes=P.atmosphereBar(l.notes,i,id);
  assert.deepEqual(l.notes.map(n=>[n.start,n.len]),[[0,48]]);
  l.notes=P.atmosphereBar(l.notes,1,id);
  assert.deepEqual(l.notes.map(n=>[n.start,n.len]),[[0,16],[32,16]]);
  p.layers.push(l);const restored=P.load(JSON.parse(JSON.stringify(p)),70,id,scales).layers[1];
  assert.equal(restored.instrument,'atmosphere');assert.equal(restored.preset,'rain');assert.equal(restored.params[1],19);
  assert.equal(P.loopEnd([restored],128),48);
  assert.equal(P.addLayer(p.layers,'pad',id).instrument,'soft');
});

test('sampled piano preset and existing notes persist after switching and saving',()=>{
  const p=P.load({notes:chord},50,id,scales),l=p.layers[0];l.instrument='piano';l.preset='grand';l.params=P.bank('piano').grand.slice();
  const restored=P.load(JSON.parse(JSON.stringify(p)),70,id,scales).layers[0];
  assert.equal(restored.instrument,'piano');assert.equal(restored.preset,'grand');assert.deepEqual(restored.notes.map(({id,...n})=>n),chord.map(({id,...n})=>n));
  assert.equal(P.addLayer(p.layers,'piano',id).instrument,'piano-original');
  assert.equal(P.load({notes:chord,instrument:'piano-original'},50,id,scales).layers[0].instrument,'piano-original');
});

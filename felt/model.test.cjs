const test=require('node:test'), assert=require('node:assert/strict'), M=require('./model.js');
let counter=0;const id=()=>String(++counter);
const note=(m,start,len,vel=96)=>({id:id(),m,start,len,vel});

test('migrate bar-local 0.3/0.4 events to absolute ticks, including hidden bars',()=>{
  const pattern=Array.from({length:8},()=>[]);
  pattern[0]=[{m:54,start:0,len:16,vel:72}];pattern[1]=[{m:50,start:4,len:8,vel:96}];pattern[7]=[{m:70,start:15,len:1,vel:127}];
  const n=M.migratePattern(pattern,30,id,5,[0,2,3,5,7,8,10,12]);
  assert.deepEqual(n.map(({m,start,len,vel})=>[m,start,len,vel]),[[54,0,16,72],[50,20,8,96],[70,127,1,127]]);
  assert.equal(new Set(n.map(x=>x.id)).size,3);
});
test('migrate 0.2 contiguous scale cells into MIDI events',()=>{
  const pattern=[Array.from({length:8},()=>Array(16).fill(false))];
  pattern[0][7][13]=pattern[0][7][14]=true;
  assert.deepEqual(M.migratePattern(pattern,20,id,5,[0,2,3,5,7,8,10,12]).map(({m,start,len})=>[m,start,len]),[[53,13,2]]);
});
test('stamp crosses a bar; pitches correct, duration capped only at timeline end',()=>{
  const chord=M.chordAt('min9',54,12,16,96,64);
  assert.deepEqual(chord.map(n=>n.m),[54,57,61,64,68]);
  assert.ok(chord.every(n=>n.start===12&&n.len===16&&M.valid(n,64)));
  assert.ok(M.chordAt('maj7',50,62,16,96,64).every(n=>n.len===2));
  assert.ok(M.chordAt('min9',75,0,16,96,64).some(n=>!M.valid(n,64)));
});
test('note can move and resize over a bar line; trims preserve opposite edge',()=>{
  const n=note(54,12,4);
  assert.deepEqual(M.transform(n,'move',7,-2,64),{...n,m:56,start:19});
  assert.deepEqual(M.transform(n,'right',9,0,64),{...n,len:13});
  assert.deepEqual(M.transform(n,'left',-5,0,64),{...n,start:7,len:9});
  assert.equal(M.transform(n,'left',99,0,64).len,1);
  assert.equal(M.transform(n,'right',100,0,64).len,52);
});
test('overlap is rejected, adjacent same-pitch notes remain legal',()=>{
  const n=note(60,12,8),o=note(60,20,4);
  assert.equal(M.fits([n],o,64),true);
  assert.equal(M.fits([n],{...o,start:19},64),false);
  assert.equal(M.fits([n],{...o,start:19,m:61},64),true);
  assert.equal(M.fits([n],n,64,n.id),true);
  assert.equal(M.drawAt([n],60,10,4,96,64).len,2);
});
test('split preserves full duration with unique IDs across bar line',()=>{
  const n=note(63,10,20),p=M.split(n,16,id);
  assert.deepEqual(p.map(x=>[x.start,x.len]),[[10,6],[16,14]]);
  assert.notEqual(p[0].id,p[1].id);assert.equal(M.split(n,10,id),null);assert.equal(M.split(n,30,id),null);
});
test('clear one bar preserves portions before and after the range',()=>{
  const n=note(60,10,30),p=M.removeRange([n],16,32,id);
  assert.deepEqual(p.map(x=>[x.start,x.len]),[[10,6],[32,8]]);
  assert.notEqual(p[0].id,p[1].id);
});
test('repeat bar copies the sounding slices without touching hidden bars',()=>{
  const n=note(60,12,10),hidden=note(65,80,8);
  const p=M.repeatBar([n,hidden],0,4,id);
  assert.deepEqual(p.filter(x=>x.m===60).map(x=>[x.start,x.len]),[[12,4],[28,4],[44,4],[60,4]]);
  assert.deepEqual(p.find(x=>x.id===hidden.id),hidden);
});
test('playback starts crossing notes once and clips at loop boundary',()=>{
  const n=note(60,14,10);
  assert.equal(M.eventsAt([n],14,64)[0].len,10);
  assert.equal(M.eventsAt([n],16,64).length,0);
  assert.equal(M.eventsAt([n],14,16)[0].len,2);
  assert.equal(n.len,10);
});
test('zoom keeps the same musical tick underneath the pointer',()=>{
  assert.equal(M.scrollForAnchor(100,200,10,20),400);
  assert.equal((100+200)/10,(400+200)/20);
});
test('normalization rejects malformed events and clamps velocity',()=>{
  const n=M.normalize([{m:60,start:15,len:5,vel:500},{m:90,start:0,len:1},{m:60,start:127,len:2},{m:60,start:0,len:0}],id);
  assert.equal(n.length,1);assert.equal(n[0].vel,127);
});

const {test}=require('node:test'),assert=require('node:assert/strict');
const A=require('./arrangement.js'),M=require('./model.js');
const n=(id,m,start,len,vel=90)=>({id,m,start,len,vel});
test('overview preserves exact note start, duration and pitch ordering across layers',()=>{
  const notes=[n('a',53,0,16),n('b',56,0,16),n('c',60,16,8)];
  const original=JSON.stringify(notes),events=A.project(notes,64);
  assert.equal(JSON.stringify(notes),original);
  assert.equal(events[0].x,0);assert.equal(events[0].width,25);
  assert.equal(events[1].x,0);assert.equal(events[1].width,25);
  assert.equal(events[2].x,25);assert.equal(events[2].width,12.5);
  assert.ok(events[0].y>events[1].y&&events[1].y>events[2].y);
});
test('hidden notes are excluded from overview; crossing notes are clipped only visually',()=>{
  const notes=[n('a',53,12,8),n('b',56,16,4),n('c',80,40,4)];
  const events=A.project(notes,16);assert.equal(events.length,1);assert.equal(events[0].x,75);assert.equal(events[0].width,25);assert.equal(notes[0].len,8);
  assert.deepEqual(A.project([],16),[]);
});
test('pitch projection is safe at both keyboard boundaries and for wide voicings',()=>{
  for(const notes of [[n('a',M.MIN,0,4)],[n('b',M.MAX,0,4)],[n('a',M.MIN,0,4),n('b',M.MAX,0,4)]]){
    const {low,high}=A.pitchRange(notes);assert.ok(low>=M.MIN&&high<=M.MAX&&high>low);
    assert.ok(A.project(notes,16).every(e=>e.y>=9&&e.y<=91));
  }
  assert.deepEqual(A.pitchRange([]),{low:48,high:60});
});
test('click position maps to a bounded exact time; edit focus favors notes near selected bar',()=>{
  assert.equal(A.tickAt(0,64),0);assert.equal(A.tickAt(.5,64),32);assert.equal(A.tickAt(1,64),63);assert.equal(A.tickAt(-.1,64),0);
  const notes=[n('a',41,0,16),n('b',67,32,16),n('c',83,96,16)];
  assert.equal(A.focusPitch(notes,1,64),44);assert.equal(A.focusPitch(notes,33,64),70);assert.equal(A.focusPitch(notes,50,64),70);assert.equal(A.focusPitch([],0,64),64);
});

test('voicings expose both shared onsets and later overlapping notes',()=>{
  const n=(id,m,start,len=8)=>({id,m,start,len,vel:96});
  const groups=A.voicings([n('a',60,0),n('b',64,0),n('c',67,4),n('d',65,16),n('e',69,16)],32);
  assert.deepEqual(groups.map(g=>g.tick),[0,4,16]);
  assert.equal(A.voicingAt(groups,4).tick,4);
  assert.equal(A.voicingAt(groups,17).tick,16);
  assert.equal(A.voicingAt(groups,32),null);
});

test('voicing draft can change pitch and add notes without changing input or timing',()=>{
  const a={id:'a',m:60,start:0,len:8,vel:90},b={id:'b',m:64,start:0,len:16,vel:100},c={id:'c',m:67,start:16,len:8,vel:80};
  const notes=[a,b,c],draft=[{...a,m:72},b,{id:'d',m:71,start:0,len:8,vel:96}];
  const next=A.voicingEdit(notes,[a,b],draft,32);
  assert.deepEqual(next,[c,...draft]);assert.equal(notes[0].m,60);assert.equal(next[2].len,16);
});

test('voicing edits reject stale, colliding, duplicate and out-of-range events',()=>{
  const a={id:'a',m:60,start:0,len:8,vel:90},b={id:'b',m:64,start:0,len:16,vel:100},c={id:'c',m:72,start:4,len:8,vel:80},notes=[a,b,c];
  assert.equal(A.voicingEdit(notes,[a,b],[{...a,m:72},b],32),null);
  assert.equal(A.voicingEdit(notes,[a,b],[a,{...b,m:60}],32),null);
  assert.equal(A.voicingEdit(notes,[a,b],[{...a,m:84},b],32),null);
  assert.equal(A.voicingEdit(notes,[{...a,m:61},b],[a,b],32),null);
  assert.equal(A.voicingEdit(notes,[a,b],[a,{...b,id:'a'}],32),null);
  assert.equal(A.voicingEdit(notes,[a,b],[],32),null);
});

test('chord regions do not cover adjacent onsets or the loop boundary',()=>{
  const notes=[n('a',60,0,12),n('b',64,0,16),n('c',65,4,4),n('d',67,16,16),n('e',71,16,24)];
  assert.deepEqual(A.chordRegions(notes,24),[{tick:0,x:0,width:4/24*100,count:2},{tick:4,x:4/24*100,width:12/24*100,count:3},{tick:16,x:16/24*100,width:8/24*100,count:2}]);
});

test('shape variations retain timing, preserve source, and actually change spacing',()=>{
  const notes=[n('a',53,0,16),n('b',56,0,12),n('c',60,0,16),n('d',63,0,16)],before=JSON.stringify(notes);
  const spread=A.shapeVoicing(notes,notes,notes,32,'spread');
  assert.equal(spread[0].m,41);assert.equal(spread[0].len,16);
  const close=A.shapeVoicing(notes,notes,spread,32,'close');
  assert.equal(Math.max(...close.map(n=>n.m))-Math.min(...close.map(n=>n.m)),10);
  const depth=A.shapeVoicing(notes,notes,notes,32,'depth',()=> 'new',82);
  assert.deepEqual(depth.at(-1),{id:'new',m:41,start:0,len:12,vel:82});
  assert.equal(JSON.stringify(notes),before);
});

test('shaping will not collide with independent notes or exceed pitch range',()=>{
  const chord=[n('a',36,0,8),n('b',83,0,8)],notes=[...chord,n('c',48,0,8),n('d',71,0,8)];
  assert.equal(A.shapeVoicing(notes,chord,chord,32,'spread'),null);
  assert.equal(A.shapeVoicing(notes,chord,chord,32,'close'),null);
  assert.equal(A.shapeVoicing(notes,chord,chord,32,'depth'),null);
});

test('staggered attacks form an editable group without changing their original timing',()=>{
  const source=[n('a',53,0,16),n('b',56,1,15),n('c',60,2,14),n('d',63,3,13),n('e',49,16,16),n('f',53,17,15),n('g',56,18,14)];
  const groups=A.voicings(source,32);
  assert.deepEqual(groups.map(g=>[g.tick,g.events.length]),[[0,4],[16,3]]);
  const original=groups[0].events;
  assert.deepEqual(A.voicingTiming(original),{start:3,len:13});
  const depth=A.shapeVoicing(source,original,original,32,'depth',()=> 'new',90);
  assert.deepEqual(depth.at(-1),{id:'new',m:41,start:3,len:13,vel:90});
  const next=A.voicingEdit(source,original,depth,32);
  for(const old of source)assert.deepEqual(next.find(n=>n.id===old.id),old);
  assert.equal(A.voicingEdit(source,original,[{...original[0],start:3},...original.slice(1)],32),null);
});

test('nonoverlapping notes are not falsely grouped; long overlaps are selectable',()=>{
  assert.deepEqual(A.voicings([n('a',53,0,2),n('b',56,2,2)],16),[]);
  const grouped=A.voicings([n('a',53,0,16),n('b',56,8,8)],16);
  assert.deepEqual(grouped.map(g=>g.tick),[8]);assert.equal(grouped[0].events.length,2);
});

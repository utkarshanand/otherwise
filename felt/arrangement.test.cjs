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

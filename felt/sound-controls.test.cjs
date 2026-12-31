const test=require('node:test');
const assert=require('node:assert/strict');
const {forInstrument,envelope}=require('./sound-controls.js');
test('every sound engine exposes only the parameters it actually uses',()=>{
  const expected={soft:[0,1,2,4,5],harmonium:[0,1,2,4,5],ghost:[0,1,2,4,5],'piano-original':[0,1,2,4,5],piano:[0,1,2,4,5],atmosphere:[0,1,4,5],sample:[5]};
  for(const [kind,indices] of Object.entries(expected)){
    const controls=forInstrument(kind);
    assert.deepEqual(Object.keys(controls).map(Number),indices);
    for(const copy of Object.values(controls)){
      for(const key of ['label','low','high','help'])assert.ok(copy[key]?.length>2,kind+' '+key);
      assert.notEqual(copy.low,copy.high);
    }
  }
});
test('the common echo and instrument-specific movement descriptions are accurate',()=>{
  assert.equal(forInstrument('soft')[5],forInstrument('sample')[5]);
  assert.match(forInstrument('harmonium')[4].help,/air pressure/);
  assert.match(forInstrument('ghost')[4].help,/speed of pitch/);
  assert.match(forInstrument('atmosphere')[1].help,/Reduce high frequencies/);
  assert.deepEqual(Object.keys(envelope),['attack','decay','sustain','release']);
});

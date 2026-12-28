const test=require('node:test'),assert=require('node:assert/strict');
const S=require('./sample'),X=require('./portable');
const scales={minor:[0,2,3,5,7,8,10,12]};
let i=0;const id=()=>String(++i);
function make(){
  const pcm=S.encode(Float32Array.from({length:640},(_,i)=>i<320?-.25:.75));
  return S.load({pcm,rate:S.rate,start:80,end:600,reverse:false,loop:true});
}
test('trim and reverse use source frames and preserve the original',()=>{
  const s=make(),a=S.decode(s),b=S.decode({...s,reverse:true});
  assert.equal(a.length,520);assert.ok(Math.abs(a[0]+.25)<.0001);
  assert.ok(Math.abs(a.at(-1)-.75)<.0001);
  assert.deepEqual(b,a.reverse());assert.equal(S.decode(s,true).length,640);
});
test('source boundaries and malformed payloads are rejected',()=>{
  const s=make();
  for(const bad of [{start:-1},{start:300},{end:641},{end:400.5},{pcm:'?'},{rate:1}])
    assert.throws(()=>S.load({...s,...bad}),/Invalid/);
});
test('editable project preserves embedded sample, loop, direction and trim',()=>{
  const p=X.newProject(id,scales);
  Object.assign(p.layers[0],{instrument:'sample',sample:{...make(),reverse:true}});
  const copy=X.restore(X.json(X.snapshot(p)),id,scales);
  assert.deepEqual(copy.layers[0].sample,p.layers[0].sample);
  assert.equal(copy.layers[0].instrument,'sample');
});
test('sample edges ramp to silence',()=>{
  const data=S.decode(make());
  const ac={createBuffer:(channels,n,rate)=>{const f=new Float32Array(n);return {getChannelData:()=>f}}};
  const f=S.buffer(ac,data,0,data.length,false).getChannelData(0);
  assert.equal(Math.abs(f[0]),0);assert.equal(f.at(-1),0);assert.ok(f[100]<0);
});

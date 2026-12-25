const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('./finish'),R=require('./render'),P=require('./project'),D=require('./drums'),X=require('./portable');
function buffer(seconds,fn){
 const a=new Float32Array(48000*seconds),b=new Float32Array(a.length);
 for(let i=0;i<a.length;i++){const [l,r]=fn(i);a[i]=l;b[i]=r;}
 return {numberOfChannels:2,sampleRate:48000,length:a.length,getChannelData:c=>c?b:a};
}
const tone=(amp,i)=>amp*Math.sin(2*Math.PI*1000*i/48000);
test('quiet stereo test tone is raised to a useful gated loudness; balanced and present differ',()=>{
 const input=()=>buffer(3,i=>[tone(.025,i),tone(.025,i)]);
 const a=input(),b=input(),before=F.measure(a);
 assert.ok(before.lufs < -28);
 const balanced=F.finish(a,'balanced'),present=F.finish(b,'present');
 assert.ok(Math.abs(balanced.after.lufs+16)<.15);
 assert.ok(Math.abs(present.after.lufs+12)<.15);
 assert.ok(balanced.gainDb>12);assert.ok(present.after.lufs>balanced.after.lufs+3.5);
 assert.ok(balanced.after.peak<=F.ceiling+1e-6);
});
test('as mixed leaves quiet waveform untouched and protects a hot waveform',()=>{
 const a=buffer(2,i=>[tone(.02,i),tone(.01,i)]),original=a.getChannelData(0).slice();
 const stats=F.finish(a,'natural');assert.equal(stats.gainDb,0);assert.deepEqual(a.getChannelData(0),original);
 const hot=buffer(2,i=>[tone(1.2,i),tone(.6,i)]),result=F.finish(hot,'natural');
 assert.ok(result.after.peak<=F.ceiling+1e-6);assert.ok(result.gainDb<0);
});
test('linked limiter protects peaks, maintains stereo balance and leaves silence silent',()=>{
 const a=buffer(4,i=>{const x=i%24000===0?1.2:tone(.018,i);return [x,x*.5];});
 const r=F.finish(a,'present');assert.ok(r.limited);assert.ok(r.after.peak<=F.ceiling+1e-6);
 assert.ok(r.gainDb<=24);
 for(let i=0;i<a.length;i+=13)assert.ok(Math.abs(a.getChannelData(0)[i]*.5-a.getChannelData(1)[i])<1e-6);
 const silence=buffer(2,()=>[0,0]);const s=F.finish(silence,'balanced');assert.equal(s.after.lufs,null);assert.equal(s.after.peak,0);
});
test('gated loudness is comparable when silence follows active audio',()=>{
 const a=buffer(3,i=>[tone(.06,i),tone(.06,i)]),b=buffer(7,i=>i<144000?[tone(.06,i),tone(.06,i)]:[0,0]);
 assert.ok(Math.abs(F.measure(a).lufs-F.measure(b).lufs)<.5);
});
test('project and portable backup preserve final loudness and independent drum balances',()=>{
 let n=0;const id=()=>String(++n),scales={minor:[0,2,3,5,7,8,10,12]};
 const p=P.load(null,50,id,scales);assert.equal(p.finish,'balanced');assert.equal(D.load().levels.kick,100);
 p.finish='present';p.layers[0].volume=143;p.drums=D.load({volume:125,levels:{kick:32,snare:150,hat:-8,open:1000}});
 const restored=X.restore(X.json(X.snapshot(p)),id,scales);assert.equal(restored.finish,'present');assert.equal(restored.layers[0].volume,143);
 assert.deepEqual(restored.drums.levels,{kick:32,snare:150,hat:0,open:150});assert.equal(restored.drums.volume,125);
 const m=X.manifest(restored,R.plan(128,84,1));assert.equal(m.finish,'present');assert.equal(m.drums[0].voiceLevel,32);
 assert.equal(F.normalize('bad'),'balanced');
});

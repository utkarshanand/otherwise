const test=require('node:test'),assert=require('node:assert/strict'),E=require('./envelope'),P=require('./project'),S=require('./sketch');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('legacy envelope preserves both engines’ preset attack, target decay and release',()=>{
 const p=.48,soft=E.defaults('soft',P.presets.haze),ghost=E.defaults('ghost',P.ghostPresets.midnight);
 close(soft.attack,.008+p*p*.48);close(soft.release,.06+p*p*1.1);close(soft.decay/5,.15);close(soft.sustain*.13,.095);
 close(ghost.attack,.006+p*.035);close(ghost.release,.15+p*1.3);close(ghost.decay/5,.55+p);close(ghost.sustain*.115,.035);
});
test('manual envelopes normalize and logarithmic slider values round-trip',()=>{
 assert.equal(E.normalize({attack:1}),null);assert.equal(E.normalize({attack:1,decay:NaN,sustain:.3,release:1}),null);
 assert.deepEqual(E.normalize({attack:-1,decay:100,sustain:2,release:0}),{attack:.002,decay:8,sustain:1,release:.03});
 for(const k of E.keys)for(const n of [0,50,500,950,1000])assert.equal(E.toSlider(k,E.fromSlider(k,n)),n);
});
test('custom envelope is a separate local layer setting and project name survives reload',()=>{
 let i=0;const id=()=>String(++i),scales={minor:[0,2,3,5,7,8,10,12]};
 const project=P.load(null,50,id,scales),layer=project.layers[0];
 assert.equal(layer.envelope,null);layer.envelope={attack:.4,decay:.6,sustain:.5,release:1.1};project.name='Morning light';
 const restore=P.load(JSON.parse(JSON.stringify(project)),70,id,scales);
 assert.equal(restore.name,'Morning light');assert.deepEqual(restore.layers[0].envelope,layer.envelope);
 const raw=JSON.stringify({format:'felt-sketch-v1',name:'New',notes:[{m:60,start:0,len:16,vel:80}]});
 // Imported layer inherits an independent sound envelope.
 const imported=S.plan(raw,project.layers,layer,project.barCount,id);
 assert.deepEqual(imported.layer.envelope,layer.envelope);assert.notEqual(imported.layer.envelope,layer.envelope);
});
test('short release fallback reconstructs a truncated attack without jumping to peak',()=>{
 const env={attack:1,decay:.8,sustain:.2,release:1},peak=.1,v={envelope:env,peak,start:2,releaseAt:Infinity},calls=[];
 const g={setValueAtTime:(...a)=>calls.push(['value',...a]),linearRampToValueAtTime:(...a)=>calls.push(['ramp',...a]),setTargetAtTime:(...a)=>calls.push(['target',...a]),cancelScheduledValues:(...a)=>calls.push(['cancel',...a])};
 E.start(g,2,peak,env);E.release(g,2.25,v,false);
 close(E.amplitude(env,peak,.25),.025);assert.deepEqual(calls.slice(-3),[['cancel',2.25],['ramp',.025,2.25],['target',0,2.25,.25]]);
});

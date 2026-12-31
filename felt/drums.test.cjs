const test=require('node:test'),assert=require('node:assert/strict'),D=require('./drums.js'),P=require('./project.js'),R=require('./render.js');
test('a legacy project has an empty rhythm grid; malformed hits are bounded',()=>{
 const state=D.load();assert.equal(D.lastTick(state,128),0);assert.equal(state.hits.kick.length,256);
 const input=D.load({hits:{kick:[-1,128,NaN,96]},swing:99,volume:-5});assert.deepEqual(input.hits.kick.slice(0,4),[0,127,0,96]);assert.equal(input.swing,60);assert.equal(input.volume,0);
});
test('user hit survives local round-trip; hidden bars do not extend the current loop',()=>{
 const state=D.load();state.hits.kick[32]=96;const next=D.load(JSON.parse(JSON.stringify(state)));
 assert.equal(D.lastTick(next,32),0);assert.equal(D.lastTick(next,64),33);assert.deepEqual(D.hitsAt(next,32),[{voice:'kick',velocity:96}]);
});
test('repeat and clear preserve original data and hidden bars',()=>{
 const d=D.load();d.hits.kick[2]=96;d.hits.snare[90]=120;
 const r=D.repeat(d,0,4);assert.equal(r.hits.kick[18],96);assert.equal(r.hits.kick[50],96);assert.equal(r.hits.snare[90],120);assert.equal(d.hits.kick[18],0);
 const c=D.clear(r,1);assert.equal(c.hits.kick[18],0);assert.equal(c.hits.kick[2],96);assert.equal(r.hits.kick[18],96);
});
test('swing delays only odd sixteenths and drum solo participates in mixer',()=>{
 const d=D.load({swing:50,solo:true});const l={muted:false,solo:false};
 assert.equal(D.swingOffset(d,1,.2),.1);assert.equal(D.swingOffset(d,2,.2),0);assert.equal(P.audible(d,[d,l]),true);assert.equal(P.audible(l,[d,l]),false);
});
test('export plans include tail and guard memory; WAV has correct PCM16 stereo header',()=>{
 const p=R.plan(16,120,2);assert.equal(p.seconds,4);assert.equal(p.frames,288000);assert.throws(()=>R.plan(128,45,16));
 const buffer={numberOfChannels:2,length:2,sampleRate:48000,getChannelData:c=>Float32Array.from(c?[0,-.5]:[.5,0])};
 const b=R.wav(buffer),v=new DataView(b);assert.equal(b.byteLength,52);assert.equal(Buffer.from(b).subarray(0,4).toString(),'RIFF');assert.equal(v.getUint16(22,true),2);assert.equal(v.getUint32(24,true),48000);assert.equal(v.getUint32(40,true),8);assert.equal(v.getInt16(44,true),16384);assert.equal(v.getInt16(50,true),-16384);
});
test('new warm presets and layer role preserve existing preset names',()=>{
 const l=P.addLayer([],'warm',()=> 'warm');assert.equal(l.preset,'velvet');assert.equal(P.labels[l.preset],'Velvet');assert.ok(P.presets.amber);assert.ok(P.ghostPresets.worn);assert.ok(P.presets.haze);
});

test('new and legacy kit identifiers round trip without changing hit slots',()=>{const fresh=D.load();assert.equal(fresh.kit,'original');fresh.hits.kick[7]=96;const old=JSON.parse(JSON.stringify(fresh));delete old.kit;assert.equal(D.load(old).kit,'legacy');fresh.kit='tabla';const saved=D.load(JSON.parse(JSON.stringify(fresh)));assert.equal(saved.kit,'tabla');assert.equal(saved.hits.kick[7],96);});

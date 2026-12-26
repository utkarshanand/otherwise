const {test}=require('node:test'),assert=require('node:assert/strict');
const X=require('./portable'),P=require('./project'),D=require('./drums'),R=require('./render');
let count=0;const id=()=>''+(++count),scales={minor:[0,2,3,5,7,8,10,12],major:[0,2,4,5,7,9,11,12],dorian:[0,2,3,5,7,9,10,12]};
function fixture(){
 const p=P.load(null,50,id,scales);p.name='Studio / café';p.bpm=96;p.barCount=2;
 p.layers[0].name='Warm keys';p.layers[0].volume=43;p.layers[0].envelope={attack:.16,decay:.6,sustain:.5,release:.8};
 p.layers[0].notes=[{id:id(),m:60,start:0,len:16,vel:84},{id:id(),m:60,start:16,len:8,vel:95},{id:id(),m:65,start:70,len:16,vel:80}];
 const other=P.addLayer(p.layers,'bass',id);other.name='Warm keys';other.muted=true;other.notes=[{id:id(),m:41,start:28,len:8,vel:102}];p.layers.push(other);
 p.drums=D.load({swing:50});p.drums.hits.kick[0]=96;p.drums.hits.hat[1]=64;p.drums.hits.snare[31]=120;p.drums.hits.open[100]=110;
 return X.snapshot(p);
}
// A separate SMF parser checks actual byte layout, lengths and event deltas.
function parse(bytes){
 const file=Buffer.from(bytes);assert.equal(file.toString('ascii',0,4),'MThd');assert.equal(file.readUInt32BE(4),6);
 const format=file.readUInt16BE(8),count=file.readUInt16BE(10),ppq=file.readUInt16BE(12);
 let pos=14;const tracks=[];
 const vlq=()=>{let value=0,b;do{b=file[pos++];value=(value<<7)|(b&127);}while(b&128);return value;};
 for(let i=0;i<count;i++){
  assert.equal(file.toString('ascii',pos,pos+4),'MTrk');const end=pos+8+file.readUInt32BE(pos+4);pos+=8;
  let tick=0;const events=[];
  while(pos<end){
   tick+=vlq();const status=file[pos++];
   if(status===255){const type=file[pos++],n=vlq(),data=[...file.subarray(pos,pos+n)];pos+=n;events.push({tick,type,data});}
   else{assert.ok((status&240)===128||(status&240)===144);const pitch=file[pos++],vel=file[pos++];events.push({tick,status,pitch,vel});}
  }
  assert.equal(pos,end);assert.equal(events.at(-1).type,47);tracks.push(events);
 }
 assert.equal(pos,file.length);return {format,ppq,tracks};
}
test('portable backup round trips all sound, mix, hidden notes and drums without modifying source',()=>{
 const p=fixture(),copy=X.restore(X.json(p),id,scales);
 assert.equal(copy.bpm,96);assert.equal(copy.barCount,2);assert.equal(copy.name,'Studio / café');
 assert.deepEqual(copy.layers[0].envelope,p.layers[0].envelope);assert.equal(copy.layers[0].volume,43);assert.equal(copy.layers[1].muted,true);
 assert.equal(copy.layers[0].notes[2].start,70);assert.equal(copy.drums.hits.open[100],110);
 copy.layers[0].params[0]=100;copy.drums.hits.kick[0]=0;assert.notEqual(copy.layers[0].params[0],p.layers[0].params[0]);assert.equal(p.drums.hits.kick[0],96);
});
test('reject malformed, old or invalid project files before load',()=>{
 const p=fixture();assert.throws(()=>X.restore('{',id,scales),/readable/);assert.throws(()=>X.restore('{}',id,scales),/Choose/);
 assert.throws(()=>X.restore(X.json({...p,barCount:99}),id,scales),/settings/);p.layers[0].notes[0].m=500;assert.throws(()=>X.restore(X.json(p),id,scales),/notes/);
});
test('SMF1 carries tempo, 4/4, named separate tracks, velocities, duration and boundary ordering',()=>{
 const f=parse(X.midi(fixture()));assert.equal(f.format,1);assert.equal(f.ppq,480);assert.equal(f.tracks.length,4);
 for(const track of f.tracks)assert.equal(track.at(-1).tick,3840);
 const tempo=f.tracks[0].find(e=>e.type===81);assert.equal(Buffer.from([0,...tempo.data]).readUInt32BE(),625000);
 assert.deepEqual(f.tracks[0].find(e=>e.type===88).data,[4,2,24,8]);
 const t=f.tracks[1];assert.equal(Buffer.from(t[0].data).toString(),'Warm keys');
 assert.deepEqual(t.filter(e=>e.status!=null),[{tick:0,status:144,pitch:60,vel:84},{tick:1920,status:128,pitch:60,vel:0},{tick:1920,status:144,pitch:60,vel:95},{tick:2880,status:128,pitch:60,vel:0}]);
 assert.deepEqual(f.tracks[2].filter(e=>e.status!=null),[{tick:3360,status:145,pitch:41,vel:102},{tick:3840,status:129,pitch:41,vel:0}]);
 const d=f.tracks[3].filter(e=>e.status===153);assert.deepEqual(d,[{tick:0,status:153,pitch:36,vel:96},{tick:180,status:153,pitch:42,vel:64},{tick:3780,status:153,pitch:38,vel:120}]);
});
test('individual MIDI files include conductor, original channel and only selected events',()=>{
 const p=fixture(),hat=parse(X.midi(p,'hat'));assert.equal(hat.tracks.length,2);assert.deepEqual(hat.tracks[1].filter(e=>e.status===153),[{tick:180,status:153,pitch:42,vel:64}]);
 const bass=parse(X.midi(p,1));assert.equal(bass.tracks[1].filter(e=>e.status===145).length,1);
 assert.throws(()=>X.midi(p,9),/not found/);
});
test('manifest names unique files, includes muted tracks, excludes only empty stems, with matching length and mix',()=>{
 const p=fixture(),plan=R.plan(p.barCount*16,p.bpm,1),m=X.manifest(p,plan);assert.equal(m.stemFrames,plan.frames);assert.equal(m.bpm,96);assert.equal(m.synth[1].muted,true);assert.notEqual(m.synth[0].stem,m.synth[1].stem);assert.ok(m.drums[0].stem);assert.equal(m.drums[3].stem,null);
 assert.match(X.instructions(m),/FL Studio/);assert.match(X.instructions(m),/not an FLP/);assert.match(X.instructions(m),/Project.felt/);
});
test('ZIP local/central headers, UTF-8, byte sizes and CRC-32 match known values',()=>{
 const bytes=Buffer.concat(X.zipParts([{name:'Café/notes.txt',data:'123456789'},{name:'Arrangement.mid',data:X.midi(fixture())}]).map(Buffer.from));
 assert.equal(bytes.readUInt32LE(0),0x04034b50);assert.equal(bytes.readUInt16LE(6),0x800);
 assert.equal(bytes.readUInt32LE(14),0xcbf43926);assert.equal(bytes.readUInt32LE(18),9);
 const length=bytes.readUInt16LE(26);assert.equal(bytes.subarray(30,30+length).toString(),'Café/notes.txt');
 assert.equal(bytes.subarray(30+length,30+length+9).toString(),'123456789');
 const tail=bytes.length-22;assert.equal(bytes.readUInt32LE(tail),0x06054b50);assert.equal(bytes.readUInt16LE(tail+10),2);
 assert.equal(bytes.readUInt32LE(bytes.readUInt32LE(tail+16)),0x02014b50);
 assert.throws(()=>X.zipParts([{name:'../bad',data:'x'}]),/Invalid ZIP/);
 assert.throws(()=>X.zipParts([{name:'a',data:'x'},{name:'a',data:'y'}]),/Invalid ZIP/);
 assert.equal(X.basename('CON.mid'),'Felt-CON');assert.equal(X.basename('a/b:c'), 'a-b-c');
});

test('atmosphere is preserved as an audio stem, never exported as a fake pitched MIDI note',()=>{
  const p=fixture(),l=P.addLayer(p.layers,'atmosphere',id);
  l.notes=P.atmosphereBar([],0,id);p.layers.push(l);
  const manifest=X.manifest(p,R.plan(32,p.bpm,1));
  assert.equal(manifest.synth[2].type,'atmosphere');assert.equal(manifest.synth[2].midi,null);assert.ok(manifest.synth[2].stem);
  assert.equal(Buffer.from(X.midi(p)).readUInt16BE(10),4);
  assert.equal(X.restore(X.json(p),id,scales).layers[2].instrument,'atmosphere');
});

test('new project is a clean independent workspace with defaults and no hidden material',()=>{
  const old=fixture(),ambient=P.addLayer(old.layers,'atmosphere',id);ambient.notes=P.atmosphereBar([],7,id);old.layers.push(ambient);
  const blank=X.newProject(id,scales);
  assert.equal(blank.name,'');assert.equal(blank.bpm,84);assert.equal(blank.root,5);assert.equal(blank.mode,'minor');assert.equal(blank.barCount,8);assert.equal(blank.finish,'balanced');
  assert.equal(blank.layers.length,1);assert.equal(blank.layers[0].instrument,'soft');assert.equal(blank.layers[0].preset,'haze');assert.equal(blank.layers[0].volume,100);assert.equal(blank.layers[0].envelope,null);assert.equal(blank.layers[0].muted,false);assert.equal(blank.layers[0].solo,false);assert.deepEqual(blank.layers[0].notes,[]);
  assert.equal(blank.activeLayerId,blank.layers[0].id);assert.equal(D.lastTick(blank.drums,128),0);assert.equal(blank.drums.swing,0);assert.equal(blank.drums.volume,70);
  assert.equal(old.layers.length,3);assert.ok(old.drums.hits.open[100]);assert.equal(old.layers[2].notes[0].start,112);
  const reopened=X.restore(X.json(X.snapshot(blank)),id,scales);assert.deepEqual(reopened.layers[0].notes,[]);assert.equal(reopened.layers.length,1);assert.equal(D.lastTick(reopened.drums,128),0);
});

test('16-bar project persists late notes, drum hits and atmosphere and exports the last bar',()=>{
  const p=X.newProject(id,scales);p.barCount=16;p.bpm=76;
  p.layers[0].notes=[{id:id(),m:69,start:240,len:16,vel:70}];
  const l=P.addLayer(p.layers,'atmosphere',id);l.notes=P.atmosphereBar([],15,id);p.layers.push(l);p.drums.hits.kick[255]=110;
  const restored=X.restore(X.json(X.snapshot(p)),id,scales);
  assert.equal(restored.barCount,16);assert.equal(restored.layers[0].notes[0].start,240);assert.equal(restored.layers[1].notes[0].start,240);assert.equal(restored.drums.hits.kick[255],110);
  assert.equal(P.loopEnd(restored.layers,256),256);
  const plan=R.plan(256,76,1),m=X.manifest(restored,plan);
  assert.equal(m.bars,16);assert.ok(m.synth[1].stem);assert.ok(m.drums[0].stem);
  assert.ok(X.midi(restored).length>0);
  assert.throws(()=>R.plan(256,76,4),/180 seconds/);
});

/* Felt studio: editor, transport, interaction state and local project persistence.
   Musical operations live in model.js; synthesis lives in synth.js. */
'use strict';
const M=FeltModel,P=FeltProject,A=FeltArrangement,D=FeltDrums,R=FeltRender,E=FeltEnvelope,X=FeltPortable,F=FeltFinish, $=selector=>document.querySelector(selector), {BAR,MIN,MAX,clamp}=M;
const names=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const scales={minor:[0,2,3,5,7,8,10,12],major:[0,2,4,5,7,9,11,12],dorian:[0,2,3,5,7,9,10,12]};
const {presets,ghostPresets,STORAGE}=P;
const soundControls=FeltSoundControls,controlIndices=[0,1,2,4,5];
let ROW=25;const KEY=64;
let viewMode='overview';
let arrMode=true,arrRange=null,arrClip=null,arrGesture=null,arrPreview=null,arrHistory=[],arrFuture=[];
let voicingOpen=false,voicing=null;
let uid=0;const id=()=>Date.now().toString(36)+'-'+(++uid);
let params,notes,barCount,bpm,root,mode,preset,instrument,layers=[],activeLayerId,drums,trackName,finishMode;
const activeLayer=()=>layers.find(l=>l.id===activeLayerId);
function syncLayer(){Object.assign(activeLayer(),{params,notes,preset,instrument});}
let showOtherNotes=true;
let page=0,selected=null,editTick=0,defaultVelocity=96,drawLength=4,stampLength=16,tool='select',highlight=true;
let history=[],future=[],clipboard=null,pasteArmed=false,drag=null,preview=null,stepPx=0,zoomManual=false,muted=false,wander=false,wanderTimer;
let playing=false,step=0,nextTime=0,visuals=[],timer,run=0,lastVisual=null;
const held=new Map(),grid=$('#grid'),wrap=$('.gridwrap'),status=$('#feedback'),saveStatus=$('#saveStatus');
const limit=()=>barCount*BAR, loopEnd=()=>{syncLayer();return Math.max(P.loopEnd(layers,limit()),Math.min(limit(),Math.ceil(D.lastTick(drums,limit())/BAR)*BAR));}, noteName=m=>names[m%12]+(Math.floor(m/12)-1);
const length=()=>tool==='stamp'?stampLength:drawLength;
const chosen=()=>notes.find(n=>n.id===selected);
const setStatus=message=>{status.textContent=message;};
let storageReadFailed=false,loadedProject=false;
function load(){
  let project;
  try{
    const keys=[[STORAGE,70],['felt-studio-050',50],['felt-studio-030',30],['felt-studio-020',20]];
    for(const [key,format] of keys){
      const raw=localStorage.getItem(key);if(raw===null)continue;
      const data=JSON.parse(raw);if(!data||typeof data!=='object')throw new Error('Invalid project');
      project=P.load(data,format,id,scales);drums=D.load(data.drums);loadedProject=true;break;
    }
  }catch(error){storageReadFailed=true;setStatus('Could not read local project. Existing storage has not been deleted.');saveStatus.parentElement.dataset.state='error';}
  project??=P.load(null,50,id,scales);drums??=D.load();
  ({bpm,root,mode,barCount,layers,activeLayerId,name:trackName,finish:finishMode}=project);
  ({params,notes,preset,instrument}=activeLayer());
}
function updateProjectBar(){
  const end=loopEnd(), occupied=layers.some(l=>l.notes.some(n=>n.start<limit()))||D.lastTick(drums,limit());
  const seconds=ticks=>(ticks/BAR*240/bpm).toFixed(1)+' s';
  $('#duration').textContent=occupied?'Loop '+seconds(end):'Empty';
  $('#timingLabel').textContent=bpm+' BPM · '+barCount+(barCount===1?' bar':' bars');
  $('#lengthHint').textContent='Timeline '+seconds(limit())+'. Playback ends after the last bar containing sound.';
  if(document.activeElement!==$('#projectName'))$('#projectName').value=trackName||'';
  $('#atmosphereRegion').style.setProperty('--active-layer',activeLayer().color);
  $('#bedName').textContent=activeLayer().name+' · '+(P.labels[preset]||'Custom');
}
function save(){
  updateProjectBar();
  syncLayer();refreshLayerCards();syncDrumSummary();if(finishSource||finishBusy)stopFinished(true);else $('#finishStats').textContent='';refreshMixControls();
  if(storageReadFailed){saveStatus.textContent='Storage unreadable';return;}
  try{localStorage.setItem(STORAGE,JSON.stringify({schema:7,name:trackName,finish:finishMode,bpm,root,mode,barCount,layers,activeLayerId,drums}));saveStatus.textContent='Saved locally';saveStatus.parentElement.dataset.state='saved';}
  catch(error){saveStatus.textContent='Not saved';saveStatus.parentElement.dataset.state='error';setStatus('Local storage is unavailable. Keep this tab open to preserve your work.');}
}
load();
const engines=new Map(),histories=new Map();
let audioContext=null,output=null,monitor=null,previewSynth=null,previewRun=0,previewUntil=0;
let finishSource=null,finishRun=0,finishBusy=false,finishKind=null,drumAnalyser=null;
let drumBus=null,drumSamples=null,drumLoading=null,drumKitLoaded=null;const kitCache=new Map();const drumSources=new Set(),drumFiles={};
const layerAudible=(l,monitor=muted)=>P.audible(l,[...layers,drums],monitor);
const drumAudible=(monitor=muted)=>P.audible(drums,[...layers,drums],monitor);
function engineFor(layer){
  if(!engines.has(layer.id))engines.set(layer.id,new FeltSynth(layer.params,bpm,layer.instrument,layer.envelope,layer.sample));
  return engines.get(layer.id);
}
let synth=engineFor(activeLayer());
function refreshAudio(){
  if(drumBus)drumBus.gain.setTargetAtTime(drumAudible()?drums.volume/100:0,audioContext.currentTime,.025);
  for(const l of layers){const e=engineFor(l);e.setVolume(l.volume);e.setMuted(!layerAudible(l));}
}
async function resumeEngine(engine){
  if(!audioContext){
    const Ctor=window.AudioContext||window.webkitAudioContext;if(!Ctor)throw new Error('Web Audio unavailable');
    audioContext=new Ctor();
    output=audioContext.createDynamicsCompressor();output.threshold.value=-3;output.knee.value=3;output.ratio.value=12;monitor=audioContext.createGain();monitor.gain.value=Number($('#monitorVolume').value)/100;output.connect(monitor).connect(audioContext.destination);$('#monitorVolume').oninput=()=>monitor.gain.setTargetAtTime(Number($('#monitorVolume').value)/100,audioContext.currentTime,.025);
    drumBus=audioContext.createGain();drumBus.gain.value=drumAudible()?drums.volume/100:0;drumAnalyser=audioContext.createAnalyser();drumAnalyser.fftSize=1024;drumBus.connect(drumAnalyser).connect(output);
  }
  return engine.resume(audioContext,output);
}
refreshAudio();
function updateHistory(){ $('#bedUndo').disabled=!history.length;$('#bedRedo').disabled=!future.length; $('#undo').disabled=!history.length;$('#redo').disabled=!future.length;$('#undoChord').disabled=!history.length||!!voicingDirty(); }
function commit(before,message) {
  history.push(before);if(history.length>50)history.shift();future=[];updateHistory();
  if(message)setStatus(message);save();
}
function snapshotSound(){
  return {sound:{instrument,preset,params:params.slice(),envelope:activeLayer().envelope}};
}
function restoreSound(from,to){
  to.push(snapshotSound());
  applySound(from.pop().sound);
  updateHistory();save();setStatus(P.soundName(activeLayer()));
}
function applySound(sound){
  stop();stopWander();
  Object.assign(activeLayer(),sound);
  ({instrument,preset,params}=activeLayer());
  synth.dispose();engines.delete(activeLayerId);
  synth=engineFor(activeLayer());refreshAudio();refreshLayerControls();
}
function replaceNotes(next,message) {
  const before=M.snapshot(notes);notes=next;if(!chosen())selected=null;
  clearPreview(false);paintNotes();commit(before,message);
}
function undo() {
  if(drag)cancelDrag();if(!history.length)return;groupClear();
  if(history.at(-1).sound)return restoreSound(history,future);
  future.push(M.snapshot(notes));notes=history.pop();selected=null;clearPreview(false);paintNotes();updateHistory();setStatus('Last edit undone');save();
}
function redo() {
  if(drag)cancelDrag();if(!future.length)return;groupClear();
  if(future.at(-1).sound)return restoreSound(future,history);
  history.push(M.snapshot(notes));notes=future.pop();selected=null;clearPreview(false);paintNotes();updateHistory();setStatus('Edit restored');save();
}

/* Transport and synth controls */
function schedule() {
  if(!playing)return;
  const ac=audioContext;
  if(nextTime<ac.currentTime-.2)nextTime=ac.currentTime+.03;
  while(nextTime<ac.currentTime+.12){
    const dt=60/bpm/4;
    const end=loopEnd();step%=end;
    for(const l of layers){
      const engine=engineFor(l);if(!engine.context||!layerAudible(l))continue;
      for(const n of M.eventsAt(l.notes,step,end))engine.voice(n.m,nextTime,dt*(n.len-.12),n.vel);
    }
    if(drumSamples&&drumKitLoaded===drums.kit&&drumAudible())for(const hit of D.hitsAt(drums,step))playDrum(ac,drumBus,drumSamples,hit.voice,nextTime+D.swingOffset(drums,step,dt),hit.velocity,drumSources,drums.levels[hit.voice]/100);
    visuals.push({time:nextTime,tick:step});nextTime+=dt;step=(step+1)%end;
  }
}
function stopPreview(){$('#atmospherePreview').textContent='▶︎ Preview';stopFinished();previewRun++;previewUntil=0;if(previewSynth){previewSynth.dispose();previewSynth=null;}}
function stop() {
  stopPreview();playing=false;run++;clearInterval(timer);visuals=[];lastVisual=null;for(const engine of engines.values())engine.stopAll();held.clear();
  for(const source of drumSources)try{source.stop();}catch(e){}drumSources.clear();clearDrumPlayhead();
  document.querySelectorAll('.key.active').forEach(k=>k.classList.remove('active'));
  $('#play').textContent='▶︎ Play';$('#mixPlay').textContent='▶︎ Play loop';$('#play').setAttribute('aria-pressed','false');const cursor=$('.rollcursor');if(cursor)cursor.hidden=true;$('#arrangement').classList.remove('playing');
}
$('#play').onclick=async()=>{
  if(playing){stop();return;}
  syncLayer();
  if(!layers.some(l=>l.notes.some(n=>n.start<limit()))&&!D.lastTick(drums,limit())){
    if(!$('#mixPanel').hidden)showMix(false);
    if(!$('#drumPanel').hidden){setStatus('Click a square to add a drum hit, then press Play.');return;}
    if(viewMode==='overview')focusLayer(activeLayerId,0);
    setStatus(instrument==='atmosphere'?'Choose a bar for this sound, then press Play.':'Click the grid to add a note, then press Play.');return;
  }
  stopPreview();const token=++run;
  try{syncLayer();refreshAudio();await Promise.all(layers.map(l=>resumeEngine(engineFor(l))));if(D.lastTick(drums,limit()))await ensureDrumSamples();if(token!==run)return;const ac=audioContext;playing=true;step=0;nextTime=ac.currentTime+.065;$('#play').textContent='■ Stop';$('#mixPlay').textContent='■ Stop loop';$('#play').setAttribute('aria-pressed','true');schedule();timer=setInterval(schedule,25);}
  catch(error){setStatus('Could not start playback. Check audio and drum sample availability.');}
};
function renderAtmosphereBars(){
  const el=$('#atmosphereBars');if(instrument!=='atmosphere')return;
  const signature=JSON.stringify([activeLayerId,barCount,...Array.from({length:barCount},(_,i)=>M.inRange(notes,i*BAR,(i+1)*BAR).length>0)]);
  if(el.dataset.signature===signature)return;el.dataset.signature=signature;
  el.replaceChildren(...Array.from({length:barCount},(_,i)=>{
    const b=document.createElement('button');b.type='button';b.textContent=i+1;
    const filled=M.inRange(notes,i*BAR,(i+1)*BAR).length>0;
    b.setAttribute('aria-pressed',filled);b.setAttribute('aria-label','Bar '+(i+1)+(filled?' · atmosphere on':' · atmosphere off'));
    b.onclick=()=>{if(playing)stop();replaceNotes(P.atmosphereBar(notes,i,id),'Atmosphere updated');};
    return b;
  }));
}
$('#atmosphereFill').onclick=()=>{if(instrument!=='atmosphere')return;if(playing)stop();let next=M.removeRange(notes,0,limit(),id);next.push({id:id(),m:60,start:0,len:limit(),vel:100});replaceNotes(next,'Atmosphere fills visible bars');};
$('#atmosphereClear').onclick=()=>{if(instrument!=='atmosphere')return;if(playing)stop();replaceNotes(M.removeRange(notes,0,limit(),id),'Atmosphere cleared from visible bars');};
$('#atmospherePreview').onclick=async()=>{
  if(instrument!=='atmosphere'||muted)return;
  if(playing){stop();}else if(previewSynth){stopPreview();return;}
  const token=++previewRun,layer=activeLayerId;
  const e=previewSynth=new FeltSynth(params,bpm,instrument);e.setVolume(activeLayer().volume);
  try{const ac=await resumeEngine(e);if(token!==previewRun||layer!==activeLayerId)return;previewUntil=ac.currentTime+5;e.voice(60,ac.currentTime+.02,4.8,100);$('#atmospherePreview').textContent='■ Stop';
    setTimeout(()=>{if(token===previewRun)stopPreview();},5100);
  }catch(error){stopPreview();setStatus('Audio unavailable');}
};
function audition(m,vel=96) {
  stopFinished();if(!playing){const engine=synth;resumeEngine(engine).then(ac=>{if(engine===synth)engine.voice(m,ac.currentTime,.25,vel);}).catch(()=>setStatus('Audio unavailable'));}
}
function auditionChord(events) {
  stopFinished();const engine=synth;resumeEngine(engine).then(ac=>{if(engine!==synth)return;const t=ac.currentTime+.01;for(const n of events)engine.voice(n.m,t,.65,n.vel);}).catch(()=>setStatus('Audio unavailable'));
}
function setParam(i,value) {
  params[i]=clamp(Math.round(value),0,100);if($('#p'+i)){$('#p'+i).value=params[i];$('#v'+i).textContent=params[i];}synth.settings(params,bpm);if(instrument==='atmosphere'&&previewSynth)previewSynth.settings(params,bpm);
}
const soundHelp=$('#soundHelp');
const defaultSoundHelp=()=>instrument==='harmonium'?'Hold a key while shaping the reeds. Hover a slider for more detail.':instrument==='atmosphere'?'Preview the atmosphere while shaping it. Hover a slider for more detail.':instrument==='sample'?'Echo changes in real time. Note fades apply to the next note.': 'Play a new note after adjusting the sound. Hover a slider for more detail.';
function describeSlider(row,input,copy){
  row.querySelector('label').textContent=copy.label;
  row.querySelector('.range-low').textContent=copy.low;
  row.querySelector('.range-high').textContent=copy.high;
  row.querySelector('.range-description').textContent=copy.low+' to '+copy.high+'. '+copy.help;
  input.setAttribute('aria-describedby',input.id+'-description');
  row.dataset.help=copy.help;
}
function createSlider(id,label,outputId,max){
  const row=document.createElement('div');row.className='shape-control';
  const labelEl=document.createElement('label');labelEl.htmlFor=id;labelEl.textContent=label;
  const input=document.createElement('input');input.type='range';input.id=id;input.min=0;input.max=max;
  const value=document.createElement('output');value.id=outputId;value.htmlFor=id;
  const endpoints=document.createElement('div');endpoints.className='range-endpoints';endpoints.setAttribute('aria-hidden','true');endpoints.innerHTML='<span class="range-low"></span><span class="range-high"></span>';
  const desc=document.createElement('span');desc.hidden=true;desc.className='range-description';desc.id=id+'-description';
  row.append(labelEl,value,input,endpoints,desc);
  const show=()=>{soundHelp.textContent=row.dataset.help||defaultSoundHelp();};
  const reset=()=>{if(!row.contains(document.activeElement)&&!row.matches(':hover'))soundHelp.textContent=defaultSoundHelp();};
  row.addEventListener('pointerenter',show);row.addEventListener('pointerleave',reset);
  row.addEventListener('focusin',show);row.addEventListener('focusout',reset);
  input.addEventListener('input',show);
  return {row,input,value};
}
for(const i of controlIndices){
  const {row,input}=createSlider('p'+i,'Sound','v'+i,100);row.classList.add('control');
  $('#controls').append(row);setParam(i,params[i]);
  input.oninput=e=>{setParam(i,+e.target.value);if(!['sample','atmosphere'].includes(instrument)){preset='custom';$('#preset').value=preset;$('#soundTitleCurrent').textContent='Custom';}save();};
}
function envelopeLabel(key,value){return key==='sustain'?Math.round(value*100)+'%':value<1?Math.round(value*1000)+' ms':value.toFixed(2)+' s';}
function drawEnvelope(e){
  const c=$('#envelopeShape'),g=c.getContext('2d'),w=c.width,h=c.height;
  g.clearRect(0,0,w,h);
  const time=e.attack+e.decay+.4+e.release,scale=(w-22)/time,x=11,y=h-8,high=h-16;
  g.strokeStyle='#413a30';g.lineWidth=1;g.beginPath();g.moveTo(x,y);g.lineTo(w-9,y);g.stroke();
  g.beginPath();g.moveTo(x,y);
  // Plot the actual amplitude model; the illustrative held segment lasts 0.4s.
  for(let i=0;i<=160;i++){const t=i/160*time,hold=e.attack+e.decay+.4,amp=t<hold?E.amplitude(e,1,t):E.amplitude(e,1,hold)*Math.exp(-4*(t-hold)/e.release);g.lineTo(x+scale*t,y-high*amp);}
  g.lineTo(w-11,y);g.strokeStyle=activeLayer().color;g.lineWidth=1.8;g.stroke();
}
function refreshEnvelope(){
  const l=activeLayer(),env=E.resolve(instrument,params,l.envelope);
  E.keys.forEach(k=>{$('#env-'+k).value=E.toSlider(k,env[k]);$('#env-'+k+'-value').textContent=envelopeLabel(k,env[k]);$('#env-'+k).setAttribute('aria-valuetext',envelopeLabel(k,env[k]));});
  $('#resetEnvelope').disabled=!l.envelope;drawEnvelope(env);
}
E.keys.forEach(k=>{
  const copy=soundControls.envelope[k],{row,input}=createSlider('env-'+k,copy.label,'env-'+k+'-value',1000);
  row.classList.add('envelope-control');describeSlider(row,input,copy);
  input.oninput=()=>{const l=activeLayer();l.envelope={...E.resolve(instrument,params,l.envelope),[k]:E.fromSlider(k,+input.value)};synth.setEnvelope(l.envelope);refreshEnvelope();save();};
  $('#envelopeControls').append(row);
});
$('#resetEnvelope').onclick=()=>{activeLayer().envelope=null;synth.setEnvelope(null);refreshEnvelope();save();};
function refreshInstrument(){
  const sampling=instrument==='sample',atmosphere=instrument==='atmosphere',bank=P.bank(instrument);
  $('#samplePanel').hidden=!sampling;
  $('#instrumentChoice').parentElement.hidden=sampling;
  $('.instrument-actions').hidden=sampling;
  $('#controls').hidden=false;
  if(sampling){
    const s=activeLayer().sample;
    $('#sampleSummary').textContent=((s.end-s.start)/FeltSample.rate).toFixed(2)+' s'+(s.reverse?' · Reversed':'')+(s.loop?' · Loop':'');
    paintSampleStrip(s);
  }
  $('#preset').replaceChildren(...Object.keys(bank).map(k=>new Option(P.labels[k],k)),...(atmosphere?[]:[new Option('Custom','custom')]));
  $('#preset').value=preset;
  $('#soundTitleCurrent').textContent=P.labels[preset]||'Custom';
  const collectionName={harmonium:'Angan',ghost:'Ghost Keys','piano-original':'Stillroom'}[instrument];
  $('#collectionCurrent').hidden=!collectionName;
  if(collectionName)$('#collectionCurrent').textContent=collectionName+' · explore collection ↗';
  $('#legacyPiano').hidden=instrument!=='piano';
  $('#instrumentChoice').value=instrument;
  $('#instrumentChoice').disabled=atmosphere;
  $('.instrument-heading h2').textContent=sampling?'Sampler':P.labels[preset]||'Custom';$('#instrumentFamily').textContent=P.instrumentName(instrument);
  $('#atmospherePreview').hidden=!atmosphere;if(!atmosphere)$('#atmosphereRegion').hidden=true;$('#wander').hidden=atmosphere||sampling;
  $('.envelope').hidden=atmosphere;$('.instrument-extra').hidden=atmosphere;
  $('#pianoView').disabled=atmosphere;$('#example').disabled=atmosphere;
  renderAtmosphereBars();
  $('#changeSound').hidden=sampling;
  soundHelp.textContent=defaultSoundHelp();
  const descriptions=soundControls.forInstrument(instrument);
  for(const i of controlIndices){
    const input=$('#p'+i),row=input.closest('.control'),copy=descriptions[i];
    row.hidden=!copy;
    if(copy)describeSlider(row,input,copy);
  }
  refreshEnvelope();
}
refreshInstrument();
$('#instrumentChoice').onchange=e=>{
  for(const key of [...held.keys()])unpress(key);synth.stopAll();stopWander();
  instrument=e.target.value;synth.instrument=instrument;
  const bank=P.bank(instrument);preset=Object.keys(bank)[0];
  activeLayer().envelope=null;synth.setEnvelope(null);bank[preset].forEach((v,i)=>setParam(i,v));refreshInstrument();save();
};
$('#preset').onchange=e=>{if(instrument==='atmosphere'){if(playing)stop();else stopPreview();}preset=e.target.value;const bank=P.bank(instrument);if(bank[preset]){activeLayer().envelope=null;synth.setEnvelope(null);bank[preset].forEach((v,i)=>setParam(i,v));refreshEnvelope();}save();};
$('#wander').onclick=()=>{
  wander=!wander;$('#wander').classList.toggle('active',wander);$('#wander').setAttribute('aria-pressed',wander);$('#wander').textContent=wander?'Keep this sound':'Let it evolve';clearInterval(wanderTimer);
  if(wander){preset='custom';$('#preset').value=preset;wanderTimer=setInterval(()=>{[1,2,4,5].forEach(i=>setParam(i,params[i]+(Math.random()-.5)*12));save();},650);}else save();
};
$('#mute').onclick=()=>{muted=!muted;if(muted){stopPreview();previewSynth?.setMuted(true);}$('#mute').textContent=muted?'Sound off':'Sound on';$('#mute').setAttribute('aria-pressed',muted);refreshAudio();refreshLayerCards();paintLayerGhosts();refreshMixControls();};
function keyMidi(i){return 48+root+scales[mode][i];}
function keys() {
  const el=$('#keys');el.replaceChildren();
  for(let i=0;i<8;i++){
    const b=document.createElement('button');b.className='key';b.textContent=noteName(keyMidi(i));b.dataset.key=i;
    const key='p'+i;b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);press(i,key);};
    b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>unpress(key);
    b.onkeydown=e=>{if((e.key==='Enter'||e.key===' ')&&!e.repeat){e.preventDefault();press(i,key);}};
    b.onkeyup=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();unpress(key);}};el.append(b);
  }
}
async function press(i,key){
  if(held.has(key))return;const entry={i,v:null,engine:synth};held.set(key,entry);
  document.querySelector('[data-key="'+i+'"]')?.classList.add('active');
  try{const ac=await resumeEngine(entry.engine);if(held.get(key)!==entry)return;entry.v=entry.engine.voice(keyMidi(i),ac.currentTime,null);}catch(error){unpress(key);}
}
function unpress(key){
  const e=held.get(key);if(!e)return;held.delete(key);if(e.v)e.engine.release(e.v);
  if(![...held.values()].some(v=>v.i===e.i))document.querySelector('[data-key="'+e.i+'"]')?.classList.remove('active');
}
const letters='asdfghjk';
addEventListener('keydown',e=>{if($('#sampleDialog').open||!$('#drumPanel').hidden||instrument==='atmosphere'||$('#sketchDialog').open||$('#exportDialog').open||$('#projectDialog').open||e.target.closest?.('#voicingPanel, #mixPanel')||e.repeat||e.ctrlKey||e.metaKey||e.altKey||/INPUT|SELECT|BUTTON|TEXTAREA/.test(e.target.tagName))return;const i=letters.indexOf(e.key.toLowerCase());if(i>=0){e.preventDefault();press(i,'k'+i);}});
addEventListener('keyup',e=>{const i=letters.indexOf(e.key.toLowerCase());if(i>=0)unpress('k'+i);});
addEventListener('blur',()=>{for(const key of held.keys())unpress(key);});

/* Layers: one editor, independent sound engines and note histories. */
function stopWander(){
  clearInterval(wanderTimer);wander=false;$('#wander').classList.remove('active');$('#wander').setAttribute('aria-pressed','false');$('#wander').textContent='Let it evolve';
}
function renderLayers(){
  const list=$('#layerList'),scroll=list.scrollLeft;list.replaceChildren();
  for(const l of layers){
    const card=document.createElement('div');card.className='layer-card';card.dataset.layer=l.id;card.style.setProperty('--layer-color',l.color);
    const select=document.createElement('button');select.type='button';select.className='layer-select';
    const name=document.createElement('strong'),sound=document.createElement('small');select.append(name,sound);select.onclick=()=>switchLayer(l.id);
    const controls=document.createElement('div');controls.className='layer-card-controls';
    for(const key of ['muted','solo']){
      const b=document.createElement('button');b.type='button';b.dataset.action=key;b.textContent=key==='muted'?'Mute':'Solo';
      b.onclick=()=>{l[key]=!l[key];refreshAudio();paintLayerGhosts();save();};controls.append(b);
    }
    const count=document.createElement('span');count.className='layer-note-count';controls.append(count);card.append(select,controls);list.append(card);
  }
  list.scrollLeft=scroll;refreshLayerCards();
}
function refreshLayerCards(){
  const l=activeLayer();if(!l)return;
  for(const card of $('#layerList').children){
    const item=layers.find(o=>o.id===card.dataset.layer);if(!item)continue;
    const current=item===l,select=card.querySelector('.layer-select');
    card.classList.toggle('current',current);card.classList.toggle('is-silent',!layerAudible(item));
    select.setAttribute('aria-pressed',current);select.querySelector('strong').textContent=item.name;select.querySelector('small').textContent=P.soundName(item);
    select.title='Edit '+item.name+' — '+P.soundName(item);
    for(const b of card.querySelectorAll('[data-action]')){const key=b.dataset.action;b.setAttribute('aria-pressed',item[key]);b.setAttribute('aria-label',(key==='muted'?'Mute ':'Solo ')+item.name);}
    card.querySelector('.layer-note-count').textContent=item.notes.length?(item.instrument==='atmosphere'?item.notes.length+' clip'+(item.notes.length===1?'':'s'):item.notes.length):'';
  }
  $('#editingLayer').textContent=l.name+' · sound';$('#editorLayerName').textContent=l.name;
  grid.style.setProperty('--active-layer',l.color);$('#instrument').style.setProperty('--active-layer',l.color);
  $('#layerCount').textContent=layers.length+' / '+P.MAX_LAYERS;
  $('#addLayerMenu').classList.toggle('at-limit',layers.length>=P.MAX_LAYERS);
  $('#removeLayer').disabled=layers.length<=1;
  renderArrangement();
}
function refreshLayerControls(){
  const l=activeLayer();$('#layerName').value=l.name;$('#layerVolume').value=l.volume;$('#layerVolumeValue').textContent=l.volume+'%';
  refreshInstrument();params.forEach((v,i)=>{if($('#p'+i)){$('#p'+i).value=v;$('#v'+i).textContent=v;}});
  refreshLayerCards();
}
function finishLayerEdit(){
  stopPreview();if(drag)finishDrag();
  if(groupGesture){const g=groupGesture;groupGesture=null;g.box?.remove();if(g.changed)commit(g.before,'Notes edited');}
  if(velocityBefore){commit(velocityBefore,'Note strength changed');velocityBefore=null;}
  for(const key of [...held.keys()])unpress(key);
  stopWander();syncLayer();histories.set(activeLayerId,{history,future});
  groupClear();selected=null;clearPreview(false);pasteArmed=false;$('#paste').classList.remove('active');$('#paste').setAttribute('aria-pressed','false');
}
function switchLayer(next){
  if(next===activeLayerId||!layers.some(l=>l.id===next))return;
  finishLayerEdit();activeLayerId=next;
  const l=activeLayer();({params,notes,instrument,preset}=l);synth=engineFor(l);
  ({history,future}=histories.get(next)||{history:[],future:[]});
  if(instrument==='atmosphere'&&viewMode!=='overview')setWorkspaceView('overview');refreshLayerControls();updateHistory();paintNotes();save();setStatus('Editing '+l.name+' · '+P.soundName(l));
  const card=[...$('#layerList').children].find(c=>c.dataset.layer===next);card?.scrollIntoView({block:'nearest',inline:'nearest'});
}
function addLayer(role,sampled=null){
  closePanels();
  syncLayer();const l=P.addLayer(layers,role,id);
  if(!l){setStatus('This project supports up to '+P.MAX_LAYERS+' layers');return;}
  if(role==='atmosphere'){if(playing)stop();l.notes=[{id:id(),m:60,start:0,len:loopEnd(),vel:100}];}
  if(sampled)Object.assign(l,sampled);
  layers.push(l);refreshAudio();renderLayers();switchLayer(l.id);
  if(playing)resumeEngine(synth).catch(()=>setStatus('Audio unavailable for new layer'));
  if(viewMode!=='piano')focusLayer(l.id,0);
  showInstrument(true);setStatus(role==='atmosphere'?'Atmosphere added · choose a sound and toggle bars':l.name+' added · choose a sound and draw notes or add a chord');
}
function removeLayer(){
  if(layers.length<=1)return;
  const l=activeLayer();if(!confirm('Remove "'+l.name+'" and all its notes? This cannot be undone.'))return;
  const next=layers[Math.max(0,layers.indexOf(l)-1)]===l?layers[1]:layers[Math.max(0,layers.indexOf(l)-1)];
  switchLayer(next.id);layers=layers.filter(item=>item!==l);
  engines.get(l.id)?.dispose();engines.delete(l.id);histories.delete(l.id);
  refreshAudio();renderLayers();paintNotes();save();if(viewMode==='focused')focusLayer(next.id,page*BAR);setStatus(l.name+' removed');
}
$('#addLayerMenu').addEventListener('toggle',()=>{if($('#addLayerMenu').open){$('#layerOptions').open=false;if(layers.length>=P.MAX_LAYERS){$('#addLayerMenu').open=false;setStatus('Layer limit reached');}}});
$('#layerOptions').addEventListener('toggle',()=>{if($('#layerOptions').open){$('#addLayerMenu').open=false;$('#layerName').value=activeLayer().name;}});
document.addEventListener('pointerdown',e=>{for(const menu of [$('#addLayerMenu'),$('#layerOptions')])if(menu.open&&!menu.contains(e.target))menu.open=false;});
document.querySelectorAll('[data-add-layer]').forEach(b=>b.onclick=()=>{$('#addLayerMenu').open=false;addLayer(b.dataset.addLayer);});
$('#layerName').onchange=e=>{activeLayer().name=e.target.value.trim().slice(0,40)||activeLayer().name;e.target.value=activeLayer().name;save();};
$('#layerName').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.target.blur();$('#layerOptions').open=false;}};
$('#layerVolume').oninput=e=>{const l=activeLayer();l.volume=+e.target.value;$('#layerVolumeValue').textContent=l.volume+'%';engineFor(l).setVolume(l.volume);if(l.instrument==='atmosphere'&&previewSynth)previewSynth.setVolume(l.volume);save();};
$('#otherNotes').onchange=e=>{showOtherNotes=e.target.checked;paintLayerGhosts();};
$('#removeLayer').onclick=()=>{$('#layerOptions').open=false;removeLayer();};

/* Timeline rendering and zoom */
function available(){return Math.max(1,wrap.clientWidth-KEY);}
function fitStep(){return available()/limit();}
function defaultStep(){return available()/Math.min(limit(),4*BAR);}
function setGridSize(){
  grid.style.width=(KEY+limit()*stepPx)+'px';
  grid.style.setProperty('--step-px',stepPx+'px');grid.style.setProperty('--beat-px',stepPx*4+'px');grid.style.setProperty('--bar-px',stepPx*BAR+'px');
  grid.classList.toggle('compact',stepPx<8);
  const bars=available()/stepPx/BAR;
  $('#zoomValue').textContent=(Math.min(barCount,bars)).toFixed(1).replace(/\.0$/,'')+' bars';
  $('#zoomOut').disabled=stepPx<=fitStep()+.01;$('#zoomIn').disabled=stepPx>=96;
}
function zoomTo(raw,localX=available()/2,anchor) {
  clearPreview(false);
  const next=clamp(raw,fitStep(),Math.max(96,fitStep()));
  const scroll=anchor===undefined?M.scrollForAnchor(wrap.scrollLeft,localX,stepPx,next):Math.max(0,anchor*next-localX);
  $('#follow').checked=false;
  stepPx=next;zoomManual=true;setGridSize();wrap.scrollLeft=scroll;
}
function zoomBy(factor,localX=available()/2){zoomTo(stepPx*factor,localX);}
function timelineX(clientX){const rect=wrap.getBoundingClientRect();return Number.isFinite(clientX)?clamp(clientX-rect.left-KEY,0,available()):available()/2;}
$('#zoomIn').onclick=()=>zoomBy(1.35);$('#zoomOut').onclick=()=>zoomBy(1/1.35);$('#zoomFit').onclick=()=>zoomTo(fitStep(),0,0);
// Trackpad pinches arrive as wheel events in Chromium and gesture events in Safari.
function bindZoomInput(view,read,apply,busy=()=>false){
  let gesture=null;
  view.addEventListener('wheel',e=>{
    if(!e.ctrlKey&&!e.metaKey)return;
    e.preventDefault();
    if(gesture||busy()||!e.deltaY)return;
    const {scale,x}=read(e.clientX);
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?view.clientHeight:1);
    apply(scale*Math.exp(-clamp(delta,-180,180)*.008),x);
  },{passive:false});
  view.addEventListener('gesturestart',e=>{
    e.preventDefault();
    if(!busy())gesture=read(e.clientX);
  },{passive:false});
  view.addEventListener('gesturechange',e=>{
    e.preventDefault();
    if(gesture&&!busy()&&e.scale>0)apply(gesture.scale*e.scale,gesture.x,gesture.anchor);
  },{passive:false});
  view.addEventListener('gestureend',e=>{e.preventDefault();gesture=null;},{passive:false});
}
bindZoomInput(wrap,clientX=>{
  const x=timelineX(clientX);
  return {x,scale:stepPx,anchor:(wrap.scrollLeft+x)/stepPx};
},zoomTo,()=>touches.size||drag||groupGesture);
function showInstrument(open){
  $('#workspace').classList.toggle('instrument-hidden',!open);$('#instrumentToggle').setAttribute('aria-expanded',open);$('#instrumentToggle').classList.toggle('active',open);
}
showInstrument(!matchMedia('(max-width:740px)').matches);
$('#instrumentToggle').onclick=()=>showInstrument($('#instrumentToggle').getAttribute('aria-expanded')!=='true');
let lastWidth=0;
const resizeObserver=new ResizeObserver(()=>{
  const w=wrap.clientWidth;if(!w||w===lastWidth)return;
  lastWidth=w;if(!zoomManual)stepPx=defaultStep();else stepPx=clamp(stepPx,fitStep(),Math.max(96,fitStep()));setGridSize();
});
resizeObserver.observe(wrap);
function selectionUI() {
  const n=chosen();
  $('#delete').disabled=!n;$('#cut').disabled=!n;$('#paste').disabled=!clipboard;
  $('#selection').textContent=n?noteName(n.m)+' · Bar '+(Math.floor(n.start/BAR)+1)+' · '+n.len+' steps':'No note selected';
  $('#velocity').value=n?n.vel:defaultVelocity;$('#velvalue').textContent=$('#velocity').value;
}
function selectNote(n) {
  selected=n?.id||null;
  document.querySelectorAll('.noteBlock').forEach(el=>el.classList.toggle('selected',el.dataset.id===selected));
  selectionUI();
}
function positionBlock(el,n) {
  el.style.left=n.start/limit()*100+'%';el.style.width=(Math.min(M.end(n),limit())-n.start)/limit()*100+'%';
}
function makeBlock(n,ghost=false,invalid=false){
  const el=document.createElement('div');el.className=ghost?'ghostNote'+(invalid?' invalid':''):'noteBlock'+(n.id===selected?' selected':'');
  positionBlock(el,n);el.textContent=noteName(n.m);
  if(!ghost){
    el.dataset.id=n.id;el.style.opacity=.45+.55*n.vel/127;el.setAttribute('aria-label',noteName(n.m)+' · bar '+(Math.floor(n.start/BAR)+1)+' · step '+(n.start%BAR+1)+' · '+n.len+' steps');
    el.tabIndex=0;el.setAttribute('role','button');el.onfocus=()=>selectNote(n);
    const left=document.createElement('span'),right=document.createElement('span');left.className='edge left';right.className='edge right';el.append(left,right);
  }
  return el;
}
function paintLayerGhosts(){
  grid.querySelectorAll('.layer-ghost').forEach(el=>el.remove());if(!showOtherNotes)return;
  for(const l of layers){if(l.id===activeLayerId||l.instrument==='atmosphere')continue;
    for(const n of l.notes){if(n.start>=limit())continue;const lane=grid.querySelector('.lane[data-midi="'+n.m+'"]');if(!lane)continue;
      const el=document.createElement('div');el.className='layer-ghost'+(layerAudible(l)?'':' silent');el.style.setProperty('--ghost-color',l.color);positionBlock(el,n);el.textContent=noteName(n.m);el.setAttribute('aria-hidden','true');lane.prepend(el);
    }
  }
}
function paintNotes(){
  grid.querySelectorAll('.noteBlock').forEach(el=>el.remove());paintLayerGhosts();
  for(const n of notes){if(n.start>=limit())continue;const lane=grid.querySelector('.lane[data-midi="'+n.m+'"]');if(lane)lane.append(makeBlock(n));}
  selectionUI();updateBars();renderArrangement();refreshVoicing();renderAtmosphereBars();
}
function updateBars(){
  const tabs=$('#barTabs');tabs.classList.toggle('long-bars',barCount===16);if(tabs.children.length!==barCount){tabs.replaceChildren();for(let i=0;i<barCount;i++){const b=document.createElement('button');b.className='bar-tab';b.textContent=i+1;b.onclick=()=>jumpToTick(i*BAR);tabs.append(b);}}
  [...tabs.children].forEach((b,i)=>{
    const count=M.inRange(notes,i*BAR,(i+1)*BAR).length;b.classList.toggle('active',i===page);b.classList.toggle('filled',count>0);
    b.setAttribute('aria-label','Bar '+(i+1)+(count?' – '+count+' notes':' – empty'));b.setAttribute('aria-current',i===page?'true':'false');
  });
  grid.querySelectorAll('.ruler-bar').forEach((b,i)=>b.classList.toggle('active',i===page));
  for(const b of $('#arrangementBars').children)b.toggleAttribute('data-focused',viewMode==='focused'&&+b.dataset.bar===page);
  $('#page').textContent='Bar '+(page+1)+' / '+barCount;$('#copy').disabled=page===barCount-1;$('#clear').disabled=!M.inRange(notes,page*BAR,(page+1)*BAR).length;
}
function jumpToTick(tick){
  $('#follow').checked=false;
  groupClear();clearPreview(false);
  changePage(Math.floor(tick/BAR));editTick=tick;
  wrap.scrollLeft=Math.max(0,(tick+.5)*stepPx-available()/2);
  wrap.scrollTop=ROW*(MAX-A.focusPitch(notes,tick,limit()));
  refreshVoicing(true);wrap.focus({preventScroll:true});
  setStatus('Bar '+(page+1)+' · Turn on Follow playback to track the playhead');
}
function changePage(p,scroll=false){
  page=clamp(p,0,barCount-1);editTick=page*BAR;selectNote(null);updateBars();
  if(scroll){wrap.scrollLeft=page*BAR*stepPx;clearPreview();}
  refreshVoicing(true);
}
function renderGrid(){
  const top=wrap.scrollTop,left=wrap.scrollLeft;clearPreview(false);grid.replaceChildren();
  const head=document.createElement('div');head.className='rollhead';
  const pitch=document.createElement('span');pitch.textContent='Pitch';head.append(pitch);
  const ruler=document.createElement('div');ruler.className='ruler';
  for(let i=0;i<barCount;i++){
    const bar=document.createElement('button');bar.className='ruler-bar';bar.dataset.bar=i;bar.setAttribute('aria-label','Select bar '+(i+1));bar.onclick=()=>jumpToTick(i*BAR);
    bar.innerHTML='<strong>'+(i+1)+'</strong><span>2</span><span>3</span><span>4</span>';ruler.append(bar);
  }
  head.append(ruler);grid.append(head);
  for(let m=MAX;m>=MIN;m--){
    const row=document.createElement('div');row.className='rollrow';
    const black=[1,3,6,8,10].includes(m%12),pc=(m-root+12)%12,inscale=highlight&&scales[mode].includes(pc);
    const key=document.createElement('button');key.className='pitch'+(black?' black':'')+(pc===0?' root':'');key.textContent=noteName(m);const flat={1:'D♭',3:'E♭',6:'G♭',8:'A♭',10:'B♭'}[m%12];if(flat)key.title=noteName(m)+' / '+flat+(Math.floor(m/12)-1);key.dataset.pitch=m;key.onclick=()=>audition(m);
    const lane=document.createElement('div');lane.className='lane'+(black?' black':'')+(inscale?' inscale':'')+(highlight&&pc===0?' root':'');lane.dataset.midi=m;
    row.append(key,lane);grid.append(row);
  }
  const cursor=document.createElement('div');cursor.className='rollcursor';cursor.hidden=true;grid.append(cursor);
  if(!stepPx)stepPx=defaultStep();setGridSize();paintNotes();wrap.scrollTop=top;wrap.scrollLeft=left;
}
function defaultMessage(){
  if(tool==='select')return 'Drag to select notes · drag notes to move · trim either edge';
  if(tool==='stamp')return 'Hover to preview · Click a starting note to add the chord';
  if(tool==='split')return 'Click within a note to split it at the nearest grid step';
  return 'Click to draw · Drag to move · Trim either edge · Pinch to zoom';
}
function clearPreview(reset=true){grid.querySelectorAll('.ghostNote').forEach(n=>n.remove());preview=null;if(reset)setStatus(defaultMessage());}
function setTool(next){
  if(drag)cancelDrag();pasteArmed=false;$('#paste').setAttribute('aria-pressed','false');$('#paste').classList.remove('active');tool=next;$('#stampOptions').hidden=tool!=='stamp';$('#length').value=length();$('#length').disabled=tool==='split';
  for(const name of ['select','draw','stamp','split']){const b=$('#'+name+'Tool');b.classList.toggle('active',name===tool);b.setAttribute('aria-pressed',name===tool);}
  grid.dataset.tool=tool;selectNote(null);clearPreview();
}
$('#selectTool').onclick=()=>setTool('select');$('#drawTool').onclick=()=>setTool(tool==='draw'?'select':'draw');$('#stampTool').onclick=()=>setTool(tool==='stamp'?'select':'stamp');$('#splitTool').onclick=()=>setTool(tool==='split'?'select':'split');$('#chord').onchange=()=>clearPreview();
function point(x,y,target){
  const lane=target.closest('.lane[data-midi]');if(!lane)return null;
  const r=lane.getBoundingClientRect(),value=(x-r.left)/stepPx;
  return {m:+lane.dataset.midi,tick:clamp(Math.floor(value),0,limit()-1),splitTick:clamp(Math.round(value),0,limit()),x,y,block:target.closest('.noteBlock'),edge:target.closest('.edge')};
}
function chordLabel(m){return noteName(m)+' '+$('#chord').selectedOptions[0].textContent;}
function chordIssue(events){
  if(events.some(n=>!M.valid(n,limit())))return 'Chord exceeds the pitch range. Choose a lower root.';
  if(events.some(n=>M.overlap(notes,n)))return 'Chord overlaps existing notes. Choose another position.';
  return '';
}
function chordAt(p){return M.chordAt($('#chord').value,p.m,p.tick,length(),defaultVelocity,limit());}
function showPreview(e){
  if(e.pointerType==='touch'||tool!=='stamp'||drag||pasteArmed)return;
  const p=point(e.clientX,e.clientY,e.target);
  if(!p||p.block){if(preview)clearPreview();return;}
  if(preview&&preview.m===p.m&&preview.tick===p.tick)return;
  clearPreview(false);preview=p;
  const events=chordAt(p),issue=chordIssue(events);
  for(const n of events){const lane=grid.querySelector('.lane[data-midi="'+n.m+'"]');if(lane)lane.append(makeBlock(n,true,!!issue));}
  setStatus(issue||chordLabel(p.m)+' · '+events.map(n=>noteName(n.m)).join('  '));
}
function activate(p,pointer,allowDrag){
  if(!p)return;clearPreview(false);editTick=p.tick;page=Math.floor(p.tick/BAR);updateBars();
  const n=p.block&&notes.find(n=>n.id===p.block.dataset.id);
  if(pasteArmed){pasteAt(p.tick,p.m);return;}
  if(tool==='split'){
    if(!n){selectNote(null);setStatus(defaultMessage());return;}
    const pieces=M.split(n,p.splitTick,id);
    if(!pieces){setStatus('Choose a grid line inside the note');return;}
    selected=pieces[1].id;replaceNotes(notes.flatMap(o=>o.id===n.id?pieces:[o]),'Note split into two editable notes');return;
  }
  if(n){
    selectNote(n);audition(n.m,n.vel);
    if(allowDrag)drag={id:n.id,before:M.snapshot(notes),original:{...n},x:p.x,y:p.y,scrollX:wrap.scrollLeft,scrollY:wrap.scrollTop,kind:p.edge?(p.edge.classList.contains('left')?'left':'right'):'move',pointer,changed:false};
    setStatus('Selected '+noteName(n.m)+' · drag body or either edge');return;
  }
  if(tool==='stamp'){
    const events=chordAt(p),issue=chordIssue(events);if(issue){setStatus(issue);return;}
    selected=null;replaceNotes([...notes,...events.map(n=>({...n,id:id()}))],chordLabel(p.m)+' placed · '+events.length+' notes');auditionChord(events);return;
  }
  if(tool==='select'){selectNote(null);return;}
  const event=M.drawAt(notes,p.m,p.tick,length(),defaultVelocity,limit());
  if(!event){setStatus('This pitch is already occupied');return;}
  const before=M.snapshot(notes),created={...event,id:id()};notes.push(created);selected=created.id;paintNotes();audition(created.m,created.vel);
  if(allowDrag)drag={id:created.id,before,original:{...created},x:p.x,y:p.y,scrollX:wrap.scrollLeft,scrollY:wrap.scrollTop,kind:'right',pointer,changed:true};
  else commit(before,'Note placed');
}
function dragMove(e){
  if(!drag||e.pointerId!==drag.pointer)return;
  drag.last={pointerId:e.pointerId,clientX:e.clientX,clientY:e.clientY};
  const n=notes.find(o=>o.id===drag.id);if(!n)return;
  const dx=Math.round((e.clientX-drag.x+wrap.scrollLeft-drag.scrollX)/stepPx);
  const dy=Math.round((e.clientY-drag.y+wrap.scrollTop-drag.scrollY)/ROW);
  if(dx===0&&dy===0&&!drag.changed)return;
  const candidate=M.transform(drag.original,drag.kind,dx,dy,limit());
  if(!M.fits(notes,candidate,limit(),n.id))return;
  if(n.start===candidate.start&&n.m===candidate.m&&n.len===candidate.len)return;
  const pitchChanged=n.m!==candidate.m;Object.assign(n,candidate);if(pitchChanged&&drag.kind==='move')audition(n.m,n.vel);drag.changed=true;page=Math.floor(n.start/BAR);editTick=n.start;paintNotes();
}
function finishDrag(){
  if(!drag)return;const d=drag;drag=null;if(d.changed)commit(d.before,'Note edited');else setStatus(defaultMessage());
}
function cancelDrag(){
  if(!drag)return;notes=drag.before;drag=null;if(!chosen())selected=null;paintNotes();setStatus('Edit cancelled');
}

/* Pointer interaction: mouse draws/drags; touch tap draws, empty-space swipe pans,
   two touches pinch; note body and handles remain directly editable. */
const touches=new Map();let touchStart=null,pinch=null,suppressTouch=false;
function pinchInfo(points=touches){
  const [a,b]=points.values();return {x:(a.x+b.x)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
}
grid.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'){
    e.preventDefault();touches.set(e.pointerId,{x:e.clientX,y:e.clientY});grid.setPointerCapture(e.pointerId);
    if(touches.size===1){
      suppressTouch=false;touchStart={id:e.pointerId,x:e.clientX,y:e.clientY,scrollX:wrap.scrollLeft,scrollY:wrap.scrollTop,p:point(e.clientX,e.clientY,e.target),pitch:e.target.closest('.pitch')?.dataset.pitch,bar:e.target.closest('.ruler-bar')?.dataset.bar,moved:false};
    } else if(touches.size===2){
      cancelDrag();clearPreview(false);const p=pinchInfo();pinch={base:stepPx,d:p.d,anchor:(wrap.scrollLeft+timelineX(p.x))/stepPx};suppressTouch=true;
    }
    return;
  }
  if(e.button!==0)return;const p=point(e.clientX,e.clientY,e.target);if(!p)return;e.preventDefault();
  activate(p,e.pointerId,true);if(drag)grid.setPointerCapture(e.pointerId);
});
grid.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'){
    if(!touches.has(e.pointerId))return;touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(touches.size===2&&pinch){const p=pinchInfo();zoomTo(pinch.base*p.d/pinch.d,timelineX(p.x),pinch.anchor);return;}
    if(suppressTouch||!touchStart||touchStart.id!==e.pointerId)return;
    const t=touchStart,dx=e.clientX-t.x,dy=e.clientY-t.y;
    if(!t.moved&&Math.hypot(dx,dy)>6){
      t.moved=true;if(t.p?.block&&tool!=='split')activate(t.p,e.pointerId,true);
    }
    if(t.moved){if(drag)dragMove(e);else{wrap.scrollLeft=t.scrollX-dx;wrap.scrollTop=t.scrollY-dy;}}return;
  }
  if(drag)dragMove(e);else showPreview(e);
});
function endPointer(e,cancelled=false){
  if(e.pointerType==='touch'){
    if(!touches.has(e.pointerId))return;touches.delete(e.pointerId);
    if(!suppressTouch&&touchStart?.id===e.pointerId){
      if(cancelled)cancelDrag();else if(drag)finishDrag();else if(!touchStart.moved){
        if(touchStart.p)activate(touchStart.p,e.pointerId,false);
        else if(touchStart.pitch!==undefined)audition(+touchStart.pitch);
        else if(touchStart.bar!==undefined)jumpToTick(+touchStart.bar*BAR);
      }
    }
    if(!touches.size){touchStart=null;pinch=null;suppressTouch=false;}return;
  }
  if(drag?.pointer===e.pointerId){if(cancelled)cancelDrag();else finishDrag();}
}
grid.addEventListener('pointerup',e=>endPointer(e));
grid.addEventListener('pointercancel',e=>endPointer(e,true));
grid.addEventListener('lostpointercapture',e=>endPointer(e,true));
grid.addEventListener('pointerleave',()=>{if(preview)clearPreview();});
wrap.addEventListener('scroll',()=>{if(preview)clearPreview(false);});
grid.addEventListener('contextmenu',e=>{const el=e.target.closest('.noteBlock');if(!el)return;e.preventDefault();selectNote(notes.find(n=>n.id===el.dataset.id));deleteSelected();});


/* Desktop marquee and group movement; capture before single-note editor. */
let group=new Set(), groupGesture=null;
function groupPaint(){grid.querySelectorAll('.noteBlock').forEach(el=>el.classList.toggle('selected',group.has(el.dataset.id)||el.dataset.id===selected));if(group.size){$('#selection').textContent=group.size+' notes selected';$('#delete').disabled=false;}else selectionUI();}
function groupClear(){group.clear();selectionUI();groupPaint();}
for(const name of ['select','draw','stamp','split'])$('#'+name+'Tool').addEventListener('click',()=>groupClear());
grid.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'||e.button!==0)return;
 const p=point(e.clientX,e.clientY,e.target);if(!p)return;
 const nid=p.block?.dataset.id;
 if(tool!=='select'&&!e.shiftKey&&!group.has(nid)){groupClear();return;}
 e.preventDefault();e.stopImmediatePropagation();clearPreview(false);selectNote(null);
 if(nid){
  if(p.edge&&!e.shiftKey&&group.size<=1){groupClear();activate(p,e.pointerId,true);if(drag)grid.setPointerCapture(e.pointerId);return;}
  if(e.shiftKey){group.has(nid)?group.delete(nid):group.add(nid);groupPaint();return;}
  if(!group.has(nid)){group.clear();group.add(nid);}
  if(group.size===1){const n=notes.find(o=>o.id===nid);if(n)audition(n.m,n.vel);}
  groupGesture={kind:p.edge?(p.edge.classList.contains('left')?'left':'right'):'move',pointer:e.pointerId,x:e.clientX,y:e.clientY,sx:wrap.scrollLeft,sy:wrap.scrollTop,before:M.snapshot(notes)};
 }else{
  if(!e.shiftKey)group.clear();
  const box=document.createElement('div');box.style.cssText='position:fixed;pointer-events:none;z-index:9999;border:1px solid #c5a786;background:#c5a78633';document.body.append(box);
  groupGesture={kind:'box',pointer:e.pointerId,x:e.clientX,y:e.clientY,box,base:new Set(group)};
 }
 groupPaint();grid.setPointerCapture(e.pointerId);
},true);
grid.addEventListener('pointermove',e=>{
 const g=groupGesture;if(!g||g.pointer!==e.pointerId)return;e.stopImmediatePropagation();
 if(g.kind==='box'){
  const l=Math.min(g.x,e.clientX),r=Math.max(g.x,e.clientX),t=Math.min(g.y,e.clientY),b=Math.max(g.y,e.clientY);
  Object.assign(g.box.style,{left:l+'px',top:t+'px',width:r-l+'px',height:b-t+'px'});
  group=new Set(g.base);grid.querySelectorAll('.noteBlock').forEach(el=>{const q=el.getBoundingClientRect();if(q.left<r&&q.right>l&&q.top<b&&q.bottom>t)group.add(el.dataset.id);});groupPaint();return;
 }
 const dx=Math.round((e.clientX-g.x+wrap.scrollLeft-g.sx)/stepPx),dy=Math.round((e.clientY-g.y+wrap.scrollTop-g.sy)/ROW);
 const rest=g.before.filter(n=>!group.has(n.id)),moved=g.before.filter(n=>group.has(n.id)).map(n=>g.kind==='left'?({...n,start:n.start+dx,len:n.len-dx}):g.kind==='right'?({...n,len:n.len+dx}):({...n,start:n.start+dx,m:n.m-dy}));
 if(moved.some(n=>n.len<1||!M.fits([...rest,...moved.filter(o=>o.id!==n.id)],n,limit())))return;
 if(g.kind==='move'&&moved.length===1&&notes.find(n=>n.id===moved[0].id)?.m!==moved[0].m)audition(moved[0].m,moved[0].vel);
 notes=[...rest,...moved];g.changed=dx!==0||(g.kind==='move'&&dy!==0);paintNotes();groupPaint();
},true);
function endGroup(e,cancel=false){const g=groupGesture;if(!g||g.pointer!==e.pointerId)return;e.stopImmediatePropagation();groupGesture=null;g.box?.remove();if(g.kind!=='box'){if(cancel){notes=g.before;paintNotes();}else if(g.changed)commit(g.before,g.kind==='move'?'Notes moved together':'Notes resized together');}groupPaint();}
grid.addEventListener('pointerup',e=>endGroup(e),true);
grid.addEventListener('pointercancel',e=>endGroup(e,true),true);
grid.addEventListener('lostpointercapture',e=>endGroup(e,true),true);
addEventListener('keydown',e=>{if(!$('#sampleDialog').open&&viewMode!=='overview'&&!$('#sketchDialog').open&&!$('#exportDialog').open&&!$('#projectDialog').open&&!e.target.closest?.('#voicingPanel, #mixPanel')&&e.key==='Escape'){groupClear();setTool('select');}},true);

/* Editing actions and keyboard shortcuts */
function deleteSelected(){
  if(group.size){const ids=new Set(group);group.clear();selected=null;replaceNotes(notes.filter(n=>!ids.has(n.id)),ids.size+' notes deleted');groupPaint();return;}

  const n=chosen();if(!n)return;selected=null;replaceNotes(notes.filter(o=>o.id!==n.id),'Note deleted');
}
function copySelected(cut=false){
  const n=chosen();if(!n)return false;clipboard={m:n.m,len:n.len,vel:n.vel};
  if(cut){selected=null;replaceNotes(notes.filter(o=>o.id!==n.id),'Note cut · select a time and paste');}
  else{selectionUI();setStatus('Note copied · select a bar or grid time to paste');}
  return true;
}
function pasteAt(tick=editTick,m=clipboard?.m){
  if(!clipboard)return;const n={...clipboard,m,start:clamp(tick,0,limit()-1),id:id()};n.len=Math.min(n.len,limit()-n.start);
  if(!M.fits(notes,n,limit())){setStatus('Paste would overlap another note. Choose a free time.');return;}
  pasteArmed=false;$('#paste').setAttribute('aria-pressed','false');$('#paste').classList.remove('active');selected=n.id;replaceNotes([...notes,n],'Note pasted');audition(n.m,n.vel);
}
$('#delete').onclick=deleteSelected;$('#cut').onclick=()=>copySelected(true);$('#paste').onclick=()=>{if(!clipboard)return;pasteArmed=!pasteArmed;$('#paste').classList.toggle('active',pasteArmed);$('#paste').setAttribute('aria-pressed',pasteArmed);clearPreview(false);setStatus(pasteArmed?'Click a pitch and time to paste the note':defaultMessage());};$('#undo').onclick=undo;$('#redo').onclick=redo;
$('#length').onchange=e=>{
  const l=+e.target.value;if(tool==='stamp'){stampLength=l;clearPreview();return;}drawLength=l;
  const n=chosen();if(n){const c={...n,len:Math.min(l,limit()-n.start)};if(M.fits(notes,c,limit(),n.id)){replaceNotes(notes.map(o=>o.id===n.id?c:o),'Note length changed');}else setStatus('Length would overlap another note');}
};
let velocityBefore=null;
$('#velocity').oninput=e=>{
  $('#velvalue').textContent=e.target.value;const n=chosen();
  if(n){velocityBefore??=M.snapshot(notes);n.vel=+e.target.value;grid.querySelector('.noteBlock.selected')?.style.setProperty('opacity',.45+.55*n.vel/127);}
  else defaultVelocity=+e.target.value;
};
$('#velocity').onchange=()=>{if(velocityBefore){commit(velocityBefore,'Note strength changed');velocityBefore=null;}};
$('#highlight').onchange=e=>{highlight=e.target.checked;renderGrid();};
addEventListener('keydown',e=>{
  if($('#sampleDialog').open||$('#sketchDialog').open||$('#exportDialog').open||$('#projectDialog').open||e.target.closest?.('#voicingPanel, #mixPanel')||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
  if(e.defaultPrevented||e.isComposing||e.altKey||e.target.isContentEditable||e.target.closest('summary'))return;
  const modifier=e.ctrlKey||e.metaKey,key=e.key.toLowerCase();
  if(modifier&&key==='s'&&!e.shiftKey){e.preventDefault();if(!e.repeat)downloadFelt(snapshotProject());return;}
  if(modifier&&key==='z'&&!$('#drumPanel').hidden){e.preventDefault();if(!e.shiftKey)$('#drumUndo').click();return;}
  if(modifier&&key==='z'&&!$('#atmosphereRegion').hidden){e.preventDefault();e.shiftKey?redo():undo();return;}
  if(viewMode==='overview'){
    if(!$('#arrangeTools').hidden&&$('#drumPanel').hidden&&$('#atmosphereRegion').hidden&&
       (key==='?'||(key==='escape'&&!$('#shortcutGuide').hidden))){e.preventDefault();$('#arrKeys').click();return;}
    if(rangeEditing()&&!voicingDirty()){
      if(arrGesture&&key!=='escape')return;
      if(arrRange&&(key==='delete'||key==='backspace'||(modifier&&key==='x'))){
        e.preventDefault();if(!e.repeat)clearArrangement(modifier&&key==='x');return;
      }
      if(!modifier&&e.shiftKey&&key.startsWith('arrow')){
        e.preventDefault();extendRange(key);return;
      }
      if(!modifier&&(key==='home'||key==='end')){
        e.preventDefault();const bar=key==='home'?0:barCount-1;
        selectArrangement(e.shiftKey&&arrRange?(arrRange.anchor??arrRange.start/BAR):bar,bar,arrRange?.tracks||[activeLayerId]);return;
      }
      if(arrRange&&!modifier&&['arrowup','arrowdown'].includes(key)){
        e.preventDefault();const tracks=arrTracks(),i=tracks.indexOf(arrRange.tracks[0]);
        selectArrangement(arrRange.start/BAR,arrRange.end/BAR-1,[tracks[clamp(i+(key==='arrowup'?-1:1),0,tracks.length-1)]]);return;
      }
      if(e.code==='Space'&&e.target.closest('#arrangementBars')){e.preventDefault();if(!e.repeat)$('#play').click();return;}
      if(modifier&&key==='a'){e.preventDefault();selectArrangement(0,barCount-1,arrTracks());return;}
      if(modifier&&key==='c'&&arrRange){e.preventDefault();copyArrangement();return;}
      if(modifier&&key==='v'&&arrClip){e.preventDefault();pasteArrangement();return;}
      if(modifier&&key==='d'&&arrRange){e.preventDefault();duplicateArrangement();return;}
      if(modifier&&(key==='z'||key==='y')&&(arrHistory.length||arrFuture.length)){e.preventDefault();undoArrangement(key==='y'||e.shiftKey);return;}
      if(arrRange&&!modifier&&['ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();const dx=e.key==='ArrowLeft'?-1:1;
        if(arrangementClip()?.count)moveArrangement(dx*BAR);
        else if(arrRange.start+dx*BAR>=0&&arrRange.end+dx*BAR<=limit())selectArrangement(arrRange.start/BAR+dx,arrRange.end/BAR-1+dx,arrRange.tracks);
        return;
      }
      if(e.key==='Escape'){arrRange=null;arrPreview=null;arrGesture=null;paintArrangementSelection();return;}
    }
    if(modifier&&key==='z'&&!voicingDirty()){e.preventDefault();e.shiftKey?redo():undo();return;}if(e.code==='Space'&&!e.target.closest('button')&&!e.repeat){e.preventDefault();$('#play').click();}return;}
  if(modifier&&key==='z'){e.preventDefault();e.shiftKey?redo():undo();return;}
  if(modifier&&key==='y'){e.preventDefault();redo();return;}
  if(modifier&&(key==='x'||key==='c')&&chosen()){e.preventDefault();copySelected(key==='x');return;}
  if(modifier&&key==='v'&&clipboard){e.preventDefault();pasteAt();return;}
  if((e.key==='Delete'||e.key==='Backspace')&&(chosen()||group.size)){e.preventDefault();deleteSelected();return;}
  if(e.code==='Space'&&!e.target.closest('button')&&!e.repeat){e.preventDefault();$('#play').click();return;}
  if(e.key==='Escape'){cancelDrag();pasteArmed=false;$('#paste').setAttribute('aria-pressed','false');$('#paste').classList.remove('active');selectNote(null);clearPreview();return;}
  if(chosen()&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)&&!modifier){
    e.preventDefault();const n=chosen(),dx=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0,dy=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0;
    const c=M.transform(n,e.shiftKey&&dx?'right':'move',dx,dy,limit());
    if(M.fits(notes,c,limit(),n.id))replaceNotes(notes.map(o=>o.id===n.id?c:o),'Note edited');
  }
});
names.forEach((n,i)=>$('#root').add(new Option(n,i)));$('#root').value=root;$('#mode').value=mode;$('#bpm').value=bpm;$('#bars').value=barCount;
$('#root').onchange=e=>{root=+e.target.value;keys();renderGrid();save();};
$('#mode').onchange=e=>{mode=e.target.value;keys();renderGrid();save();};
$('#bpm').onchange=e=>{bpm=clamp(+e.target.value||84,45,200);e.target.value=bpm;syncLayer();for(const l of layers)engineFor(l).settings(l.params,bpm);save();};
$('#bars').onchange=e=>{
  if(playing)stop();groupClear();arrRange=null;arrPreview=null;arrHistory=[];arrFuture=[];barCount=+e.target.value;page=Math.min(page,barCount-1);editTick=page*BAR;selected=null;
  if(viewMode!=='overview')stepPx=zoomManual?clamp(stepPx,fitStep(),Math.max(96,fitStep())):defaultStep();renderGrid();renderDrums();save();
};
$('#copy').onclick=()=>{
  if(page>=barCount-1)return;if(M.inRange(notes,(page+1)*BAR,limit()).length&&!confirm('Replace following bars with the notes sounding in this bar?'))return;
  selected=null;replaceNotes(M.repeatBar(notes,page,barCount,id),'Bar repeated through the end of the pattern');
};
$('#clear').onclick=()=>{
  const a=page*BAR,b=a+BAR;if(!M.inRange(notes,a,b).length)return;selected=null;replaceNotes(M.removeRange(notes,a,b,id),'Bar cleared; notes outside it preserved');
};
$('#example').onclick=()=>{
  if(instrument==='atmosphere')return;
  if(notes.length&&!confirm('Replace the entire pattern, including hidden bars, with the example?'))return;
  const next=[];for(let i=0;i<Math.max(8,barCount);i++){
    const base=[0,5,3,4][Math.floor(i/2)%4],s=scales[mode],r=48+root;
    const add=(m,start,len,vel)=>next.push({id:id(),m,start:i*BAR+start,len,vel});
    add(r+s[base],0,8,88);add(r+s[(base+2)%7]+(base+2>=7?12:0),0,8,72);add(r+s[(base+4)%7]+(base+4>=7?12:0),0,8,76);add(r+12+s[2],10,3,86);add(r+12+s[i%2?1:4],14,2,73);
  }
  selected=null;replaceNotes(next,'Idea loaded');
};

/* External musical sketches are inert data; never executed or uploaded. */
const sketchDialog=$('#sketchDialog'),sketchInput=$('#sketchInput'),sketchFeedback=$('#sketchFeedback'),confirmSketch=$('#confirmSketch');
$('#sketchPrompt').textContent=FeltSketch.prompt;
function previewSketch(){
  confirmSketch.disabled=true;confirmSketch.textContent='Import sketch';
  try{
    const p=FeltSketch.plan(sketchInput.value,layers,['atmosphere','sample'].includes(instrument)?{...activeLayer(),instrument:'soft',preset:'haze',params:presets.haze,envelope:null}:activeLayer(),barCount,()=> 'preview',drums);
    sketchFeedback.dataset.state='valid';
    if(p.kind==='drums'){
      sketchFeedback.textContent=p.name+' · '+p.hits.length+' drum hits · bars '+p.startBar+'–'+p.endBar+(p.bars>barCount?'\nProject expands to '+p.bars+' bars.':'')+'\nExisting notes and drum hits are preserved. Current drum mix and swing stay the same.';
      confirmSketch.textContent='Import drums';confirmSketch.disabled=false;return;
    }
    confirmSketch.textContent='Import into new layer';
    sketchFeedback.textContent=p.layer.name+' · '+p.layer.notes.length+' notes · '+p.sketchBars+'-bar sketch\nSound: '+P.soundName(p.layer)+(p.bars>barCount?'\nProject expands to '+p.bars+' bars, revealing any existing notes there.':'')+(muted||layers.some(l=>l.solo)?'\nSound is muted or another layer is soloed. Adjust to hear this layer.':'');
    confirmSketch.disabled=false;
  }catch(error){
    sketchFeedback.dataset.state=sketchInput.value.trim()?'error':'';
    sketchFeedback.textContent=error.message;
  }
}
$('#importSketch').onclick=()=>{sketchInput.value='';$('#promptFeedback').textContent='';previewSketch();sketchDialog.showModal();sketchInput.focus();};
sketchInput.oninput=previewSketch;
$('#closeSketch').onclick=$('#cancelSketch').onclick=()=>sketchDialog.close();
$('#copySketchPrompt').onclick=async()=>{
  try{await navigator.clipboard.writeText(FeltSketch.prompt);$('#promptFeedback').textContent='Copied.';}
  catch{const range=document.createRange();range.selectNodeContents($('#sketchPrompt'));const selection=getSelection();selection.removeAllRanges();selection.addRange(range);$('#promptFeedback').textContent='Use Ctrl/Cmd+C to copy.';}
};
confirmSketch.onclick=()=>{
  let p;
  try{p=FeltSketch.plan(sketchInput.value,layers,['atmosphere','sample'].includes(instrument)?{...activeLayer(),instrument:'soft',preset:'haze',params:presets.haze,envelope:null}:activeLayer(),barCount,id,drums);}
  catch(error){previewSketch();return;}
  if(p.kind==='drums'){
    stop();const expanded=p.bars!==barCount;barCount=p.bars;$('#bars').value=barCount;
    if(expanded){arrRange=null;arrPreview=null;arrHistory=[];arrFuture=[];if(viewMode!=='overview')stepPx=defaultStep();renderGrid();}
    drumChange(p.drums);sketchDialog.close();setWorkspaceView('overview');goToDrumBar(p.startBar-1,true);setStatus('Imported '+p.name+' · '+p.hits.length+' drum hits');return;
  }
  stop();finishLayerEdit();const expanded=p.bars!==barCount;
  barCount=p.bars;$('#bars').value=barCount;page=0;editTick=0;renderDrums();
  layers.push(p.layer);refreshAudio();renderLayers();switchLayer(p.layer.id);
  if(expanded){if(viewMode!=='overview')stepPx=zoomManual?clamp(stepPx,fitStep(),Math.max(96,fitStep())):defaultStep();renderGrid();}
  const first=Math.min(...notes.map(n=>n.start));changePage(Math.floor(first/BAR),true);
  if(viewMode!=='overview')wrap.scrollTop=ROW*(MAX-A.focusPitch(notes,first,limit()));
  sketchDialog.close();if(viewMode!=='piano')focusLayer(p.layer.id,first);
  const unsaved=saveStatus.parentElement.dataset.state!=='saved';
  setStatus('Imported '+p.layer.name+' · '+(unsaved?'Not saved — keep this tab open':muted||layers.some(l=>l.solo)?'Adjust mute/solo to hear it':'Play to hear it'));
};

/* Arrangement range editing shares the actual note and drum models. */
const arrTracks=()=>[...layers.map(l=>l.id),'@drums'];
const arrSnapshot=()=>{syncLayer();return {layers:layers.map(l=>({id:l.id,notes:M.snapshot(l.notes)})),hits:Object.fromEntries(D.voices.map(v=>[v,drums.hits[v].slice()]))};};
const sameArrangement=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function extendRange(key,point=null){
  const tracks=arrTracks(),r=arrRange;
  const anchor=r?.anchor??(r?r.start/BAR:page),row=r?.anchorRow??tracks.indexOf(r?.tracks[0]??activeLayerId);
  const bar=point?.bar??clamp((r?.tip??(r?r.end/BAR-1:page))+(key==='arrowright'?1:key==='arrowleft'?-1:0),0,barCount-1);
  const last=point?.row??clamp((r?.tipRow??tracks.indexOf(r?.tracks.at(-1)??activeLayerId))+(key==='arrowdown'?1:key==='arrowup'?-1:0),0,tracks.length-1);
  selectArrangement(anchor,bar,tracks.slice(Math.min(row,last),Math.max(row,last)+1),row,last);
  const el=arrangementRoot.querySelectorAll('.arrangement-row')[last];
  el?.scrollIntoView({block:'nearest',inline:'nearest'});
}
function selectArrangement(a,b,tracks,anchorRow=arrTracks().indexOf(tracks[0]),tipRow=arrTracks().indexOf(tracks.at(-1))){
  const start=clamp(Math.min(a,b),0,barCount-1)*BAR,end=(clamp(Math.max(a,b),0,barCount-1)+1)*BAR;
  arrRange={start,end,tracks,anchor:a,tip:b,anchorRow,tipRow};arrPreview=null;paintArrangementSelection();
}
function rangeEditing(){
  return arrMode&&viewMode==='overview'&&$('#drumPanel').hidden&&$('#atmosphereRegion').hidden;
}
function paintArrangementSelection(){
  const root=$('#arrangement'),enabled=rangeEditing();
  if(arrRange&&(arrRange.end>limit()||arrRange.tracks.some(t=>!arrTracks().includes(t))))arrRange=null;
  root.classList.toggle('range-mode',enabled);root.classList.toggle('range-dragging',!!arrPreview);
  $('#arrangementView').setAttribute('aria-pressed',viewMode==='overview'&&$('#drumPanel').hidden&&$('#atmosphereRegion').hidden);
  $('#arrSelect').setAttribute('aria-pressed',arrMode);$('#arrEdit').setAttribute('aria-pressed',!arrMode);
  const r=arrPreview||arrRange;
  for(const row of root.querySelectorAll('.arrangement-row')){
    const plot=row.querySelector('.arrangement-plot'),selected=enabled&&r?.tracks.includes(row.dataset.layer||'@drums');
    plot.classList.toggle('range-selected',!!selected);
    let overlay=plot.querySelector('.arr-range');
    if(selected){
      if(!overlay){overlay=document.createElement('span');overlay.className='arr-range';overlay.setAttribute('aria-hidden','true');plot.append(overlay);}
      overlay.style.left=r.start/limit()*100+'%';overlay.style.width=(r.end-r.start)/limit()*100+'%';overlay.classList.toggle('moving',!!arrPreview);
    }else overlay?.remove();
  }
  for(const b of $('#arrangementBars').children){const i=+b.dataset.bar;b.setAttribute('aria-pressed',!!(enabled&&r&&r.tracks.length===arrTracks().length&&i*BAR>=r.start&&i*BAR<r.end));}
  const content=arrRange?A.copyRange(layers.map(l=>({id:l.id,notes:l.id===activeLayerId?notes:l.notes})),drums.hits,arrRange):null;
  $('#arrCopy').disabled=!enabled||!content?.count;$('#arrDuplicate').disabled=!enabled||!content?.count||arrRange.end+content.width>limit();
  $('#arrCut').disabled=$('#arrDelete').disabled=$('#arrCopy').disabled;
  $('#arrPaste').disabled=!enabled||!arrClip||!arrRange||arrRange.start+arrClip.width>limit();
  $('#arrUndo').disabled=!arrHistory.length;$('#arrRedo').disabled=!arrFuture.length;
  $('#arrSelection').textContent=enabled&&r?(r.end-r.start===BAR?'Bar '+(r.start/BAR+1):'Bars '+(r.start/BAR+1)+'–'+r.end/BAR)+' · '+r.tracks.length+' track'+(r.tracks.length===1?'':'s'):'';
  $('#arrangementHint').textContent=enabled?'Select or drag across bars · double-click or choose Edit notes to compose.':'Click a chord to listen or shape it. Click a layer name or empty area to edit notes.';
}
function setArrangementMode(next){
  arrMode=next;arrRange=null;arrPreview=null;arrGesture=null;
  if(next){voicingOpen=false;voicing=null;refreshVoicing();}
  paintArrangementSelection();
}
function arrangementClip(){
  if(!arrRange)return null;
  syncLayer();return A.copyRange(layers,drums.hits,arrRange);
}
function copyArrangement(){
  const clip=arrangementClip();if(!clip?.count)return;
  arrClip=clip;paintArrangementSelection();setStatus('Copied '+clip.count+' notes / hits · select a destination bar and Paste');
}
function applyArrangement(state){
  // Clear only histories for changed lanes so their older snapshots cannot overwrite a range edit.
  for(const item of state.layers){
    const layer=layers.find(l=>l.id===item.id);if(!layer||JSON.stringify(layer.notes)===JSON.stringify(item.notes))continue;
    layer.notes=M.snapshot(item.notes);histories.delete(layer.id);
    if(layer.id===activeLayerId){notes=layer.notes;history=[];future=[];selected=null;groupClear();}
  }
  if(JSON.stringify(drums.hits)!==JSON.stringify(state.hits)){drums.hits=Object.fromEntries(D.voices.map(v=>[v,state.hits[v].slice()]));drumHistory=[];}
  syncLayer();renderDrums();paintNotes();updateHistory();save();
}
function commitArrangement(before,after){
  if(playing)stop();
  if(arrHistory.length&&!sameArrangement(before,arrHistory.at(-1).after))arrHistory=[];arrHistory.push({before,after});if(arrHistory.length>30)arrHistory.shift();arrFuture=[];
  applyArrangement(after);
}
function clearArrangement(cut){
  const clip=arrangementClip();
  if(!clip?.count)return;
  const before=arrSnapshot();
  const after=A.clearRange(before.layers,before.hits,arrRange,id);
  if(cut)arrClip=clip;
  commitArrangement(before,after);
  paintArrangementSelection();
  setStatus(cut?'Cut selection · choose a destination bar and paste':'Selection cleared · Undo to restore');
}
function editArrangement(clip,target,source=null){
  if(!clip?.count)return false;
  if(target<0||target+clip.width>limit()){setStatus('Not enough room in the current bars');return false;}
  const before=arrSnapshot(),after=A.placeRange(before.layers,before.hits,clip,target,limit(),id,source);
  if(!after){setStatus('Cannot place selection here · would overlap existing notes or drum hits');return false;}
  commitArrangement(before,after);
  arrRange={start:target,end:target+clip.width,tracks:[...clip.notes.map(l=>l.id),...(clip.drums?['@drums']:[])]};paintArrangementSelection();
  setStatus((source?'Moved ':'Placed ')+clip.count+' notes / hits · bars '+(target/BAR+1)+'–'+((target+clip.width)/BAR));return true;
}
function pasteArrangement(){if(arrClip&&arrRange)editArrangement(arrClip,arrRange.start);}
function duplicateArrangement(){if(arrRange){const clip=arrangementClip();editArrangement(clip,arrRange.end);}}
function moveArrangement(delta){if(arrRange&&delta){const clip=arrangementClip();editArrangement(clip,arrRange.start+delta,arrRange);}}
function undoArrangement(redo=false){
  const stack=redo?arrFuture:arrHistory,other=redo?arrHistory:arrFuture,entry=stack.at(-1);
  if(!entry)return;
  if(!sameArrangement(arrSnapshot(),redo?entry.before:entry.after)){
    arrHistory=[];arrFuture=[];paintArrangementSelection();setStatus('Arrangement history reset because notes or drums were edited elsewhere');return;
  }
  if(playing)stop();stack.pop();other.push(entry);applyArrangement(redo?entry.after:entry.before);arrRange=null;paintArrangementSelection();setStatus(redo?'Arrangement edit restored':'Arrangement edit undone');
}
$('#arrSelect').onclick=()=>setArrangementMode(true);$('#arrEdit').onclick=()=>setArrangementMode(false);
$('#arrCut').onclick=()=>clearArrangement(true);
$('#arrDelete').onclick=()=>clearArrangement(false);
$('#arrKeys').onclick=()=>{
  const guide=$('#shortcutGuide');
  guide.hidden=!guide.hidden;$('#arrKeys').setAttribute('aria-expanded',!guide.hidden);
};
$('#arrCopy').onclick=copyArrangement;$('#arrPaste').onclick=pasteArrangement;$('#arrDuplicate').onclick=duplicateArrangement;
$('#arrUndo').onclick=()=>undoArrangement();$('#arrRedo').onclick=()=>undoArrangement(true);
const arrangementRoot=$('#arrangement');
// Zoom in time only. Use the measured width of the musical content, excluding
// pinned labels, so a beat stays under the cursor at any viewport size.
function setupTimeZoom(view,drum){
  const content=drum?$('#drumGrid'):$('#arrangementBars');
  const buttons=(drum?$('#drumPanel'):view).querySelector('.time-zoom');
  const fingers=new Map();
  const drumGutter=78; // 76px sticky voice label plus the grid gap
  let start=null,gesture=null,blockTap=false,ratio=null;
  function measure(clientX){
    const rect=view.getBoundingClientRect(),style=getComputedStyle(view);
    const left=drum?drumGutter:
      content.getBoundingClientRect().left-rect.left+view.scrollLeft;
    const available=Math.max(1,view.clientWidth-left-parseFloat(style.paddingRight));
    const actual=drum?content.getBoundingClientRect().width-left:content.getBoundingClientRect().width;
    const x=Number.isFinite(clientX)?clamp(clientX-rect.left-left,0,available):available/2;
    return {x,scale:actual,available,anchor:(view.scrollLeft+x)/Math.max(1,actual)};
  }
  function zoom(width,x,anchor){
    if(!view.clientWidth)return;
    const m=measure(),point=anchor??(view.scrollLeft+x)/m.scale;
    const next=clamp(width,m.available,Math.max(m.available*2,limit()*96));
    ratio=next/m.available;
    if(drum){
      // Reduce gaps as the grid contracts so even long projects fit.
      content.classList.add('scaled');
      content.style.setProperty('--drum-width',(next+drumGutter)+'px');
      content.classList.toggle('dense',next/limit()<7);
    }else{
      view.style.setProperty('--time-extra',(next-m.available)+'px');
      view.classList.toggle('beat-lines',next/barCount>=120);
    }
    view.scrollLeft=point*next-x;
  }
  bindZoomInput(view,measure,zoom,()=>fingers.size||(!drum&&arrGesture));
  buttons.addEventListener('click',e=>{
    const action=e.target.closest('[data-zoom]')?.dataset.zoom;
    if(!action)return;
    const m=measure();
    if(action==='fit')zoom(m.available,0,0);
    else zoom(m.scale*(action==='in'?1.35:1/1.35),m.x);
  });
  new ResizeObserver(()=>{
    if(ratio===null||!view.clientWidth)return;
    const m=measure();zoom(m.available*ratio,m.x,m.anchor);
  }).observe(view);
  view.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'||(!drum&&!e.target.closest('.arrangement-bars,.arrangement-plot')))return;
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(fingers.size===1){
      blockTap=false;
      start={x:e.clientX,y:e.clientY,left:view.scrollLeft,top:view.scrollTop,pan:drum||!rangeEditing()||!!e.target.closest('.arrangement-bars'),selection:arrRange};
      return;
    }
    e.stopImmediatePropagation();e.preventDefault();
    if(fingers.size!==2)return;
    blockTap=true;
    if(!drum){
      arrGesture=null;arrRange=start.selection;arrPreview=null;paintArrangementSelection();
    }
    const p=pinchInfo(fingers);gesture={...measure(p.x),d:p.d};
    for(const id of fingers.keys())view.setPointerCapture(id);
  },true);
  view.addEventListener('pointermove',e=>{
    if(!fingers.has(e.pointerId))return;
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(gesture){
      e.stopImmediatePropagation();
      if(fingers.size===2){
        const p=pinchInfo(fingers);zoom(gesture.scale*p.d/gesture.d,measure(p.x).x,gesture.anchor);
      }
    }else if(start.pan){
      const dx=e.clientX-start.x,dy=e.clientY-start.y;
      if(!blockTap&&Math.hypot(dx,dy)<6)return;
      blockTap=true;view.scrollLeft=start.left-dx;
      if(!drum)view.scrollTop=start.top-dy;
    }
  },true);
  function finish(e){
    if(!fingers.delete(e.pointerId))return;
    if(gesture)e.stopImmediatePropagation();
    if(!fingers.size){gesture=null;start=null;}
  }
  view.addEventListener('pointerup',finish,true);
  view.addEventListener('pointercancel',finish,true);
  view.addEventListener('lostpointercapture',e=>{if(e.target===view)finish(e);},true);
  view.addEventListener('click',e=>{
    if(blockTap&&(e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents)){e.preventDefault();e.stopImmediatePropagation();}
  },true);
}
setupTimeZoom(arrangementRoot,false);
setupTimeZoom($('.drum-scroll'),true);
function arrangementPoint(e){
  const rows=[...arrangementRoot.querySelectorAll('.arrangement-row')],plots=rows.map(r=>r.querySelector('.arrangement-plot').getBoundingClientRect());
  if(!plots.length)return null;
  const inside=plots.findIndex(p=>e.clientY>=p.top&&e.clientY<=p.bottom);const nearest=inside>=0?inside:plots.reduce((best,p,i)=>Math.abs(e.clientY-(p.top+p.bottom)/2)<Math.abs(e.clientY-(plots[best].top+plots[best].bottom)/2)?i:best,0);
  const p=plots[nearest];return {bar:clamp(Math.floor((e.clientX-p.left)/p.width*barCount),0,barCount-1),row:nearest};
}
arrangementRoot.addEventListener('pointerdown',e=>{
  if(e.target.closest('.arrangement-empty')||!rangeEditing()||e.button!==0||!e.target.closest('.arrangement-plot'))return;
  const point=arrangementPoint(e);if(!point)return;
  const track=arrTracks()[point.row],base=arrRange;
  const moving=base&&base.tracks.includes(track)&&point.bar*BAR>=base.start&&point.bar*BAR<base.end&&!e.shiftKey;
  arrGesture={pointer:e.pointerId,point,base,extend:e.shiftKey&&!!base,moving,dragged:false,x:e.clientX,y:e.clientY};
  arrangementRoot.setPointerCapture(e.pointerId);
  // Focus a non-editing surface so keyboard shortcuts work immediately.
  arrangementRoot.tabIndex=-1;arrangementRoot.focus({preventScroll:true});e.preventDefault();
});
arrangementRoot.addEventListener('pointermove',e=>{
  const g=arrGesture;if(!g||g.pointer!==e.pointerId)return;
  if(!g.dragged&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<5)return;g.dragged=true;
  const p=arrangementPoint(e);if(!p)return;
  if(g.moving){
    const width=g.base.end-g.base.start,start=clamp(g.base.start+(p.bar-g.point.bar)*BAR,0,limit()-width);
    arrPreview={...g.base,start,end:start+width};paintArrangementSelection();
  }else selectArrangement(g.point.bar,p.bar,arrTracks().slice(Math.min(g.point.row,p.row),Math.max(g.point.row,p.row)+1),g.point.row,p.row);
});
let lastArrangementTap=null;
arrangementRoot.addEventListener('pointerup',e=>{
  const g=arrGesture;if(!g||e.pointerId!==g.pointer)return;arrGesture=null;
  if(g.moving&&g.dragged){const delta=(arrPreview?.start??g.base.start)-g.base.start;arrPreview=null;moveArrangement(delta);}
  else if(!g.dragged){
    if(g.extend)extendRange(null,g.point);
    else {
      const track=arrTracks()[g.point.row],now=performance.now(),previous=lastArrangementTap;
      lastArrangementTap={track,bar:g.point.bar,time:now};
      if(previous&&previous.track===track&&previous.bar===g.point.bar&&now-previous.time<400){
        lastArrangementTap=null;if(track==='@drums')goToDrumBar(g.point.bar,true);else focusLayer(track,g.point.bar*BAR);
      }else selectArrangement(g.point.bar,g.point.bar,[track]);
    }
  }
  arrPreview=null;paintArrangementSelection();
});
arrangementRoot.addEventListener('pointercancel',()=>{if(arrGesture)arrRange=arrGesture.base;arrGesture=null;arrPreview=null;paintArrangementSelection();});
arrangementRoot.addEventListener('click',e=>{if(!e.target.closest('.arrangement-empty')&&rangeEditing()&&e.target.closest('.arrangement-plot')&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();}},true);

function renderArrangement(){
  const rows=$('#arrangementRows'),ruler=$('#arrangementBars'),span=limit();
  $('#arrangement').style.setProperty('--arr-bar',100/barCount+'%');
  $('#arrangement').classList.toggle('long-arrangement',barCount===16);
  if(ruler.children.length!==barCount){
    ruler.replaceChildren(...Array.from({length:barCount},(_,i)=>{const el=document.createElement('button');el.type='button';el.dataset.bar=i;el.textContent=i+1;el.title='Select bar '+(i+1)+' across every track';el.onclick=e=>{if(viewMode==='focused'){jumpToTick(i*BAR);return;}if(!rangeEditing())setWorkspaceView('overview');if(!arrMode)setArrangementMode(true);const a=e.shiftKey&&arrRange?(arrRange.anchor??arrRange.start/BAR):i;selectArrangement(a,i,arrTracks());};return el;}));
  }
  for(const b of ruler.children){
    b.title=viewMode==='focused'?'Show bar '+b.textContent+' in note editor':'Select bar '+b.textContent+' across every track';
    b.toggleAttribute('data-focused',viewMode==='focused'&&+b.dataset.bar===page);
  }
  for(const row of [...rows.children])if(!layers.some(l=>l.id===row.dataset.layer))row.remove();
  for(const [i,l] of layers.entries()){
    let row=[...rows.children].find(el=>el.dataset.layer===l.id);
    if(!row){
      row=document.createElement('div');row.className='arrangement-row';row.dataset.layer=l.id;
      const label=document.createElement('div');label.className='arrangement-label';
      const title=document.createElement('button');title.type='button';title.className='arrangement-title';
      title.append(document.createElement('strong'),document.createElement('small'));title.onclick=()=>{if(!$('#drumPanel').hidden)showDrums(false);switchLayer(l.id);showInstrument(true);setStatus('Selected '+l.name+' · use Edit notes to compose');};
      const mix=document.createElement('div');mix.className='arrangement-mix';
      for(const key of ['muted','solo']){
        const button=document.createElement('button');button.type='button';button.dataset.action=key;button.textContent=key==='muted'?'Mute':'Solo';
        button.onclick=()=>{l[key]=!l[key];refreshAudio();paintLayerGhosts();save();};mix.append(button);
      }
      const level=document.createElement('input');level.type='range';level.min=0;level.max=150;level.className='track-volume';level.setAttribute('aria-label','Volume for '+l.name);
      level.oninput=()=>{l.volume=+level.value;engineFor(l).setVolume(l.volume);if(l.id===activeLayerId){$('#layerVolume').value=l.volume;$('#layerVolumeValue').textContent=l.volume+'%';}save();};
      const value=document.createElement('output');value.className='track-level';
      const edit=document.createElement('button');edit.className='track-edit';edit.textContent='Edit notes';edit.onclick=()=>focusLayer(l.id,arrRange?.tracks.includes(l.id)?arrRange.start:page*BAR);
      mix.append(level,value,edit);label.append(title,mix);
      const plot=document.createElement('div');plot.className='arrangement-plot';
      const target=document.createElement('button');target.type='button';target.className='arrangement-target';
      const marks=document.createElement('span');marks.className='arrangement-notes';marks.setAttribute('aria-hidden','true');
      const empty=document.createElement('button');empty.onclick=()=>focusLayer(l.id,0);empty.className='arrangement-empty';empty.textContent='Add notes';const chords=document.createElement('span');chords.className='arrangement-chords';plot.append(target,marks,empty,chords);
      target.onclick=e=>{
        const rect=plot.getBoundingClientRect(),tick=e.detail===0?page*BAR:A.tickAt((e.clientX-rect.left)/rect.width,limit());
        if(viewMode==='focused'&&l.id===activeLayerId)jumpToTick(tick);
        else focusLayer(l.id,tick);
      };
      row.append(label,plot);rows.insertBefore(row,rows.children[i]||null);
    }
    if(rows.children[i]!==row)rows.insertBefore(row,rows.children[i]||null);
    row.style.setProperty('--track-color',l.color);row.classList.toggle('current',l.id===activeLayerId);row.classList.toggle('silent',!layerAudible(l));
    const title=row.querySelector('.arrangement-title'),plot=row.querySelector('.arrangement-plot');
    const panel=l.instrument==='atmosphere'?'atmosphereRegion':'grid';
    const expanded=l.id===activeLayerId&&(panel==='grid'?viewMode==='focused':!$('#atmosphereRegion').hidden);
    title.querySelector('strong').textContent=l.name;title.querySelector('small').textContent=P.soundName(l);
    title.setAttribute('aria-label','Edit '+l.name+' · '+P.soundName(l));title.setAttribute('aria-controls',panel);title.setAttribute('aria-expanded',expanded);
    for(const button of row.querySelectorAll('[data-action]')){const key=button.dataset.action;button.setAttribute('aria-pressed',l[key]);button.setAttribute('aria-label',(key==='muted'?'Mute ':'Solo ')+l.name);}
    const level=row.querySelector('.track-volume');level.value=l.volume;level.setAttribute('aria-label','Volume for '+l.name);row.querySelector('.track-level').textContent=l.volume+'%';row.querySelector('.track-edit').textContent=l.instrument==='atmosphere'?'Edit placement':'Edit notes';
    const source=l.id===activeLayerId?notes:l.notes,events=A.project(source,span),ambient=l.instrument==='atmosphere',signature=JSON.stringify([ambient,events]);
    row.classList.toggle('ambient',ambient);row.querySelector('.arrangement-empty').textContent=ambient?'Choose bars':'Add notes';
    const target=plot.querySelector('.arrangement-target');
    target.setAttribute('aria-label','Edit '+l.name+' timeline · '+events.length+(ambient?' visible clips':' visible notes'));
    target.setAttribute('aria-controls',panel);target.setAttribute('aria-expanded',expanded);
    row.querySelector('.arrangement-empty').hidden=events.length>0;
    if(plot.dataset.signature!==signature){
      plot.dataset.signature=signature;const fragment=document.createDocumentFragment();
      for(const n of events){const mark=document.createElement('span');mark.className='arrangement-note'+(ambient?' atmosphere-clip':'');mark.style.left=n.x+'%';mark.style.width=n.width+'%';mark.style.top=(ambient?50:n.y)+'%';mark.style.opacity=.45+.55*n.vel/127;fragment.append(mark);}
      row.querySelector('.arrangement-notes').replaceChildren(fragment);
      row.querySelector('.arrangement-chords').replaceChildren(...(ambient?[]:A.chordRegions(source,span)).map(g=>{
        const button=document.createElement('button');button.type='button';button.className='arrangement-chord';button.dataset.tick=g.tick;
        button.style.left=g.x+'%';button.style.width=g.width+'%';
        button.setAttribute('aria-label','Shape chord in '+l.name+' · bar '+(Math.floor(g.tick/BAR)+1)+' · step '+(g.tick%BAR+1)+' · '+g.count+' notes');
        button.title='Shape chord · '+g.count+' notes';button.setAttribute('aria-controls','voicingPanel');button.onclick=e=>{
          if(viewMode==='focused'&&l.id===activeLayerId){
            const rect=plot.getBoundingClientRect();
            jumpToTick(e.detail===0?g.tick:A.tickAt((e.clientX-rect.left)/rect.width,limit()));
          }else openChord(l.id,g.tick);
        };
        return button;
      }));
    }
  }
  for(const chord of rows.querySelectorAll('.arrangement-chord')){
    const focus=viewMode==='focused'&&chord.closest('.arrangement-row').dataset.layer===activeLayerId;
    chord.title=focus?'Show in note editor':'Shape chord';
    chord.setAttribute('aria-controls',focus?'grid':'voicingPanel');
    chord.setAttribute('aria-label',chord.getAttribute('aria-label').replace(/^(Shape chord|Show notes)/,focus?'Show notes':'Shape chord'));
  }
  $('#detailName').textContent=activeLayer().name;renderAtmosphereBars();markChordSelection();paintArrangementSelection();
}
function closePanels(){
  if(!$('#drumPanel').hidden)showDrums(false);
  if(!$('#mixPanel').hidden)showMix(false);
  $('#atmosphereRegion').hidden=true;
}
function setWorkspaceView(next){
  if(!$('#shortcutGuide').hidden)$('#arrKeys').click();
  arrRange=null;arrGesture=null;arrPreview=null;
  closePanels();
  stopPreview();const oldRow=ROW,oldTop=wrap.scrollTop,previous=viewMode;
  if(drag)finishDrag();if(groupGesture){const g=groupGesture;groupGesture=null;g.box?.remove();if(g.changed)commit(g.before,'Notes edited');}
  voicingOpen=false;voicing=null;$('#voicingExact').open=false;
  viewMode=next;$('#editor').dataset.view=next;ROW=next==='focused'?20:25;grid.style.setProperty('--row-height',ROW+'px');
  $('#detailHeader').hidden=next!=='focused';$('#arrangementView').setAttribute('aria-pressed',next==='overview');$('#pianoView').setAttribute('aria-pressed',next==='piano');
  if(next==='overview'){
    groupClear();selectNote(null);clearPreview(false);pasteArmed=false;$('#paste').setAttribute('aria-pressed','false');$('#paste').classList.remove('active');
    setStatus('Click a bar number to select all layers');
  }else{
    stepPx=zoomManual?clamp(stepPx,fitStep(),Math.max(96,fitStep())):defaultStep();
    setGridSize();wrap.scrollTop=previous==='overview'?ROW*(MAX-A.focusPitch(notes,page*BAR,limit())):oldTop/oldRow*ROW;
    if(previous==='overview')changePage(page,true);
    setStatus(defaultMessage());
  }
  renderArrangement();refreshVoicing();
}
function focusLayer(layerId,tick){
  if(playing)$('#follow').checked=false;
  switchLayer(layerId);if(instrument==='atmosphere'){setWorkspaceView('overview');$('#atmosphereRegion').hidden=false;renderArrangement();showInstrument(true);$('#arrangementRows .current')?.scrollIntoView({block:'nearest'});setStatus('Select bars below to place the sound');return;}setWorkspaceView('focused');changePage(Math.floor(tick/BAR),true);editTick=tick;
  refreshVoicing(true);
  wrap.scrollTop=ROW*(MAX-A.focusPitch(notes,tick,limit()));
  if(!notes.some(n=>n.start<limit())){setTool('draw');setStatus('Click to add a note · drag its edge to change how long it plays');}
  else setStatus('Select or Draw notes · scroll for more octaves');
  const row=[...$('#arrangementRows').children].find(r=>r.dataset.layer===layerId);row?.scrollIntoView({block:'nearest',inline:'nearest'});
  wrap.focus({preventScroll:true});
}
$('#arrangementView').onclick=()=>setWorkspaceView('overview');
$('#pianoView').onclick=()=>setWorkspaceView('piano');
$('#collapseEditor').onclick=()=>{setWorkspaceView('overview');const row=[...$('#arrangementRows').children].find(r=>r.dataset.layer===activeLayerId);row?.querySelector('.arrangement-target').focus();};


/* Chords are direct entry points on the arrangement, not a separate editing mode. */
function markChordSelection(){
  $('#editor').classList.toggle('chord-open',voicingOpen&&!!voicing);
  document.querySelectorAll('.arrangement-chord').forEach(b=>{
    const selected=voicingOpen&&voicing?.layer===b.closest('.arrangement-row').dataset.layer&&voicing.tick===+b.dataset.tick;
    b.setAttribute('aria-pressed',!!selected);b.classList.toggle('selected-chord',!!selected);
  });
}
function openChord(layerId,tick){
  if(voicingOpen&&voicing?.layer===layerId&&voicing.tick===tick)return;
  switchLayer(layerId);setWorkspaceView('overview');editTick=tick;page=Math.floor(tick/BAR);
  const g=A.voicings(notes,limit()).find(o=>o.tick===tick);if(!g)return;
  voicingOpen=true;startVoicing(g);refreshVoicing();markChordSelection();
  $('#voicingPanel').scrollIntoView({block:'nearest'});setStatus('Shape this chord or open its notes');
}
function closeChord(){
  stopPreview();voicingOpen=false;voicing=null;$('#voicingExact').open=false;refreshVoicing();markChordSelection();
}

function startVoicing(g){
  const original=M.snapshot(g.events);
  voicing={layer:activeLayerId,tick:g.tick,original,draft:M.snapshot(original),selected:original[0].id};
}
function voicingDirty(){return voicing&&JSON.stringify(voicing.original)!==JSON.stringify(voicing.draft);}
function refreshVoicing(preferContext=false){
  const groups=instrument==='atmosphere'?[]:A.voicings(notes,limit()),toggle=$('#voicingToggle'),panel=$('#voicingPanel');
  toggle.hidden=viewMode!=='focused'||!groups.length;
  if(viewMode==='piano'||!groups.length||!voicingOpen){panel.hidden=true;toggle.setAttribute('aria-expanded','false');if(!groups.length){voicingOpen=false;voicing=null;}markChordSelection();return;}
  const byTick=groups.find(g=>g.tick===voicing?.tick);
  const inContext=A.voicingAt(groups,editTick);
  if(viewMode==='overview'&&voicing&&!byTick){closeChord();return;}
  if(!voicing||voicing.layer!==activeLayerId||(preferContext&&inContext&&inContext.tick!==voicing.tick)||!byTick||
      JSON.stringify(byTick.events)!==JSON.stringify(voicing.original)){
    startVoicing((preferContext&&inContext)||byTick||inContext||groups[0]);
  }
  panel.hidden=false;toggle.setAttribute('aria-expanded','true');
  const select=$('#voicingTime'),signature=groups.map(g=>g.tick+':'+g.events.length).join(',');
  if(select.dataset.signature!==signature){
    select.dataset.signature=signature;
    select.replaceChildren(...groups.map(g=>new Option('Bar '+(Math.floor(g.tick/BAR)+1)+' · step '+(g.tick%BAR+1)+' · '+g.events.length+' notes',g.tick)));
  }
  select.value=voicing.tick;renderVoicing();markChordSelection();
}
function renderVoicing(){
  if(!voicing)return;
  const {original,draft}=voicing,selectedTone=draft.find(n=>n.id===voicing.selected);
  const dirty=!!voicingDirty();
  $('#voicingPanel').style.setProperty('--active-layer',activeLayer().color);
  $('#voicingTitle').textContent=activeLayer().name+' · chord';
  const staggered=new Set(original.map(n=>n.start)).size>1;
  $('#voicingContext').textContent='Bar '+(Math.floor(voicing.tick/BAR)+1)+' · '+draft.length+' notes'+(staggered?' · overlapping starts':'');
  const {low,high}=A.pitchRange(draft,12),diagram=$('#chordDiagram'),maxLen=Math.max(...draft.map(n=>n.len));
  diagram.replaceChildren(...draft.slice().sort((a,b)=>a.m-b.m).map(n=>{
    const line=document.createElement('span');line.className='chord-tone';line.style.top=(8+84*(high-n.m)/(high-low))+'%';line.style.width=(86*n.len/maxLen)+'%';line.title=noteName(n.m);line.classList.toggle('tone-selected',n.id===voicing.selected&&$('#voicingExact').open);return line;
  }));
  diagram.setAttribute('aria-label','Current pitches: '+draft.map(n=>noteName(n.m)).join(', '));
  for(const [key,kind] of [['shapeSpread','spread'],['shapeClose','close'],['shapeDepth','depth']]){
    const available=!!A.shapeVoicing(notes,original,draft,limit(),kind,undefined,defaultVelocity);
    $('#'+key).disabled=!available;$('#'+key).title=available?'':'No valid variation within the pitch range';
  }
  $('#editChordNotes').disabled=dirty;
  $('#editChordNotes').title=dirty?'Keep or discard changes first':'Open the precise note editor';
  $('#hearDraft').textContent=dirty?'▶︎ Listen to changes':'▶︎ Listen';
  $('#undoChord').disabled=!history.length||dirty;
  $('#hearOriginal').hidden=!dirty;
  const chips=$('#voicingNotes');chips.replaceChildren(...draft.slice().sort((a,b)=>a.m-b.m).map(n=>{
    const b=document.createElement('button');b.type='button';b.textContent=noteName(n.m);b.setAttribute('aria-pressed',n.id===voicing.selected);b.title='Select '+noteName(n.m);
    b.onclick=()=>{voicing.selected=n.id;renderVoicing();previewVoicing([n]);[...chips.children].find(c=>c.textContent===noteName(n.m))?.focus();};return b;
  }));
  for(const [key,delta] of [['pitchDown',-1],['pitchUp',1],['octaveDown',-12],['octaveUp',12]]){
    const test=selectedTone&&draft.map(n=>n.id===selectedTone.id?{...n,m:n.m+delta}:n);
    $('#'+key).disabled=!test||!A.voicingEdit(notes,original,test,limit());
  }
  $('#removeTone').disabled=!selectedTone||draft.length<=1;
  const candidate=$('#candidatePitch'),previous=+candidate.value;
  const available=[];
  for(let m=MIN;m<=MAX;m++){
    const n={m,...A.voicingTiming(original),vel:defaultVelocity,id:'__candidate'};
    if(A.voicingEdit(notes,original,[...draft,n],limit()))available.push(m);
  }
  const key=available.join(',');
  if(candidate.dataset.signature!==key){
    candidate.dataset.signature=key;candidate.replaceChildren(...available.map(m=>new Option(noteName(m),m)));
    if(available.includes(previous))candidate.value=previous;
    else if(available.length){const target=Math.max(...draft.map(n=>n.m))+2;candidate.value=available.reduce((a,b)=>Math.abs(b-target)<Math.abs(a-target)?b:a);}
  }
  candidate.disabled=!available.length;$('#hearCandidate').disabled=!available.length;$('#addTone').disabled=!available.length;
  $('#applyVoicing').disabled=!voicingDirty()||!A.voicingEdit(notes,original,draft,limit());$('#resetVoicing').disabled=!voicingDirty();
  $('#voicingStatus').textContent=dirty?'Preview only · keep changes to update your composition.':staggered?'These notes overlap. Shaping keeps their original timing.':'Try a variation and listen before changing your composition.';
}
async function previewVoicing(events){
  if(playing)stop();else stopPreview();
  const token=++previewRun,layer=activeLayerId;
  if(muted){$('#voicingStatus').textContent='Sound is off. Turn on Sound at the top to listen.';setStatus('Sound is off');return;}
  const status=$('#voicingStatus');
  status.textContent='Starting preview…';
  try{
    if(!previewSynth)previewSynth=new FeltSynth(params,bpm,instrument,activeLayer().envelope);
    const engine=previewSynth;engine.instrument=instrument;engine.sample=activeLayer().sample;engine.settings(params,bpm);engine.setEnvelope(activeLayer().envelope);engine.setVolume(75);engine.setMuted(false);
    const ac=await resumeEngine(engine);
    if(token!==previewRun||layer!==activeLayerId||muted)return;
    if(ac.state!=='running')throw new Error('Audio context not running');
    const t=ac.currentTime+.05;previewUntil=t+2;
    for(const n of events)engine.voice(n.m,t,1.05,n.vel);
    status.textContent='Listening to preview · your mix is unchanged.';
    setStatus('Chord preview playing');
    setTimeout(()=>{if(token===previewRun&&voicingOpen&&voicing){status.textContent=voicingDirty()?'Preview only · keep changes to update your composition.':'Try a variation and listen before changing your composition.';setStatus('Preview finished');}},1800);
  }catch(error){if(token===previewRun){status.textContent='Could not start audio. Check Sound on and try Listen again.';setStatus('Preview audio unavailable');}}
}
function candidateTone(){return {id:id(),m:+$('#candidatePitch').value,...A.voicingTiming(voicing.original),vel:defaultVelocity};}
function stageVoicing(next,selection){
  if(!A.voicingEdit(notes,voicing.original,next,limit()))return;
  voicing.draft=next;voicing.selected=selection;renderVoicing();previewVoicing(next);
}
$('#voicingToggle').onclick=()=>{
  if(voicingOpen){closeChord();return;}
  voicingOpen=true;refreshVoicing(true);
};
$('#closeVoicing').onclick=closeChord;
$('#editChordNotes').onclick=()=>{if(voicing&&!voicingDirty())focusLayer(voicing.layer,voicing.tick);};
$('#shapeExact').onclick=()=>{$('#voicingExact').open=true;renderVoicing();$('#voicingNotes button')?.focus();};
$('#voicingExact').ontoggle=()=>{if(voicingOpen&&voicing)renderVoicing();};
$('#undoChord').onclick=()=>{if(!voicingDirty())undo();};
for(const [key,kind] of [['shapeSpread','spread'],['shapeClose','close'],['shapeDepth','depth']]){
  $('#'+key).onclick=()=>{
    const next=A.shapeVoicing(notes,voicing.original,voicing.draft,limit(),kind,id,defaultVelocity);
    if(next)stageVoicing(next,voicing.selected);
  };
}
$('#voicingTime').onchange=e=>{
  const g=A.voicings(notes,limit()).find(x=>x.tick===+e.target.value);if(!g)return;
  stopPreview();startVoicing(g);renderVoicing();markChordSelection();if(viewMode==='focused'){wrap.scrollLeft=g.tick*stepPx;wrap.scrollTop=ROW*(MAX-A.focusPitch(notes,g.tick,limit()));}
};
for(const [key,delta] of [['pitchDown',-1],['pitchUp',1],['octaveDown',-12],['octaveUp',12]]){
  $('#'+key).onclick=()=>stageVoicing(voicing.draft.map(n=>n.id===voicing.selected?{...n,m:n.m+delta}:n),voicing.selected);
}
$('#removeTone').onclick=()=>{const next=voicing.draft.filter(n=>n.id!==voicing.selected);stageVoicing(next,next[0]?.id);};
$('#hearOriginal').onclick=()=>previewVoicing(voicing.original);
$('#hearDraft').onclick=()=>previewVoicing(voicing.draft);
$('#hearCandidate').onclick=()=>previewVoicing([...voicing.draft,candidateTone()]);
$('#addTone').onclick=()=>{const n=candidateTone();stageVoicing([...voicing.draft,n],n.id);};
$('#resetVoicing').onclick=()=>{voicing.draft=M.snapshot(voicing.original);voicing.selected=voicing.draft[0].id;renderVoicing();previewVoicing(voicing.draft);};
$('#applyVoicing').onclick=()=>{
  const next=A.voicingEdit(notes,voicing.original,voicing.draft,limit());
  if(!next){refreshVoicing();setStatus('Chord changed in the timeline. Select it again.');return;}
  groupClear();selected=null;replaceNotes(next,'Chord updated · Undo restores the original');refreshVoicing();
};

/* Drum samples and user-authored rhythm grid. */
const drumGains={kick:.85,snare:.72,hat:.45,open:.35};
async function getDrumKit(kit){
  if(!kitCache.has(kit)){
    const load=Promise.all(D.voices.map(async voice=>{
      if(kit==='legacy'){
        const res=await fetch('samples/'+voice+'.wav?v=120');if(!res.ok)throw Error('Legacy sample unavailable');
        const bytes=await res.arrayBuffer(),buffer=await audioContext.decodeAudioData(bytes.slice(0));return [voice,{buffer,bytes}];
      }
      const buffer=FeltPercussion.buffer(audioContext,kit,voice);return [voice,{buffer,bytes:R.wav(buffer)}];
    })).then(Object.fromEntries).catch(e=>{kitCache.delete(kit);throw e;});
    kitCache.set(kit,load);
  }
  return kitCache.get(kit);
}
async function ensureDrumSamples(){
  const kit=drums.kit,entries=await getDrumKit(kit);
  const buffers=Object.fromEntries(D.voices.map(v=>[v,entries[v].buffer]));
  if(drums.kit===kit){drumSamples=buffers;drumKitLoaded=kit;for(const v of D.voices)drumFiles[v]=entries[v].bytes;}
  return buffers;
}
function setDrumKit(kit,remember=true){
  if(kit===drums.kit)return;
  if(remember)drumHistory.push(D.load(drums));
  stop();drums.kit=kit;drumSamples=null;drumKitLoaded=null;
  renderDrums();save();
}
function playDrum(ac,bus,samples,voice,time,velocity,sources,level=1){
  const source=ac.createBufferSource(),gain=ac.createGain();source.buffer=samples[voice];gain.gain.value=drumGains[voice]*velocity/127*level;source.connect(gain).connect(bus);
  if(sources){sources.add(source);source.onended=()=>{sources.delete(source);source.disconnect();gain.disconnect();};}
  source.start(time);return source;
}
async function previewDrum(voice,velocity){
  if(muted){$('#drumStatus').textContent='Turn Sound on to audition drums.';return;}
  try{await resumeEngine(synth);const samples=await ensureDrumSamples();if(muted||playing)return;
    stopFinished();const bus=audioContext.createGain();bus.gain.value=.65;bus.connect(output);
    const src=playDrum(audioContext,bus,samples,voice,audioContext.currentTime,velocity,drumSources);src.onended=()=>{drumSources.delete(src);src.disconnect();bus.disconnect();};
    $('#drumStatus').textContent='';
  }catch(e){$('#drumStatus').textContent='Could not load drum sounds. Check your connection and try again.';}
}
let drumPage=0,lastDrumTick=-1,drumHistory=[];
function drumMini(bar){
  const mini=document.createElement('span');mini.className='drum-mini';mini.setAttribute('aria-hidden','true');
  for(const voice of D.voices)for(let i=0;i<BAR;i++){const cell=document.createElement('i');if(drums.hits[voice][bar*BAR+i])cell.className='hit';mini.append(cell);}
  return mini;
}
const drumBarCount=bar=>D.voices.reduce((n,v)=>n+drums.hits[v].slice(bar*BAR,(bar+1)*BAR).filter(Boolean).length,0);
function goToDrumBar(bar,open=false){
  drumPage=clamp(bar,0,barCount-1);
  if(open&&$('#drumPanel').hidden){showDrums(true);return;}
  renderDrums();scrollToDrumBar();
}
function scrollToDrumBar(){
  const scroller=$('.drum-scroll'),head=$('#drumGrid').querySelector('[data-bar="'+drumPage+'"]');
  if(head){const rect=scroller.getBoundingClientRect(),label=$('#drumGrid .drum-voice')?.offsetWidth||76;scroller.scrollLeft+=head.getBoundingClientRect().left-rect.left-label-2;}
}
function renderDrumArrangement(count){
  const row=$('#drumArrangement'),plot=$('#drumArrangementPlot'),opened=!$('#drumPanel').hidden;
  row.classList.toggle('silent',!drumAudible());if($('#drumKitName').textContent!==FeltPercussion.names[drums.kit])$('#drumKitName').textContent=FeltPercussion.names[drums.kit];$('#drumEditButton').textContent=opened?'Collapse':'Edit rhythm';$('#drumCollection').hidden=drums.kit!=='tabla';$('#legacyRhythmNotice').hidden=drums.kit!=='legacy';$('#drumTrackVolume').value=drums.volume;$('#drumTrackValue').textContent=drums.volume+'%';$('#drumTrackMute').setAttribute('aria-pressed',drums.muted);$('#drumTrackSolo').setAttribute('aria-pressed',drums.solo);$('#drumArrangementCount').textContent=count?count+' hits':'No hits';
  $('#openDrumArrangement').setAttribute('aria-expanded',opened);
  plot.style.setProperty('--bars',barCount);
  const signature=JSON.stringify([barCount,...D.voices.map(v=>drums.hits[v].slice(0,limit()))]);
  if(plot.dataset.signature!==signature){
    plot.dataset.signature=signature;plot.replaceChildren(...Array.from({length:barCount},(_,i)=>{
      const b=document.createElement('button');b.className='drum-arrangement-bar';b.dataset.bar=i;
      b.setAttribute('aria-label','Edit drums · bar '+(i+1)+' · '+drumBarCount(i)+' hits');b.title=b.getAttribute('aria-label');b.append(drumMini(i));b.onclick=()=>goToDrumBar(i,true);return b;
    }));
  }
  for(const b of plot.querySelectorAll('.drum-arrangement-bar'))b.setAttribute('aria-current',opened&&+b.dataset.bar===drumPage);paintArrangementSelection();
}
function syncDrumSummary(){
  if(!$('#drumCount'))return;
  const count=D.voices.reduce((n,v)=>n+drums.hits[v].slice(0,limit()).filter(Boolean).length,0);
  $('#drumCount').textContent=count?'· '+count:'';
  if(drumPage>=barCount)drumPage=barCount-1;
  renderDrumArrangement(count);
}
function drumChange(next){
  drumHistory.push(D.load(drums));if(drumHistory.length>30)drumHistory.shift();
  drums=next;refreshAudio();renderDrums();save();
}
function renderDrums(){
  drumPage=Math.min(drumPage,barCount-1);$('#drumSoundName').textContent=FeltPercussion.names[drums.kit];$('#legacyDrums').hidden=drums.kit!=='legacy';
  const tabs=$('#drumBars'),scroller=$('.drum-scroll'),previousScroll=scroller.scrollLeft;
  tabs.style.setProperty('--bars',barCount);tabs.classList.toggle('long-bars',barCount===16);tabs.replaceChildren(...Array.from({length:barCount},(_,i)=>{
    const b=document.createElement('button');b.type='button';b.dataset.bar=i;
    const num=document.createElement('span');num.textContent=i+1;b.append(num,drumMini(i));
    b.setAttribute('aria-label','Drum bar '+(i+1)+' · '+drumBarCount(i)+' hits');b.setAttribute('aria-current',i===drumPage);
    b.onclick=()=>{goToDrumBar(i);tabs.querySelector('[data-bar="'+i+'"]')?.focus({preventScroll:true});};return b;
  }));
  const grid=$('#drumGrid');grid.style.setProperty('--steps',limit());const fragment=document.createDocumentFragment();
  const corner=document.createElement('span');corner.className='drum-corner';fragment.append(corner);
  for(let i=0;i<barCount;i++){
    const head=document.createElement('span');head.className='drum-bar-head'+(i===drumPage?' selected-bar':'');head.textContent='Bar '+(i+1);head.dataset.bar=i;head.dataset.number=i+1;fragment.append(head);
  }
  for(const voice of D.voices){
    const preview=document.createElement('button');preview.className='drum-voice';preview.textContent=FeltPercussion.label(drums.kit,voice)+' ▷';preview.title=FeltPercussion.hint(drums.kit,voice);preview.onclick=()=>previewDrum(voice,+$('#drumVelocity').value);fragment.append(preview);
    for(let tick=0;tick<limit();tick++){
      const i=tick%BAR,bar=Math.floor(tick/BAR),vel=drums.hits[voice][tick],b=document.createElement('button');
      b.className='drum-pad'+(i%4===0?' beat-start':'')+(i===0?' bar-start':'')+(Math.floor(i/4)%2?' alt-beat':'')+(bar===drumPage?' selected-bar':'');
      b.dataset.tick=tick;b.dataset.voice=voice;b.dataset.level=vel===0?'off':vel<80?'soft':vel<110?'normal':'accent';
      b.setAttribute('aria-pressed',vel>0);b.setAttribute('aria-label',FeltPercussion.label(drums.kit,voice)+' · bar '+(bar+1)+' · step '+(i+1)+(vel?' · velocity '+vel:' · off'));b.title=b.getAttribute('aria-label');
      b.onclick=()=>{drumPage=bar;const next=D.load(drums),velocity=+$('#drumVelocity').value;next.hits[voice][tick]=vel===velocity?0:velocity;drumChange(next);if(next.hits[voice][tick]&&!playing)previewDrum(voice,velocity);if(playing&&!drumSamples)ensureDrumSamples().catch(()=>$('#drumStatus').textContent='Drum sounds unavailable.');grid.querySelector('[data-voice="'+voice+'"][data-tick="'+tick+'"]')?.focus({preventScroll:true});};fragment.append(b);
    }
  }
  grid.replaceChildren(fragment);scroller.scrollLeft=previousScroll;
  $('#drumSelectedBar').textContent='Bar '+(drumPage+1);$('#drumRepeat').disabled=drumPage>=barCount-1;$('#drumClear').disabled=!drumBarCount(drumPage);
  $('#drumRepeat').title='Repeat bar '+(drumPage+1)+' through the following bars';$('#drumClear').title='Clear hits in bar '+(drumPage+1);
  $('#drumUndo').disabled=!drumHistory.length;
  $('#drumMute').setAttribute('aria-pressed',drums.muted);$('#drumSolo').setAttribute('aria-pressed',drums.solo);
  $('#drumVolume').value=drums.volume;$('#drumVolumeValue').textContent=drums.volume+'%';$('#drumSwing').value=drums.swing;$('#drumSwingValue').textContent=drums.swing+'%';
  lastDrumTick=-1;syncDrumSummary();if(lastVisual&&playing)updateDrumPlayhead(lastVisual.tick);
}
function updateDrumPlayhead(tick){
  if(tick===lastDrumTick||$('#drumPanel').hidden)return;lastDrumTick=tick;
  $('#drumGrid').querySelectorAll('.current-step').forEach(b=>b.classList.remove('current-step'));
  $('#drumGrid').querySelectorAll('.drum-pad[data-tick="'+tick+'"]').forEach(b=>b.classList.add('current-step'));
  for(const b of $('#drumBars').children)b.classList.toggle('playing-bar',+b.dataset.bar===Math.floor(tick/BAR));
}
function clearDrumPlayhead(){lastDrumTick=-1;$('#drumGrid').querySelectorAll('.current-step').forEach(b=>b.classList.remove('current-step'));$('#drumBars').querySelectorAll('.playing-bar').forEach(b=>b.classList.remove('playing-bar'));}
function showDrums(open){
  if(open){stopWander();setWorkspaceView('overview');showInstrument(true);setStatus('Click a square to add a hit · click again to remove it');}
  $('#drumInspector').hidden=!open;
  $('.instrument-body').hidden=open;
  $('#layerOptions').hidden=open;
  $('#pianoView').disabled=open||instrument==='atmosphere';
  $('#example').disabled=open||instrument==='atmosphere';
  $('#drumArrangement').classList.toggle('kit-active',open);
  if(!open)setStatus('Click a layer name to edit it.');
  $('#drumPanel').hidden=!open;$('#drumToggle').setAttribute('aria-expanded',open);if(open){renderDrums();scrollToDrumBar();$('#drumArrangement').scrollIntoView({block:'nearest'});if(playing)ensureDrumSamples().catch(()=>$('#drumStatus').textContent='Drum sounds unavailable.');}else syncDrumSummary();}
$('#openDrumArrangement').onclick=()=>showDrums($('#drumPanel').hidden);
$('#drumToggle').onclick=()=>showDrums($('#drumPanel').hidden);$('#drumClose').onclick=()=>showDrums(false);
$('#drumRepeat').onclick=()=>{if(D.voices.some(v=>drums.hits[v].slice((drumPage+1)*BAR,limit()).some(Boolean))&&!confirm('Replace the drum hits in following bars?'))return;drumChange(D.repeat(drums,drumPage,barCount));};
$('#drumClear').onclick=()=>drumChange(D.clear(drums,drumPage));
$('#drumUndo').onclick=()=>{if(!drumHistory.length)return;const restored=drumHistory.pop();setDrumKit(restored.kit,false);drums.hits=restored.hits;renderDrums();save();};
$('#drumMute').onclick=()=>{drums.muted=!drums.muted;refreshAudio();renderDrums();save();};
$('#drumSolo').onclick=()=>{drums.solo=!drums.solo;refreshAudio();renderDrums();save();};
$('#drumVolume').oninput=e=>{drums.volume=+e.target.value;$('#drumVolumeValue').textContent=drums.volume+'%';refreshAudio();save();};
$('#drumSwing').oninput=e=>{drums.swing=+e.target.value;$('#drumSwingValue').textContent=drums.swing+'%';save();};

/* Portable backups and project exchange; everything stays in the browser. */
const BACKUP_STORAGE=STORAGE+'-before-open';
function snapshotProject(){
  syncLayer();return X.snapshot({name:trackName,finish:finishMode,bpm,root,mode,barCount,layers,activeLayerId,drums});
}
function downloadBlob(blob,name){
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);return name;
}
function downloadFelt(project,suffix=''){
  return downloadBlob(new Blob([X.json(project)],{type:'application/json'}),X.basename(project.name)+suffix+'.felt');
}
const projectDialog=$('#projectDialog');let pendingOpen=null,fileRun=0,projectAction='open';
function showProjectDialog(action){
  stopPreview();projectAction=action;const fresh=action==='new';
  pendingOpen=fresh?X.newProject(id,scales):null;fileRun++;$('#projectFile').value='';$('#projectInfo').textContent='';
  $('#projectTitle').textContent=fresh?'Start a new project?':'Open a project.';
  $('#projectDescription').textContent=fresh?'Clear every layer, note, atmosphere, drum hit, track name and mix setting. Felt keeps your current project as the most recent local backup. Download it now if you want to keep it permanently.':'Select a .felt file to continue a project. Opening it will replace the workspace; download your current project first if you want to keep it.';
  $('#projectFile').hidden=fresh;$('#confirmProject').disabled=!fresh;$('#confirmProject').textContent=fresh?'Start new project':'Open selected project';
  try{$('#previousProject').hidden=!localStorage.getItem(BACKUP_STORAGE);}catch(e){$('#previousProject').hidden=true;}
  projectDialog.showModal();
}
$('#newProject').onclick=()=>showProjectDialog('new');
$('#openProject').onclick=()=>showProjectDialog('open');
$('#projectFile').onchange=async()=>{
  if(projectAction!=='open')return;
  const token=++fileRun,file=$('#projectFile').files[0];pendingOpen=null;$('#confirmProject').disabled=true;$('#projectInfo').textContent='';if(!file)return;
  try{
    if(file.size>8_000_000)throw new Error('This project file is too large.');
    const parsed=X.restore(await file.text(),id,scales);if(token!==fileRun)return;
    pendingOpen=parsed;const count=parsed.layers.reduce((n,l)=>n+l.notes.length,0),hits=D.voices.reduce((n,v)=>n+parsed.drums.hits[v].filter(Boolean).length,0);
    $('#projectInfo').textContent=(parsed.name||'Untitled project')+' · '+parsed.bpm+' BPM · '+parsed.barCount+' bars · '+parsed.layers.length+' instrument layers · '+count+' notes · '+hits+' drum hits';
    $('#confirmProject').disabled=false;
  }catch(e){if(token===fileRun)$('#projectInfo').textContent=e.message||'Could not read project.';}
};
$('#backupProject').onclick=()=>downloadFelt(snapshotProject());
$('#previousProject').onclick=()=>{
  try{const raw=localStorage.getItem(BACKUP_STORAGE);if(!raw)throw new Error('No previous backup found.');const p=JSON.parse(raw);downloadFelt(p,' - previous');}
  catch(e){$('#projectInfo').textContent='Could not retrieve previous backup.';}
};
$('#closeProject').onclick=$('#cancelProject').onclick=()=>projectDialog.close();
projectDialog.onclose=()=>{fileRun++;pendingOpen=null;};
$('#confirmProject').onclick=()=>{
  if(!pendingOpen)return;
  if(storageReadFailed){$('#projectInfo').textContent='Existing local storage is unreadable. Export your work and resolve local storage before replacing it.';return;}
  stop();stopWander();
  try{
    // Persist a recoverable previous state before replacing anything.
    localStorage.setItem(BACKUP_STORAGE,JSON.stringify(snapshotProject()));
    localStorage.setItem(STORAGE,JSON.stringify(X.snapshot(pendingOpen)));
    location.reload();
  }catch(e){$('#projectInfo').textContent='Could not store the replacement project safely. Your current workspace has not been replaced. Download your backup and free browser storage.';}
};

/* Render with the shared Web Audio engines. Stems bypass the master compressor
   and use full per-layer levels, so muted and zero-level tracks remain useful. */
async function renderOffline(project,plan,end,repeats,selectedLayers,voices,master=true){
  const ctor=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!ctor)throw new Error('Offline audio is unavailable in this browser.');
  let offlineKit=null;if(voices.length){await resumeEngine(synth);const entries=await getDrumKit(project.drums.kit||'legacy');offlineKit=Object.fromEntries(D.voices.map(v=>[v,entries[v].buffer]));}
  const ac=new ctor(2,plan.frames,plan.sampleRate),fade=ac.createGain(),dt=60/project.bpm/4;
  fade.connect(ac.destination);fade.gain.setValueAtTime(1,0);fade.gain.setValueAtTime(1,plan.seconds+1.7);fade.gain.linearRampToValueAtTime(0,plan.seconds+plan.tail);
  let output=fade;
  if(master){const comp=ac.createDynamicsCompressor();comp.threshold.value=-3;comp.knee.value=3;comp.ratio.value=12;comp.connect(fade);output=comp;}
  for(const layer of selectedLayers){
    const engine=new FeltSynth(layer.params,project.bpm,layer.instrument,layer.envelope,layer.sample);engine.setVolume(master?layer.volume:100);await engine.resume(ac,output);
    for(let r=0;r<repeats;r++)for(const n of layer.notes)if(n.start<end)engine.voice(n.m,(r*end+n.start)*dt,dt*(Math.min(n.len,end-n.start)-.12),n.vel);
  }
  if(voices.length){
    const bus=ac.createGain();bus.gain.value=master?project.drums.volume/100:1;bus.connect(output);
    for(let r=0;r<repeats;r++)for(let t=0;t<end;t++)for(const hit of D.hitsAt(project.drums,t))if(voices.includes(hit.voice))playDrum(ac,bus,offlineKit,hit.voice,(r*end+t)*dt+D.swingOffset(project.drums,t,dt),hit.velocity,null,master?(project.drums.levels?.[hit.voice]??100)/100:1);
  }
  return ac.startRendering();
}
function audibleTracks(project,end){
  const all=[...project.layers,project.drums],layers=project.layers.filter(l=>P.audible(l,all)&&l.volume>0&&l.notes.some(n=>n.start<end));
  const drums=P.audible(project.drums,all)&&project.drums.volume>0?D.voices.filter(v=>project.drums.hits[v].slice(0,end).some(Boolean)&&(project.drums.levels?.[v]??100)>0):[];
  return {layers,drums};
}
async function buildBundle(project,plan,onProgress){
  const end=project.barCount*BAR,m=X.manifest(project,plan);
  // Fetch and decode only the original isolated percussion samples Felt already uses.
  onProgress('Preparing the drum kit…');await resumeEngine(synth);const exportKit=await getDrumKit(project.drums.kit||'legacy');
  const entries=[{name:m.arrangementMidi,data:X.midi(project)},{name:m.projectFile,data:X.json(project)},{name:'Manifest.json',data:X.json(m)},{name:'START HERE.txt',data:X.instructions(m)}];
  for(const [i,l] of m.synth.entries())if(l.midi)entries.push({name:l.midi,data:X.midi(project,i)});
  entries.push({name:'MIDI/Drums.mid',data:X.midi(project,'drums')});
  for(const d of m.drums){entries.push({name:d.midi,data:X.midi(project,d.voice)},{name:d.sample,data:exportKit[d.voice].bytes});}
  const stems=[...m.synth.map((l,i)=>({track:l,layers:[project.layers[i]],voices:[]})),...m.drums.map(d=>({track:d,layers:[],voices:[d.voice]}))].filter(s=>s.track.stem);
  const total=stems.length+1;let done=0;
  for(const {track,layers,voices} of stems){
    onProgress('Rendering '+(++done)+'/'+total+' · '+track.name);const buffer=await renderOffline(project,plan,end,1,layers,voices,false);
    entries.push({name:track.stem,data:R.wav(buffer)});await new Promise(resolve=>setTimeout(resolve,0));
  }
  const audible=audibleTracks(project,end);
  onProgress('Rendering '+(++done)+'/'+total+' · reference mix');entries.push({name:m.referenceMix,data:R.wav((await renderFinished(project,plan,end,1,audible)).buffer)});
  onProgress('Packing your project…');await new Promise(resolve=>setTimeout(resolve,0));
  return new Blob(X.zipParts(entries),{type:'application/zip'});
}

/* Mix, MIDI and project exports share a single local download flow. */
const exportDialog=$('#exportDialog');let exporting=false,mp3Loading=null;
function loadMp3Encoder(){
  if(globalThis.lamejs?.Mp3Encoder)return Promise.resolve(globalThis.lamejs.Mp3Encoder);
  if(!mp3Loading)mp3Loading=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='vendor/lame.min.js?v=1.2.1';
    script.onload=()=>globalThis.lamejs?.Mp3Encoder?resolve(globalThis.lamejs.Mp3Encoder):reject(new Error('MP3 encoder did not initialize.'));
    script.onerror=()=>{script.remove();reject(new Error('Could not load MP3 encoder. Check your connection or export WAV.'));};
    document.head.append(script);
  }).catch(error=>{mp3Loading=null;throw error;});
  return mp3Loading;
}
function rememberTrackName(){trackName=$('#exportName').value.trim().slice(0,80);save();}
const formatNames={wav:'WAV',mp3:'MP3',bundle:'project bundle',midi:'MIDI',felt:'Felt project'};
const audioFormat=f=>f==='wav'||f==='mp3';
function exportPlan(){
  const info=$('#exportInfo'),format=$('#exportFormat').value;
  try{
    if(audioFormat(format)){const p=R.plan(loopEnd(),bpm,+$('#exportRepeats').value);info.textContent=p.seconds.toFixed(1)+' seconds + 2 s effect tail · '+(format==='mp3'?'192 kbps stereo MP3':'48 kHz stereo WAV');return p;}
    const p=R.plan(limit(),bpm,1);
    if(format==='bundle'){
      syncLayer();const count=layers.filter(l=>l.notes.some(n=>n.start<limit())).length+D.voices.filter(v=>drums.hits[v].slice(0,limit()).some(Boolean)).length;
      const mb=(p.frames*4*(count+1)+220000)/1e6;
      info.textContent=barCount+' bars at '+bpm+' BPM · '+count+' WAV stems + reference mix · approx. '+Math.ceil(mb)+' MB';
    }else if(format==='midi')info.textContent=barCount+' bars at '+bpm+' BPM · '+(layers.length+1)+' MIDI tracks (instruments + drums)';
    else info.textContent='All layers, sounds, drum hits and mix settings · includes hidden bars';
    return p;
  }catch(e){info.textContent=e.message;return null;}
}
function updateExportControls(){
  const legacy=layers.some(l=>l.instrument==='piano'&&l.notes.length)||drums.kit==='legacy'&&D.lastTick(drums,limit());
  $('#exportRightsWarning').hidden=!legacy;

  const format=$('#exportFormat').value;
  $('#confirmExport').textContent='Download '+formatNames[format];$('#exportRepeatField').hidden=!audioFormat(format);$('#exportFinishField').hidden=!audioFormat(format)&&format!=='bundle';$('#exportFinish').value=finishMode;$('#bundleContents').hidden=format!=='bundle';$('#encoderCredit').hidden=format!=='mp3';
  $('#exportDescription').textContent=audioFormat(format)?'Download the finished mix with your chosen balance and final loudness. Sound on/off only affects monitoring.':format==='bundle'?'Continue in a DAW with unmastered stems, editable notes, a finished reference mix and a Felt backup.':format==='midi'?'Editable notes, drum hits, swing and tempo. Assign sounds in your DAW.': 'Keep a complete editable backup of your work. Open the file in Felt later.';
  if(audioFormat(format)){
    const repeats=$('#exportRepeats');
    for(const option of repeats.options)option.disabled=R.duration(loopEnd(),bpm,+option.value)>180;
    if(repeats.selectedOptions[0]?.disabled)repeats.value=[...repeats.options].filter(o=>!o.disabled).at(-1)?.value||'1';
  }
  $('#confirmExport').disabled=!exportPlan()||exporting;
}
$('#exportAudio').onclick=()=>{stopPreview();$('#exportStatus').textContent='';$('#exportName').value=trackName;updateExportControls();exportDialog.showModal();};
$('#exportFormat').onchange=$('#exportRepeats').onchange=()=>{$('#exportStatus').textContent='';updateExportControls();};
$('#exportName').onchange=rememberTrackName;
$('#exportFinish').onchange=e=>{finishMode=F.normalize(e.target.value);save();updateExportControls();};
$('#closeExport').onclick=$('#cancelExport').onclick=()=>{if(!exporting)exportDialog.close();};
exportDialog.oncancel=e=>{if(exporting)e.preventDefault();};
$('#confirmExport').onclick=async()=>{
  if(exporting)return;const plan=exportPlan();if(!plan)return;rememberTrackName();stopWander();const project=snapshotProject(),format=$('#exportFormat').value,end=audioFormat(format)?loopEnd():limit(),repeat=audioFormat(format)?+$('#exportRepeats').value:1;
  const audible=audibleTracks(project,end);
  if(audioFormat(format)&&!audible.layers.length&&!audible.drums.length){$('#exportStatus').textContent='Add some audible notes or drum hits first.';return;}
  exporting=true;stop();for(const el of ['confirmExport','cancelExport','closeExport','exportRepeats','exportFormat','exportName','exportFinish'])$('#'+el).disabled=true;
  const progress=message=>{$('#exportStatus').textContent=message;};
  try{
    let name,blob;
    if(format==='felt'){name=downloadFelt(project);}
    else if(format==='midi'){name=downloadBlob(new Blob([X.midi(project)],{type:'audio/midi'}),X.basename(project.name)+'.mid');}
    else if(format==='bundle'){blob=await buildBundle(project,plan,progress);name=downloadBlob(blob,X.basename(project.name)+'.zip');}
    else{
      progress('Rendering and finishing your mix…');const {buffer}=await renderFinished(project,plan,end,repeat,audible);
      if(format==='mp3'){
        progress('Preparing MP3 encoder…');const Encoder=await loadMp3Encoder(),parts=await R.mp3(buffer,Encoder,p=>progress('Encoding MP3 · '+Math.round(p*100)+'%'));
        blob=new Blob(parts,{type:'audio/mpeg'});
      }else blob=new Blob([R.wav(buffer)],{type:'audio/wav'});
      name=downloadBlob(blob,R.filename(project.name,format,project.bpm,repeat));
    }
    progress(formatNames[format]+' ready · '+name);
  }catch(e){progress('Export failed. '+(e.message||'Try a shorter export.'));}
  finally{exporting=false;for(const el of ['confirmExport','cancelExport','closeExport','exportRepeats','exportFormat','exportName','exportFinish'])$('#'+el).disabled=false;updateExportControls();}
};

/* Mix workflow: adjust the live loop, then audition the exact offline finishing path. */
async function renderFinished(project,plan,end,repeat,audible,mode=project.finish){
  const buffer=await renderOffline(project,plan,end,repeat,audible.layers,audible.drums,true);
  const stats=F.finish(buffer,mode);return {buffer,stats};
}
const mixRows=new Map(),mixDrumRows=new Map(),meterFloats=new Float32Array(1024);
function mixRow(key,voice=false){
  const row=document.createElement('div');row.className='mix-row';row.dataset.mixKey=key;
  const name=document.createElement('strong'),level=document.createElement('input'),value=document.createElement('output'),meter=document.createElement('span');
  level.type='range';level.min='0';level.max='150';meter.className='mix-meter';meter.setAttribute('aria-hidden','true');meter.append(document.createElement('i'));
  const mute=document.createElement('button'),solo=document.createElement('button');mute.textContent='Mute';solo.textContent='Solo';
  const current=()=>key==='drums'?drums:layers.find(l=>l.id===key);
  level.oninput=()=>{
    if(voice){drums.levels[key]=+level.value;save();return;}
    const l=current();if(!l)return;l.volume=+level.value;refreshAudio();
    if(l===drums){$('#drumVolume').value=l.volume;$('#drumVolumeValue').textContent=l.volume+'%';}
    if(l===activeLayer()){$('#layerVolume').value=l.volume;$('#layerVolumeValue').textContent=l.volume+'%';}
    save();
  };
  mute.onclick=()=>{const l=current();if(!l)return;l.muted=!l.muted;refreshAudio();save();};
  solo.onclick=()=>{const l=current();if(!l)return;l.solo=!l.solo;refreshAudio();save();};
  row.append(name,level,value);if(!voice)row.append(meter,mute,solo);
  return {row,name,level,value,meter,mute,solo};
}
function refreshMixControls(){
  if($('#mixPanel').hidden)return;
  const items=[...layers.map(l=>({key:l.id,name:l.name,color:l.color,obj:l})),{key:'drums',name:'Drums',color:'#b1a795',obj:drums}];
  for(const [key,r] of mixRows)if(!items.some(l=>l.key===key)){r.row.remove();mixRows.delete(key);}
  for(const item of items){
    const {key,name,color,obj}=item;let r=mixRows.get(key);
    if(!r){r=mixRow(key);mixRows.set(key,r);$('#mixRows').append(r.row);}
    r.name.textContent=name;r.row.style.setProperty('--mix-color',color);r.level.value=obj.volume;r.value.textContent=obj.volume+'%';r.level.setAttribute('aria-label',name+' volume');
    r.level.setAttribute('aria-valuetext',obj.volume+' percent');r.mute.setAttribute('aria-label','Mute '+name);r.solo.setAttribute('aria-label','Solo '+name);
    r.mute.setAttribute('aria-pressed',obj.muted);r.solo.setAttribute('aria-pressed',obj.solo);r.row.classList.toggle('mix-silent',!P.audible(obj,[...layers,drums],muted));
  }
  for(const key of D.voices){
    let r=mixDrumRows.get(key);if(!r){r=mixRow(key,true);mixDrumRows.set(key,r);$('#mixDrumRows').append(r.row);}
    r.name.textContent=FeltPercussion.label(drums.kit,key);r.level.value=drums.levels[key];r.value.textContent=drums.levels[key]+'%';r.level.setAttribute('aria-label',FeltPercussion.label(drums.kit,key)+' volume');r.level.setAttribute('aria-valuetext',drums.levels[key]+' percent');
  }
  for(const btn of $('#finishModes').children)btn.setAttribute('aria-pressed',btn.dataset.finish===finishMode);
}
function showMix(open){
  if(open){setWorkspaceView('overview');setStatus('Adjust the balance, then compare the finished sound.');}
  $('#mixPanel').hidden=!open;$('#mixToggle').setAttribute('aria-expanded',open);if(open)refreshMixControls();else stopFinished();
}
function stopFinished(changed=false){
  const had=finishSource||finishBusy;finishRun++;finishBusy=false;finishKind=null;
  if(finishSource){const src=finishSource;finishSource=null;try{src.stop();}catch(e){}src.disconnect();}
  if(had){
    $('#listenRaw').textContent='Hear as mixed';$('#listenFinished').textContent='Hear finished';
    $('#listenRaw').disabled=$('#listenFinished').disabled=false;
    $('#finishStatus').textContent=changed?'Mix changed. Listen again to hear the updated export.':'Preview stopped.';
  }
  if(changed)$('#finishStats').textContent='';
}
function updateMixMeters(){
  if($('#mixPanel').hidden)return;
  for(const [key,r] of mixRows){
    const analyser=key==='drums'?drumAnalyser:engines.get(key)?.analyser;let peak=0;
    if(playing&&analyser){analyser.getFloatTimeDomainData(meterFloats);for(const x of meterFloats)peak=Math.max(peak,Math.abs(x));}
    const fraction=peak>0?clamp((20*Math.log10(peak)+48)/48,0,1):0;
    r.meter.firstElementChild.style.width=(fraction*100)+'%';r.meter.classList.toggle('hot',peak>.85);
  }
}
async function listenFinished(kind){
  if(finishKind===kind&&(finishSource||finishBusy)){stopFinished();return;}
  if(muted){$('#finishStatus').textContent='Turn Sound on to listen.';return;}
  stop();stopWander();const token=++finishRun;finishKind=kind;finishBusy=true;
  const selected=kind==='raw'?$('#listenRaw'):$('#listenFinished'),other=kind==='raw'?$('#listenFinished'):$('#listenRaw');
  selected.textContent='Cancel preview';other.disabled=true;
  $('#finishStatus').textContent='Preparing a preview of your loop…';$('#finishStats').textContent='';
  try{
    const project=snapshotProject(),end=loopEnd(),plan=R.plan(end,project.bpm,1),audible=audibleTracks(project,end);
    if(!audible.layers.length&&!audible.drums.length)throw new Error('Add some audible notes or drum hits first.');
    await resumeEngine(synth);
    const {buffer,stats}=await renderFinished(project,plan,end,1,audible,kind==='raw'?'natural':project.finish);
    if(token!==finishRun)return;
    const source=audioContext.createBufferSource();source.buffer=buffer;source.connect(monitor||audioContext.destination);finishSource=source;finishBusy=false;
    selected.textContent='■ Stop preview';other.disabled=false;
    const describe=n=>n===null?'silent':n.toFixed(1)+' LUFS';
    $('#finishStats').textContent='Measured: '+describe(stats.before.lufs)+' → '+describe(stats.after.lufs)+' · '+(stats.after.peakDb===null?'silent':stats.after.peakDb.toFixed(1)+' dBFS sample peak')+(stats.limited?' · peak protection active':'');
    $('#finishStatus').textContent=(kind==='raw'?'Playing as mixed':'Playing '+F.modes[project.finish].label.toLowerCase()+' preview')+(stats.after.lufs!==null&&Math.abs(stats.gainDb)>1?' · '+(stats.gainDb>0?'+':'')+Math.round(stats.gainDb)+' dB overall adjustment':'')+'.';
    source.onended=()=>{if(finishSource===source){finishSource=null;finishKind=null;source.disconnect();selected.textContent=kind==='raw'?'Hear as mixed':'Hear finished';$('#finishStatus').textContent='Preview finished. Adjust or export when ready.';}};
    source.start();
  }catch(err){
    if(token!==finishRun)return;stopFinished();$('#finishStatus').textContent=err.message||'Could not preview your mix.';
  }
}
$('#mixToggle').onclick=()=>showMix($('#mixPanel').hidden);
$('#mixClose').onclick=()=>showMix(false);
$('#mixPlay').onclick=()=>$('#play').click();
$('#finishExport').onclick=()=>$('#exportAudio').click();
$('#listenRaw').onclick=()=>listenFinished('raw');
$('#listenFinished').onclick=()=>listenFinished('finished');
for(const button of $('#finishModes').children)button.onclick=()=>{finishMode=F.normalize(button.dataset.finish);save();$('#finishStatus').textContent=F.modes[finishMode].label+' selected. Hear finished to compare.';};

/* Project controls are independent of the active editor. */
$('#projectName').onchange=e=>{trackName=e.target.value.trim();e.target.value=trackName;save();};
$('#projectName').onkeydown=e=>{
  if(e.key==='Escape')e.target.value=trackName||'';
  if(['Enter','Escape'].includes(e.key))e.target.blur();
};
$('#saveCopy').onclick=()=>downloadFelt(snapshotProject());
$('#bedUndo').onclick=()=>undo();
$('#bedRedo').onclick=()=>redo();
$('#closeBed').onclick=()=>{stopPreview();setWorkspaceView('overview');};
const headerMenus=[$('#timing'),$('#fileMenu')];
document.addEventListener('pointerdown',e=>{
  for(const m of headerMenus)if(!m.contains(e.target))m.open=false;
});
document.addEventListener('keydown',e=>{
  for(const m of headerMenus)if(m.open&&e.key==='Escape'){m.open=false;m.querySelector('summary').focus();}
});
$('#fileMenu').addEventListener('click',e=>{if(e.target.closest('button'))$('#fileMenu').open=false;});
for(const voice of D.voices){
  const b=document.createElement('button');
  b.textContent='▷  '+FeltPercussion.label(drums.kit,voice);b.onclick=()=>previewDrum(voice,+$('#drumVelocity').value);
  $('#kitPreview').append(b);
}
updateProjectBar();
if(instrument==='atmosphere')$('#atmosphereRegion').hidden=false;
/* Visual feedback */
renderLayers();refreshLayerControls();keys();renderGrid();renderDrums();setTool('select');wrap.scrollTop=ROW*(MAX-72);updateHistory();if(!storageReadFailed)setStatus(layers.some(l=>l.notes.length)||D.lastTick(drums,limit())?'Click a bar number to select all layers':'Try the keys to hear this sound · choose Add notes to write a melody');saveStatus.textContent=storageReadFailed?'Storage unreadable':loadedProject?'Loaded locally':'Local project';if(loadedProject&&!storageReadFailed)saveStatus.parentElement.dataset.state='saved';
const cv=$('#scope'),ctx=cv.getContext('2d'),wave=new Uint8Array(1024);
let scopeW=0,scopeH=0,scopeDpr=1,scopeVisible=false,scopeFrame=0,paintedVisual=null;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function resizeScope(width,height){
  scopeW=width;scopeH=height;scopeDpr=Math.min(devicePixelRatio,2);
  if(width>0&&height>0){
    const w=Math.round(width*scopeDpr),h=Math.round(height*scopeDpr);
    if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
  }
}
const scopeResize=new ResizeObserver(entries=>{const rect=entries[0].contentRect;resizeScope(rect.width,rect.height);});
scopeResize.observe(cv);
new IntersectionObserver(entries=>{scopeVisible=entries[0].isIntersecting;},{root:$('#instrument')}).observe(cv);
function animate(now=0){
  requestAnimationFrame(animate);
  updateMixMeters();
  if(drag?.last){
    const p=drag.last,r=wrap.getBoundingClientRect(),oldX=wrap.scrollLeft,oldY=wrap.scrollTop;
    const edge=28,velocity=(value,lo,hi)=>value<lo+edge?-Math.min(18,(lo+edge-value)*.35):value>hi-edge?Math.min(18,(value-hi+edge)*.35):0;
    wrap.scrollLeft+=velocity(p.clientX,r.left+KEY,r.right);wrap.scrollTop+=velocity(p.clientY,r.top+30,r.bottom);
    if(oldX!==wrap.scrollLeft||oldY!==wrap.scrollTop)dragMove(p);
  }
  if(playing&&audioContext){
    while(visuals.length&&visuals[0].time<=audioContext.currentTime)lastVisual=visuals.shift();
    if(lastVisual&&lastVisual!==paintedVisual){
      paintedVisual=lastVisual;updateDrumPlayhead(lastVisual.tick);
      $('#arrangement').classList.add('playing');$('#arrangement').style.setProperty('--arr-playhead',lastVisual.tick/limit()*100+'%');
      const x=lastVisual.tick*stepPx,cursor=$('.rollcursor');
      if(cursor){cursor.hidden=false;cursor.style.left=KEY+x+'px';}
      if(viewMode!=='overview'&&$('#follow').checked&&!drag&&!touches.size&&(x<wrap.scrollLeft||x>wrap.scrollLeft+available()-stepPx))wrap.scrollLeft=Math.max(0,x-stepPx*2);
    }
  }
  if(!scopeVisible||!scopeW||!scopeH||!$('#waveformDetails').open||!$('#shapeSound').open||document.hidden)return;
  if(now-scopeFrame<(reducedMotion.matches?1000:42))return;
  scopeFrame=now;
  if(scopeDpr!==Math.min(devicePixelRatio,2))resizeScope(scopeW,scopeH);
  const w=scopeW,h=scopeH;
  ctx.setTransform(scopeDpr,0,0,scopeDpr,0,0);ctx.clearRect(0,0,w,h);
  (previewSynth&&audioContext&&audioContext.currentTime<previewUntil?previewSynth:synth).wave(wave);
  ctx.strokeStyle='#51483c';ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();
  // Anchor the visible segment to a rising zero crossing where possible, to reduce apparent shaking.
  let offset=0;
  for(let i=1;i<256;i++)if(wave[i-1]<=128&&wave[i]>128){offset=i;break;}
  ctx.beginPath();ctx.strokeStyle='#d7b99a';ctx.lineWidth=1.4;
  for(let i=0;i<768;i+=2){const x=i/766*w,y=h/2+(wave[i+offset]-128)/128*h*.43;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
  ctx.stroke();
}
animate();


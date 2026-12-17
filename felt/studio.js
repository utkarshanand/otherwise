/* Felt studio: editor, transport, interaction state and local project persistence.
   Musical operations live in model.js; synthesis lives in synth.js. */
'use strict';
const M=FeltModel, $=selector=>document.querySelector(selector), {BAR,MIN,MAX,clamp}=M;
const names=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const scales={minor:[0,2,3,5,7,8,10,12],major:[0,2,4,5,7,9,11,12],dorian:[0,2,3,5,7,9,10,12]};
const presets={haze:[37,28,34,48,24,42],after:[72,34,22,22,36,32],glass:[16,14,75,35,18,55],weight:[50,18,19,8,10,9]};
const ghostPresets={midnight:[42,25,45,48,20,65],distant:[25,45,30,65,32,80],tines:[75,12,68,24,12,30]};
let instrument='soft';
const defs=['Shape','Detune','Filter','Envelope','Motion','Space'];
const STORAGE='felt-studio-050', ROW=25, KEY=64;
let uid=0;const id=()=>Date.now().toString(36)+'-'+(++uid);
let params=presets.haze.slice(),notes=[],barCount=8,bpm=84,root=5,mode='minor',preset='haze';
let page=0,selected=null,editTick=0,defaultVelocity=96,drawLength=4,stampLength=16,tool='select',highlight=true;
let history=[],future=[],clipboard=null,pasteArmed=false,drag=null,preview=null,stepPx=0,zoomManual=false,muted=false,wander=false,wanderTimer;
let playing=false,step=0,nextTime=0,visuals=[],timer,run=0,lastVisual=null;
const held=new Map(),grid=$('#grid'),wrap=$('.gridwrap'),status=$('#feedback'),saveStatus=$('#saveStatus');
const limit=()=>barCount*BAR, loopEnd=()=>Math.min(limit(),Math.max(BAR,Math.ceil(Math.max(0,...notes.filter(n=>n.start<limit()).map(n=>n.start+n.len))/BAR)*BAR)), noteName=m=>names[m%12]+(Math.floor(m/12)-1);
const length=()=>tool==='stamp'?stampLength:drawLength;
const chosen=()=>notes.find(n=>n.id===selected);
const setStatus=message=>{status.textContent=message;};
function load() {
  try {
    const raw=localStorage.getItem(STORAGE),old30=localStorage.getItem('felt-studio-030'),old20=localStorage.getItem('felt-studio-020');
    const data=JSON.parse(raw||old30||old20||'null'); if(!data)return;loadedProject=true;
    if(Array.isArray(data.params)&&data.params.length===6)params=data.params.map(x=>clamp(Number(x)||0,0,100));
    bpm=clamp(Number(data.bpm)||84,45,200);root=clamp(Math.round(Number(data.root)||0),0,11);
    mode=Object.hasOwn(scales,data.mode)?data.mode:'minor';
    barCount=[1,2,4,8].includes(Number(data.barCount))?Number(data.barCount):8;
    instrument=data.instrument==='ghost'?'ghost':'soft';
    preset=Object.hasOwn(instrument==='ghost'?ghostPresets:presets,data.preset)?data.preset:'custom';
    notes=raw?M.normalize(data.notes,id):M.migratePattern(data.pattern,old30?30:20,id,root,scales[mode]);
  } catch(error){setStatus('Could not read local project. Existing storage has not been deleted.');saveStatus.textContent='Storage unreadable';saveStatus.parentElement.dataset.state='error';storageReadFailed=true;}
}
let storageReadFailed=false,loadedProject=false;
function save() {
  if(storageReadFailed){saveStatus.textContent='Storage unreadable';return;}
  try{localStorage.setItem(STORAGE,JSON.stringify({schema:5,params,notes,bpm,root,mode,barCount,preset,instrument}));saveStatus.textContent='Saved locally';saveStatus.parentElement.dataset.state='saved';}
  catch(error){saveStatus.textContent='Not saved';saveStatus.parentElement.dataset.state='error';setStatus('Local storage is unavailable. Keep this tab open to preserve your work.');}
}
load();
const synth=new FeltSynth(params,bpm,instrument);
function updateHistory(){ $('#undo').disabled=!history.length;$('#redo').disabled=!future.length; }
function commit(before,message) {
  history.push(before);if(history.length>50)history.shift();future=[];updateHistory();
  if(message)setStatus(message);save();
}
function replaceNotes(next,message) {
  const before=M.snapshot(notes);notes=next;if(!chosen())selected=null;
  clearPreview(false);paintNotes();commit(before,message);
}
function undo() {
  if(drag)cancelDrag();if(!history.length)return;
  future.push(M.snapshot(notes));notes=history.pop();selected=null;clearPreview(false);paintNotes();updateHistory();setStatus('Last edit undone');save();
}
function redo() {
  if(drag)cancelDrag();if(!future.length)return;
  history.push(M.snapshot(notes));notes=future.pop();selected=null;clearPreview(false);paintNotes();updateHistory();setStatus('Edit restored');save();
}

/* Transport and synth controls */
function schedule() {
  if(!playing)return;
  const ac=synth.context;
  if(nextTime<ac.currentTime-.2)nextTime=ac.currentTime+.03;
  while(nextTime<ac.currentTime+.12){
    const dt=60/bpm/4;
    for(const n of M.eventsAt(notes,step,loopEnd()))synth.voice(n.m,nextTime,dt*(n.len-.12),n.vel);
    visuals.push({time:nextTime,tick:step});nextTime+=dt;step=(step+1)%loopEnd();
  }
}
function stop() {
  playing=false;run++;clearInterval(timer);visuals=[];lastVisual=null;synth.stopAll();held.clear();
  document.querySelectorAll('.key.active').forEach(k=>k.classList.remove('active'));
  $('#play').textContent='▶ Play';$('#play').setAttribute('aria-pressed','false');const cursor=$('.rollcursor');if(cursor)cursor.hidden=true;
}
$('#play').onclick=async()=>{
  if(playing){stop();return;}
  const token=++run;
  try{const ac=await synth.resume();if(token!==run)return;playing=true;step=0;nextTime=ac.currentTime+.065;$('#play').textContent='■ Stop';$('#play').setAttribute('aria-pressed','true');schedule();timer=setInterval(schedule,25);}
  catch(error){setStatus('Audio unavailable in this browser');}
};
function audition(m,vel=96) {
  if(!playing)synth.resume().then(ac=>synth.voice(m,ac.currentTime,.25,vel)).catch(()=>setStatus('Audio unavailable'));
}
function auditionChord(events) {
  synth.resume().then(ac=>{const t=ac.currentTime+.01;for(const n of events)synth.voice(n.m,t,.65,n.vel);}).catch(()=>setStatus('Audio unavailable'));
}
function setParam(i,value) {
  params[i]=clamp(Math.round(value),0,100);$('#p'+i).value=params[i];$('#v'+i).textContent=params[i];synth.settings(params,bpm);
}
defs.forEach((label,i)=>{
  let d=document.createElement('div');d.className='control';
  d.innerHTML='<label for="p'+i+'">'+label+'</label><input id="p'+i+'" type="range" min="0" max="100"><span class="value" id="v'+i+'"></span>';
  $('#controls').append(d);setParam(i,params[i]);
  $('#p'+i).oninput=e=>{setParam(i,+e.target.value);preset='custom';$('#preset').value=preset;save();};
});
function refreshInstrument(){
  const bank=instrument==='ghost'?ghostPresets:presets;
  const labels=instrument==='ghost'?['Midnight','Distant','Tines']:['Haze','After hours','Glass','Weight'];
  $('#preset').replaceChildren(...Object.keys(bank).map((k,i)=>new Option(labels[i],k)),new Option('Custom','custom'));
  $('#preset').value=preset;
  $('#instrumentChoice').value=instrument;
  $('.instrument-heading h2').textContent=instrument==='ghost'?'Ghost keys.':'Soft circuit.';
  const names=instrument==='ghost'?['Tines','Drift','Tone','Decay','Motion','Space']:defs;
  names.forEach((n,i)=>document.querySelector('label[for="p'+i+'"]').textContent=n);
}
refreshInstrument();
$('#instrumentChoice').onchange=e=>{
  stop();clearInterval(wanderTimer);wander=false;$('#wander').classList.remove('active');$('#wander').setAttribute('aria-pressed','false');$('#wander').textContent='Wander';
  instrument=e.target.value;synth.instrument=instrument;
  const bank=instrument==='ghost'?ghostPresets:presets;preset=Object.keys(bank)[0];
  bank[preset].forEach((v,i)=>setParam(i,v));refreshInstrument();save();
};
$('#preset').onchange=e=>{preset=e.target.value;const bank=instrument==='ghost'?ghostPresets:presets;if(bank[preset])bank[preset].forEach((v,i)=>setParam(i,v));save();};
$('#wander').onclick=()=>{
  wander=!wander;$('#wander').classList.toggle('active',wander);$('#wander').setAttribute('aria-pressed',wander);$('#wander').textContent=wander?'Keep sound':'Wander';clearInterval(wanderTimer);
  if(wander){preset='custom';$('#preset').value=preset;wanderTimer=setInterval(()=>{[1,2,3,4,5].forEach(i=>setParam(i,params[i]+(Math.random()-.5)*12));save();},650);}else save();
};
$('#mute').onclick=()=>{muted=!muted;$('#mute').textContent=muted?'Sound off':'Sound on';$('#mute').setAttribute('aria-pressed',muted);synth.setMuted(muted);};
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
  if(held.has(key))return;const entry={i,v:null};held.set(key,entry);
  document.querySelector('[data-key="'+i+'"]')?.classList.add('active');
  try{const ac=await synth.resume();if(held.get(key)!==entry)return;entry.v=synth.voice(keyMidi(i),ac.currentTime,null);}catch(error){unpress(key);}
}
function unpress(key){
  const e=held.get(key);if(!e)return;held.delete(key);if(e.v)synth.release(e.v);
  if(![...held.values()].some(v=>v.i===e.i))document.querySelector('[data-key="'+e.i+'"]')?.classList.remove('active');
}
const letters='asdfghjk';
addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||/INPUT|SELECT|BUTTON|TEXTAREA/.test(e.target.tagName))return;const i=letters.indexOf(e.key.toLowerCase());if(i>=0){e.preventDefault();press(i,'k'+i);}});
addEventListener('keyup',e=>{const i=letters.indexOf(e.key.toLowerCase());if(i>=0)unpress('k'+i);});
addEventListener('blur',()=>{for(const key of held.keys())unpress(key);});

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
  stepPx=next;zoomManual=true;setGridSize();wrap.scrollLeft=scroll;
}
function zoomBy(factor,localX=available()/2){zoomTo(stepPx*factor,localX);}
function timelineX(clientX){const rect=wrap.getBoundingClientRect();return Number.isFinite(clientX)?clamp(clientX-rect.left-KEY,0,available()):available()/2;}
$('#zoomIn').onclick=()=>zoomBy(1.35);$('#zoomOut').onclick=()=>zoomBy(1/1.35);$('#zoomFit').onclick=()=>zoomTo(fitStep(),0,0);
wrap.addEventListener('wheel',e=>{
  if(!e.ctrlKey&&!e.metaKey)return;
  e.preventDefault();zoomBy(Math.exp(-clamp(e.deltaY,-180,180)*.008),timelineX(e.clientX));
},{passive:false});
// Safari exposes a non-standard trackpad gesture event. Chromium uses ctrl+wheel above.
let gesture=null;
wrap.addEventListener('gesturestart',e=>{e.preventDefault();gesture={base:stepPx,x:timelineX(e.clientX),anchor:(wrap.scrollLeft+timelineX(e.clientX))/stepPx};},{passive:false});
wrap.addEventListener('gesturechange',e=>{if(!gesture)return;e.preventDefault();zoomTo(gesture.base*e.scale,gesture.x,gesture.anchor);},{passive:false});
wrap.addEventListener('gestureend',e=>{e.preventDefault();gesture=null;},{passive:false});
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
function paintNotes(){
  grid.querySelectorAll('.noteBlock').forEach(el=>el.remove());
  for(const n of notes){if(n.start>=limit())continue;const lane=grid.querySelector('.lane[data-midi="'+n.m+'"]');if(lane)lane.append(makeBlock(n));}
  selectionUI();updateBars();
}
function updateBars(){
  const tabs=$('#barTabs');if(tabs.children.length!==barCount){tabs.replaceChildren();for(let i=0;i<barCount;i++){const b=document.createElement('button');b.className='bar-tab';b.textContent=i+1;b.onclick=()=>changePage(i,true);tabs.append(b);}}
  [...tabs.children].forEach((b,i)=>{
    const count=M.inRange(notes,i*BAR,(i+1)*BAR).length;b.classList.toggle('active',i===page);b.classList.toggle('filled',count>0);
    b.setAttribute('aria-label','Bar '+(i+1)+(count?' – '+count+' notes':' – empty'));b.setAttribute('aria-current',i===page?'true':'false');
  });
  grid.querySelectorAll('.ruler-bar').forEach((b,i)=>b.classList.toggle('active',i===page));
  $('#page').textContent='Bar '+(page+1)+' / '+barCount;$('#copy').disabled=page===barCount-1;$('#clear').disabled=!M.inRange(notes,page*BAR,(page+1)*BAR).length;
}
function changePage(p,scroll=false){
  page=clamp(p,0,barCount-1);editTick=page*BAR;selectNote(null);updateBars();
  if(scroll){wrap.scrollLeft=page*BAR*stepPx;clearPreview();}
}
function renderGrid(){
  const top=wrap.scrollTop,left=wrap.scrollLeft;clearPreview(false);grid.replaceChildren();
  const head=document.createElement('div');head.className='rollhead';
  const pitch=document.createElement('span');pitch.textContent='Pitch';head.append(pitch);
  const ruler=document.createElement('div');ruler.className='ruler';
  for(let i=0;i<barCount;i++){
    const bar=document.createElement('button');bar.className='ruler-bar';bar.dataset.bar=i;bar.setAttribute('aria-label','Select bar '+(i+1));bar.onclick=()=>changePage(i);
    bar.innerHTML='<strong>'+(i+1)+'</strong><span>2</span><span>3</span><span>4</span>';ruler.append(bar);
  }
  head.append(ruler);grid.append(head);
  for(let m=MAX;m>=MIN;m--){
    const row=document.createElement('div');row.className='rollrow';
    const black=[1,3,6,8,10].includes(m%12),pc=(m-root+12)%12,inscale=highlight&&scales[mode].includes(pc);
    const key=document.createElement('button');key.className='pitch'+(black?' black':'')+(pc===0?' root':'');key.textContent=noteName(m);key.dataset.pitch=m;key.onclick=()=>audition(m);
    const lane=document.createElement('div');lane.className='lane'+(black?' black':'')+(inscale?' inscale':'')+(highlight&&pc===0?' root':'');lane.dataset.midi=m;
    row.append(key,lane);grid.append(row);
  }
  const cursor=document.createElement('div');cursor.className='rollcursor';cursor.hidden=true;grid.append(cursor);
  if(!stepPx)stepPx=defaultStep();setGridSize();paintNotes();wrap.scrollTop=top;wrap.scrollLeft=left;
}
function defaultMessage(){
  if(tool==='select')return 'Drag to select notes · drag notes to move · trim either edge';
  if(tool==='stamp')return 'Hover to preview · Click the root pitch to stamp';
  if(tool==='split')return 'Click within a note to split it at the nearest grid step';
  return 'Click to draw · Drag to move · Trim either edge · Pinch to zoom';
}
function clearPreview(reset=true){grid.querySelectorAll('.ghostNote').forEach(n=>n.remove());preview=null;if(reset)setStatus(defaultMessage());}
function setTool(next){
  if(drag)cancelDrag();pasteArmed=false;$('#paste').setAttribute('aria-pressed','false');$('#paste').classList.remove('active');tool=next;$('#stampOptions').hidden=tool!=='stamp';$('#length').value=length();$('#length').disabled=tool==='split';
  for(const name of ['draw','stamp','split']){const b=$('#'+name+'Tool');b.classList.toggle('active',name===tool);b.setAttribute('aria-pressed',name===tool);}
  grid.dataset.tool=tool;selectNote(null);clearPreview();
}
$('#drawTool').onclick=()=>setTool(tool==='draw'?'select':'draw');$('#stampTool').onclick=()=>setTool(tool==='stamp'?'select':'stamp');$('#splitTool').onclick=()=>setTool(tool==='split'?'select':'split');$('#chord').onchange=()=>clearPreview();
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
  Object.assign(n,candidate);drag.changed=true;page=Math.floor(n.start/BAR);editTick=n.start;paintNotes();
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
function pinchInfo(){
  const [a,b]=[...touches.values()];return {x:(a.x+b.x)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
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
        else if(touchStart.bar!==undefined)changePage(+touchStart.bar);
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
function groupPaint(){grid.querySelectorAll('.noteBlock').forEach(el=>el.classList.toggle('selected',group.has(el.dataset.id)||el.dataset.id===selected));if(group.size)$('#selection').textContent=group.size+' notes selected';}
function groupClear(){group.clear();selectionUI();groupPaint();}
for(const name of ['draw','stamp','split'])$('#'+name+'Tool').addEventListener('click',()=>groupClear());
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
 notes=[...rest,...moved];g.changed=dx!==0||(g.kind==='move'&&dy!==0);paintNotes();groupPaint();
},true);
function endGroup(e,cancel=false){const g=groupGesture;if(!g||g.pointer!==e.pointerId)return;e.stopImmediatePropagation();groupGesture=null;g.box?.remove();if(g.kind!=='box'){if(cancel){notes=g.before;paintNotes();}else if(g.changed)commit(g.before,g.kind==='move'?'Notes moved together':'Notes resized together');}groupPaint();}
grid.addEventListener('pointerup',e=>endGroup(e),true);
grid.addEventListener('pointercancel',e=>endGroup(e,true),true);
grid.addEventListener('lostpointercapture',e=>endGroup(e,true),true);
addEventListener('keydown',e=>{if(e.key==='Escape'){groupClear();setTool('select');}},true);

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
$('#velocity').onchange=()=>{if(velocityBefore){commit(velocityBefore,'Velocity changed');velocityBefore=null;}};
$('#highlight').onchange=e=>{highlight=e.target.checked;renderGrid();};
addEventListener('keydown',e=>{
  if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
  const modifier=e.ctrlKey||e.metaKey,key=e.key.toLowerCase();
  if(modifier&&key==='z'){e.preventDefault();e.shiftKey?redo():undo();return;}
  if(modifier&&key==='y'){e.preventDefault();redo();return;}
  if(modifier&&(key==='x'||key==='c')&&chosen()){e.preventDefault();copySelected(key==='x');return;}
  if(modifier&&key==='v'&&clipboard){e.preventDefault();pasteAt();return;}
  if((e.key==='Delete'||e.key==='Backspace')&&(chosen()||group.size)){e.preventDefault();deleteSelected();return;}
  if(e.code==='Space'&&!e.target.closest('.key')&&!e.repeat){e.preventDefault();$('#play').click();return;}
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
$('#bpm').onchange=e=>{bpm=clamp(+e.target.value||84,45,200);e.target.value=bpm;synth.settings(params,bpm);save();};
$('#bars').onchange=e=>{
  if(playing)stop();barCount=+e.target.value;page=Math.min(page,barCount-1);editTick=page*BAR;selected=null;
  stepPx=zoomManual?clamp(stepPx,fitStep(),Math.max(96,fitStep())):defaultStep();renderGrid();save();
};
$('#copy').onclick=()=>{
  if(page>=barCount-1)return;if(M.inRange(notes,(page+1)*BAR,limit()).length&&!confirm('Replace following bars with the notes sounding in this bar?'))return;
  selected=null;replaceNotes(M.repeatBar(notes,page,barCount,id),'Bar repeated through the end of the pattern');
};
$('#clear').onclick=()=>{
  const a=page*BAR,b=a+BAR;if(!M.inRange(notes,a,b).length)return;selected=null;replaceNotes(M.removeRange(notes,a,b,id),'Bar cleared; notes outside it preserved');
};
$('#example').onclick=()=>{
  if(notes.length&&!confirm('Replace the entire pattern, including hidden bars, with the example?'))return;
  const next=[];for(let i=0;i<M.MAX_BARS;i++){
    const base=[0,5,3,4][Math.floor(i/2)],s=scales[mode],r=48+root;
    const add=(m,start,len,vel)=>next.push({id:id(),m,start:i*BAR+start,len,vel});
    add(r+s[base],0,8,88);add(r+s[(base+2)%7]+(base+2>=7?12:0),0,8,72);add(r+s[(base+4)%7]+(base+4>=7?12:0),0,8,76);add(r+12+s[2],10,3,86);add(r+12+s[i%2?1:4],14,2,73);
  }
  selected=null;replaceNotes(next,'Idea loaded');
};

/* Visual feedback */
keys();renderGrid();setTool('select');wrap.scrollTop=ROW*(MAX-72);updateHistory();saveStatus.textContent=storageReadFailed?'Storage unreadable':loadedProject?'Loaded locally':'Local project';if(loadedProject&&!storageReadFailed)saveStatus.parentElement.dataset.state='saved';
const cv=$('#scope'),ctx=cv.getContext('2d'),wave=new Uint8Array(1024);
function animate(){
  requestAnimationFrame(animate);
  if(drag?.last){
    const p=drag.last,r=wrap.getBoundingClientRect(),oldX=wrap.scrollLeft,oldY=wrap.scrollTop;
    const edge=28,velocity=(value,lo,hi)=>value<lo+edge?-Math.min(18,(lo+edge-value)*.35):value>hi-edge?Math.min(18,(value-hi+edge)*.35):0;
    wrap.scrollLeft+=velocity(p.clientX,r.left+KEY,r.right);wrap.scrollTop+=velocity(p.clientY,r.top+30,r.bottom);
    if(oldX!==wrap.scrollLeft||oldY!==wrap.scrollTop)dragMove(p);
  }
  if(playing&&synth.context){
    while(visuals.length&&visuals[0].time<=synth.context.currentTime)lastVisual=visuals.shift();
    if(lastVisual){
      const x=lastVisual.tick*stepPx,cursor=$('.rollcursor');
      if(cursor){cursor.hidden=false;cursor.style.left=KEY+x+'px';}
      if($('#follow').checked&&!drag&&!touches.size&&(x<wrap.scrollLeft||x>wrap.scrollLeft+available()-stepPx))wrap.scrollLeft=Math.max(0,x-stepPx*2);
    }
  }
  if(!cv.clientWidth||!cv.clientHeight)return;
  const w=cv.clientWidth,h=cv.clientHeight,dpr=Math.min(devicePixelRatio,2);
  if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);synth.wave(wave);
  ctx.strokeStyle='#51483c';ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();
  for(let layer=0;layer<4;layer++){ctx.beginPath();ctx.strokeStyle=['#d7b99a','#a78e73','#776653','#51483c'][layer];ctx.lineWidth=layer===0?1.5:.7;
    for(let i=0;i<wave.length;i+=2){const x=i/(wave.length-2)*w,y=h/2+(wave[i]-128)/128*h*(.43-layer*.07)+layer*2-3;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();}
}
animate();

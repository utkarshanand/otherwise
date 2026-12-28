/* File and microphone input. No source audio is transmitted. */
function samplePeaks(data,width){
  const peaks=new Float32Array(width);
  for(let i=0;i<data.length;i++){
    const j=Math.floor(i*width/data.length);
    peaks[j]=Math.max(peaks[j],Math.abs(data[i]));
  }
  return peaks;
}
function sampleWave(canvas,peaks,from=0,to=1,trim=false){
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle='#302a23';ctx.fillRect(w*from,0,w*(to-from),h);
  for(let x=0;x<w;x+=3){
    ctx.fillStyle=x>=from*w&&x<to*w?'#e7c39e':'#695e50';
    const a=Math.max(1,Math.max(peaks[x],peaks[x+1]||0,peaks[x+2]||0)*h*.48);
    ctx.fillRect(x,h/2-a,2,a*2);
  }
  if(trim)for(const edge of [from,to]){
    ctx.fillStyle='#f4cfaa';ctx.fillRect(Math.max(0,Math.min(w-4,edge*w-2)),0,4,h);
    ctx.fillRect(Math.max(0,Math.min(w-14,edge*w-7)),h/2-22,14,44);
  }
}
function paintSampleStrip(s){
  const canvas=document.querySelector('#sampleStrip');
  sampleWave(canvas,samplePeaks(FeltSample.decode(s),canvas.width));
}
(()=>{
  const S=FeltSample,q=id=>document.getElementById(id),dialog=q('sampleDialog'),wave=q('sliceWave');
  let data,peaks,a,b,left,right,editing,token=0,source,dragEdge,recorder,timer,hearRun=0,frame;
  const sec=n=>(n/S.rate).toFixed(3);
  const remaining=()=>S.max-layers.reduce((t,l)=>t+(l.sample?.frames||0),0);
  function message(text,error=false){q('sliceMessage').textContent=text;q('sliceMessage').dataset.error=error;}
  function paint(){sampleWave(wave,peaks,(a-left)/(right-left),(b-left)/(right-left),true);}
  function viewport(l,r){
    left=l;right=r;peaks=samplePeaks(data.subarray(l,r),wave.width);
    q('zoomSlice').textContent=l||r<data.length?'Fit recording':'Zoom to slice';
  }
  q('zoomSlice').onclick=()=>{
    stopListening();
    if(left||right<data.length)viewport(0,data.length);else viewport(a,b);
    refresh();
  };
  function stopListening(){
    hearRun++;cancelAnimationFrame(frame);
    if(source){source.onended=null;source.stop();source.disconnect();source=null;}
    q('sliceHear').textContent='▶︎ Preview';
    if(data)paint();
  }
  function refresh(){
    if(a<left||b>right)viewport(0,data.length);
    paint();
    q('sliceStart').value=sec(a);q('sliceEnd').value=sec(b);
    q('sliceStart').max=q('sliceEnd').max=sec(data.length);
    q('sliceDuration').textContent=sec(b-a)+' s';
    const tooLong=!editing&&b-a>remaining();
    q('commitSlice').disabled=tooLong;
    q('moreSlices').hidden=!!editing||layers.length>=P.MAX_LAYERS-1;
    q('moreSlices').disabled=tooLong||remaining()-(b-a)<S.min;
    q('zoomSlice').disabled=left===0&&right===data.length&&a===0&&b===data.length;
    const fits=b-a<=limit()*S.rate*15/bpm;
    message(tooLong?'Choose up to '+sec(remaining())+' s. This project holds 20 s of sample audio.':
      editing?'Edits apply to every note on this layer.':
      !fits&&q('placeSlice').checked?'The note will stop at the end of your timeline. Increase the bar count to play more.':
      'Only the selected audio is saved · '+sec(remaining()-(b-a))+' s of sample space left.',tooLong);
  }
  function show(dataIn,name,s){
    data=dataIn;a=s?.start??0;b=s?.end??Math.min(data.length,remaining());
    viewport(0,data.length);
    q('sliceName').value=name.slice(0,40);q('sliceReverse').checked=!!s?.reverse;q('sliceLoop').checked=!!s?.loop;
    q('sampleInput').hidden=true;q('sliceEditor').hidden=false;
    refresh();
  }
  function open(edit=false){
    if(!edit&&(layers.length>=P.MAX_LAYERS||remaining()<S.min)){
      setStatus('Remove a layer or free sample space first · 8 layers and 20 seconds of samples per project');return false;
    }
    stop();stopWander();token++;editing=edit?activeLayer():null;
    q('sampleInput').hidden=edit;q('sliceEditor').hidden=!edit;q('placeRow').hidden=edit;
    q('cancelSlice').textContent='Cancel';q('placeSlice').checked=true;q('audioFile').value='';q('commitSlice').disabled=true;
    q('sliceTitle').textContent=edit?'Edit your slice.':'Sample a sound.';
    q('commitSlice').textContent=edit?'Apply changes':'Add sample';
    q('recordAudio').hidden=!(navigator.mediaDevices?.getUserMedia&&window.MediaRecorder);
    q('moreSlices').hidden=true;
    busy(false);message(sec(remaining())+' s of sample space available · mono, 32 kHz');
    dialog.showModal();
    if(edit)show(S.decode(editing.sample,true),editing.name,editing.sample);
    return true;
  }
  function busy(value){
    q('chooseAudio').disabled=value;q('recordAudio').disabled=value;
    q('recordAudio').textContent='● Record mic';q('recordAudio').classList.remove('recording');
  }
  async function read(file){
    if(!file||!dialog.open||recorder||!q('sliceEditor').hidden)return;
    const run=++token;
    busy(true);message('Reading audio…');
    try{
      if(file.size>32*1024*1024)throw Error('Choose a file under 32 MB.');
      const ac=await resumeEngine(synth);
      const decoded=await ac.decodeAudioData(await file.arrayBuffer());
      if(token!==run)return;
      if(decoded.duration>300)throw Error('Choose a recording up to 5 minutes long.');
      const length=Math.round(decoded.duration*S.rate);
      if(length<S.min)throw Error('Choose at least 0.01 seconds of audio.');
      const ctx=new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,length,S.rate);
      const node=ctx.createBufferSource();node.buffer=decoded;node.connect(ctx.destination);node.start();
      const samples=(await ctx.startRendering()).getChannelData(0);
      if(token===run)show(samples,(file.name||'Recording').replace(/\.[^.]+$/,'')||'Sample');
    }catch(e){
      if(token===run){busy(false);message(e.name==='Error'?e.message:'Could not read this audio. Try a WAV or MP3 file.',true);}
    }
  }
  function endRecording(){
    clearInterval(timer);
    if(recorder){
      const r=recorder;recorder=null;
      if(r.state!=='inactive')r.stop();
      r.stream.getTracks().forEach(t=>t.stop());
    }
  }
  q('recordAudio').onclick=async()=>{
    if(recorder){busy(true);endRecording();return;}
    const run=++token;let stream;
    busy(true);message('Waiting for microphone access…');
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(token!==run){stream.getTracks().forEach(t=>t.stop());return;}
      const r=recorder=new MediaRecorder(stream),parts=[];
      r.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
      r.onstop=()=>{
        if(recorder===r)endRecording();
        if(token===run)read(new Blob(parts,{type:r.mimeType}));
      };
      r.start();
      q('recordAudio').disabled=false;q('recordAudio').classList.add('recording');q('recordAudio').textContent='■ Stop recording';
      const now=performance.now();
      message('Recording…');
      timer=setInterval(()=>{
        const elapsed=(performance.now()-now)/1000;
        message('Recording · '+elapsed.toFixed(1)+' s / 30 s');
        if(elapsed>=30){busy(true);endRecording();}
      },100);
    }catch{
      stream?.getTracks().forEach(t=>t.stop());
      if(run===token){endRecording();busy(false);message('Microphone unavailable. Allow mic access or choose a file.',true);}
    }
  };
  function setEdge(key,n){
    stopListening();
    if(key==='start')a=Math.max(0,Math.min(n,b-S.min));
    else b=Math.min(data.length,Math.max(n,a+S.min));
    refresh();
  }
  const point=e=>{const r=wave.getBoundingClientRect();return left+Math.round(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*(right-left));};
  wave.onpointerdown=e=>{
    if(e.button!==0||dragEdge)return;
    stopListening();wave.setPointerCapture(e.pointerId);
    const n=point(e),distance=14*(right-left)/wave.clientWidth;
    dragEdge={id:e.pointerId,n,edge:Math.min(Math.abs(n-a),Math.abs(n-b))<=distance?(Math.abs(n-a)<Math.abs(n-b)?'start':'end'):null};
  };
  wave.onpointermove=e=>{
    if(e.pointerId!==dragEdge?.id)return;
    const n=point(e);
    if(dragEdge.edge)setEdge(dragEdge.edge,n);
    else if(Math.abs(n-dragEdge.n)>=S.min){a=Math.min(n,dragEdge.n);b=Math.max(n,dragEdge.n);refresh();}
  };
  wave.onlostpointercapture=wave.onpointercancel=wave.onpointerup=()=>{dragEdge=null;};
  for(const key of ['Start','End'])q('slice'+key).onchange=e=>{
    const v=e.target.valueAsNumber;
    if(Number.isFinite(v))setEdge(key.toLowerCase(),Math.round(v*S.rate));else refresh();
  };
  q('sliceReset').onclick=()=>{stopListening();a=0;b=data.length;refresh();};
  q('sliceLoop').onchange=q('sliceReverse').onchange=stopListening;
  q('placeSlice').onchange=refresh;
  q('sliceHear').onclick=async()=>{
    if(source){stopListening();return;}
    if(muted){message('Turn Sound on in the studio to preview.',true);return;}
    const run=++hearRun;
    try{
      const ac=await resumeEngine(synth);if(run!==hearRun)return;
      const reverse=q('sliceReverse').checked;
      source=ac.createBufferSource();source.buffer=S.buffer(ac,data,a,b,reverse);
      const gain=ac.createGain();gain.gain.value=.4;source.connect(gain).connect(output);
      source.loop=q('sliceLoop').checked;source.onended=stopListening;source.start();
      const from=ac.currentTime;
      q('sliceHear').textContent='■ Stop';
      function animateSlice(){
        if(run!==hearRun)return;
        paint();const g=wave.getContext('2d'),pos=((ac.currentTime-from)*S.rate)%(b-a);
        g.fillStyle='#fff';g.fillRect(((reverse?b-pos:a+pos)-left)*wave.width/(right-left),0,3,wave.height);
        frame=requestAnimationFrame(animateSlice);
      }
      animateSlice();
    }catch{stopListening();message('Could not preview audio. Try a shorter slice.',true);}
  };
  function commit(again){
    if(!data||(!editing&&b-a>remaining()))return;
    stopListening();
    const name=q('sliceName').value.trim()||'Sample';
    const sample={...(editing?editing.sample:{pcm:S.encode(data.subarray(a,b)),rate:S.rate,frames:b-a}),start:editing?a:0,end:editing?b:b-a,loop:q('sliceLoop').checked,reverse:q('sliceReverse').checked};
    if(editing){
      editing.name=name;editing.sample=sample;synth.sample=sample;refreshLayerControls();save();
    }else{
      const len=Math.min(limit(),Math.ceil((b-a)/S.rate*bpm/15+.12));
      addLayer('blank',{name,instrument:'sample',sample,params:[0,0,0,0,0,0],notes:q('placeSlice').checked?[{id:id(),m:60,start:0,len,vel:110}]:[]});
    }
    if(again&&!editing&&remaining()>=S.min&&layers.length<P.MAX_LAYERS&&saveStatus.parentElement.dataset.state==='saved'){
      const size=Math.min(b-a,remaining());
      a=b+S.min<=data.length?b:0;b=Math.min(data.length,a+size);
      viewport(0,data.length);
      q('sliceName').value=name.replace(/ (\d+)$/, '').slice(0,34)+' '+(Number(name.match(/ (\d+)$/)?.[1]||1)+1);
      q('placeSlice').checked=false;
      q('cancelSlice').textContent='Done';
      refresh();
      message('Added '+name+'. Choose another slice from this recording.');return;
    }
    dialog.close();
    setStatus(saveStatus.parentElement.dataset.state==='saved'?'Sample ready · C4 plays at original speed':'Not saved locally · use Project → Save a copy before closing');
  };
  q('commitSlice').onclick=()=>commit(false);
  q('moreSlices').onclick=()=>commit(true);
  q('newSample').onclick=()=>{q('addLayerMenu').open=false;open();};
  q('editSlice').onclick=()=>open(true);
  q('playSlice').onclick=async()=>{
    const engine=synth;
    if(muted||!layerAudible(activeLayer())){setStatus('Unmute this layer and turn sound on to preview.');return;}
    if(engine.demo&&!engine.demo.ended){engine.release(engine.demo,undefined,true);engine.demo=null;return;}
    try{
      const ac=await resumeEngine(engine);if(engine!==synth)return;
      const s=engine.sample;engine.demo=engine.voice(60,ac.currentTime,(s.end-s.start)/S.rate,110);
    }catch{setStatus('Audio unavailable');}
  };
  q('chooseAudio').onclick=()=>{q('audioFile').value='';q('audioFile').click();};
  q('audioFile').onchange=e=>read(e.target.files[0]);
  const drop=q('dropAudio');
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('over');};
  drop.ondragleave=()=>drop.classList.remove('over');
  drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');if(!q('chooseAudio').disabled)read(e.dataTransfer.files[0]);};
  dialog.onkeydown=e=>{
    if(e.code==='Space'&&!e.target.closest('button,input')&&data){e.preventDefault();if(!e.repeat)q('sliceHear').click();}
  };
  q('cancelSlice').onclick=q('closeSlice').onclick=()=>dialog.close();
  dialog.onclose=()=>{token++;endRecording();stopListening();data=peaks=editing=dragEdge=null;q('audioFile').value='';};
  window.addEventListener('pagehide',()=>{token++;endRecording();stopListening();});
})();

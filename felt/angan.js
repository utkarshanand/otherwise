/* Auditions own their audio graph. Only Keep or Add writes a sound to the project. */
(()=>{
  'use strict';
  const dialog=$('#sounds'),list=$('#soundsList'),source=$('#source'),info=$('#listenInfo');
  const families={harmonium:'Angan · Harmonium',piano:'Acoustic piano',ghost:'Ghost Keys',soft:'Soft Circuit',atmosphere:'Atmosphere'};
  const descriptions={
    angan:['Warm Alive','Two reeds swell together. Hold a key.'],
    lamp:['Warm Soft','A quieter edge and a slow breath.'],
    terrace:['Airy Alive','Bright reeds with a wavering tail.'],
    grand:['Warm Alive','A clear strike with a wooden body.'],
    felt:['Warm Soft','A muted hammer, close and gentle.'],
    upright:['Bright Alive','Crisp attack that cuts through.'],
    midnight:['Warm Soft','Rounded electric keys with an echo.'],
    distant:['Airy Soft','A faint chime that hangs back.'],
    tines:['Bright Alive','A short metallic ring.'],
    worn:['Warm Alive','Soft edges and unsteady pitch.'],
    haze:['Soft Airy','A smooth pad that slowly opens.'],
    after:['Warm Alive','Dark buzz with a moving edge.'],
    glass:['Bright Airy','A clear tone with trailing echoes.'],
    weight:['Warm Soft','Low and round. Try it for bass.'],
    velvet:['Soft Warm','A mellow, sustained synth.'],
    amber:['Warm Airy','A slow bloom behind your notes.'],
    room:['Soft Warm','A low, steady room tone.'],
    rain:['Airy Alive','A wash of tiny drops.'],
    city:['Warm Alive','A distant rolling hum.'],
    tape:['Bright Airy','A fine layer of hiss.'],
    wind:['Soft Airy','A breeze rising and falling.'],
    dream:['Soft Alive','A low shifting cloud.']
  };
  let adding,feeling,choice,runId=0,cleanup=()=>{},timer;
  function silence(){
    runId++;clearTimeout(timer);cleanup();cleanup=()=>{};
    $('#silenceSound').disabled=true;
  }
  const atmosphere=l=>l.instrument==='atmosphere';
  function message(l){
    return P.soundName(l)+' · '+(atmosphere(l)?'Continuous preview':instrument!=='atmosphere'&&notes.some(n=>n.start<limit())?'Your phrase · up to 2 bars':'Try a key below');
  }
  async function listen(original=false,key=null){
    silence();
    const token=runId,l=original?activeLayer():choice;
    const dt=60/bpm/4,mix=$('#inMix').checked&&key===null;
    const phrase=instrument==='atmosphere'&&!atmosphere(l)?[]:notes.filter(n=>n.start<limit());
    const start=phrase.length?Math.min(...phrase.map(n=>n.start)):0;
    const end=Math.min(limit(),start+2*BAR);
    const voices=[],hits=new Set();
    info.textContent=message(l);
    $('#silenceSound').disabled=false;
    try{
      await resumeEngine(synth);
      if(token!==runId)return;
      const bus=audioContext.createGain();bus.connect(output);
      cleanup=()=>{bus.disconnect();voices.forEach(v=>v.dispose());hits.forEach(h=>h.stop());};
      const kit=mix&&drumAudible()&&D.lastTick(drums,limit());
      if(kit)await ensureDrumSamples();
      if(token!==runId)return;
      const backing=mix?layers.filter(b=>(adding||b.id!==activeLayerId)&&layerAudible(b)):[];
      for(const b of [l,...backing]){
        const voice=new FeltSynth(b.params,bpm,b.instrument,b.envelope,b.sample);
        voices.push(voice);
        voice.setVolume(b===l?(mix&&!adding?activeLayer().volume:atmosphere(b)?30:75):b.volume);
        await voice.resume(audioContext,bus);
        if(token!==runId)return;
      }
      const t=audioContext.currentTime+.035;
      const audition=key!==null||!phrase.length?[{m:key??48+root,start,len:6,vel:96}]:phrase;
      const events=atmosphere(l)&&(!phrase.length||instrument!=='atmosphere')?
        [{m:60,start,len:end-start,vel:100}]:audition;
      [events,...backing.map(b=>b.notes)].forEach((part,i)=>{
        for(const n of part){
          const a=Math.max(start,n.start),z=Math.min(end,n.start+n.len);
          if(z>a)voices[i].voice(n.m,t+(a-start)*dt,(z-a-.12)*dt,n.vel);
        }
      });
      if(kit)for(let i=start;i<end;i++)for(const hit of D.hitsAt(drums,i)){
        playDrum(audioContext,bus,drumSamples,hit.voice,t+(i-start)*dt+D.swingOffset(drums,i,dt),hit.velocity,hits,drums.volume*(drums.levels?.[hit.voice]??100)/10000);
      }
      timer=setTimeout(silence,1000*((end-start)*dt+2));
    }catch(error){
      if(token===runId){silence();info.textContent='Could not play this preview. Try again with In mix off.';}
    }
  }
  function draw(){
    silence();list.replaceChildren();
    for(const option of [...source.options].slice(1)){
      if(source.value&&source.value!==option.value)continue;
      const kind=option.value;
      for(const [name,values] of Object.entries(P.bank(kind))){
        const [tags,description]=descriptions[name];
        if(feeling!=='All'&&!tags.includes(feeling))continue;
        const b=document.createElement('button');
        b.innerHTML='<small>'+families[kind]+'</small><strong>'+P.labels[name]+'</strong><span>'+description+'</span>';
        b.dataset.sound=name;
        function select(){
          list.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
          b.setAttribute('aria-pressed','true');
          choice={instrument:kind,preset:name,params:values.slice(),envelope:null};
          info.textContent=message(choice);
          $('#tryKeys').hidden=atmosphere(choice);
        }
        b.onclick=()=>{select();listen();};
        list.append(b);if(list.children.length===1)select();
      }
    }
    if(!list.children.length){
      info.textContent='No match. Try All feelings or another family.';
      $('#tryKeys').hidden=true;
    }
    $('#keepSound').disabled=$('#listenSound').disabled=!list.children.length;
    list.scrollTop=0;
  }
  function open(add){
    adding=add;
    if(add&&layers.length>=P.MAX_LAYERS){setStatus('Layer limit reached');return;}
    stop();stopWander();syncLayer();
    $('#soundMode').textContent=add?'New layer':'Change sound · '+activeLayer().name;
    $('#keepSound').textContent=add?'Add layer':'Keep sound';
    $('#originalSound').hidden=add;
    for(const id of ['recordSound','kitSound','blankSound'])$('#'+id).hidden=!add;
    source.replaceChildren(new Option('All sounds',''));
    for(const [kind,label] of Object.entries(families)){
      if(add||(kind==='atmosphere')===(instrument==='atmosphere'))source.add(new Option(label,kind));
    }
    $('#tryKeys').replaceChildren(...scales[mode].map(offset=>{
      const b=document.createElement('button'),m=48+root+offset;
      b.textContent=noteName(m);b.onclick=()=>listen(false,m);return b;
    }));
    $('#inMix').checked=false;
    $('#feelings button').click();dialog.showModal();
  }
  for(const tag of ['All','Warm','Soft','Airy','Bright','Alive']){
    const b=document.createElement('button');b.textContent=tag;
    b.onclick=()=>{
      feeling=tag;
      for(const chip of $('#feelings').children)chip.setAttribute('aria-pressed',String(chip===b));
      draw();
    };
    $('#feelings').append(b);
  }
  source.onchange=draw;
  dialog.onkeydown=e=>e.stopPropagation();
  dialog.oncancel=silence;
  dialog.onclose=silence;
  $('#cancelSound').onclick=()=>dialog.close();
  $('#originalSound').onclick=()=>listen(true);
  $('#listenSound').onclick=()=>listen();
  $('#silenceSound').onclick=silence;
  $('#recordSound').onclick=()=>{dialog.close();$('#newSample').click();};
  $('#kitSound').onclick=()=>{dialog.close();showDrums(true);};
  $('#blankSound').onclick=()=>{dialog.close();addLayer('blank');};
  $('#keepSound').onclick=()=>{
    silence();dialog.close();
    if(adding){
      const role={ghost:'melody',soft:'warm'}[choice.instrument]||choice.instrument;
      const base=P.labels[choice.preset];
      let name=base,index=2;
      while(layers.some(l=>l.name===name))name=base+' '+index++;
      addLayer(role,{...choice,name});
    }else{
      const before=snapshotSound();applySound(choice);
      commit(before,'Sound changed · '+P.soundName(activeLayer()));
    }
  };
  $('#addLayerMenu summary').onclick=e=>{e.preventDefault();open(true);};
  $('#changeSound').onclick=()=>open(false);

  const tips={
    p0:'Blend in a second reed for a fuller note.',
    p1:'Move the reeds slightly out of tune for a gentle shimmer.',
    p2:'Let more of the high reed buzz through.',
    p4:'Make air pressure rise and fall as the note holds.',
    p5:'Turn up the echo to move the sound farther away.'
  };
  const tip=$('#reedTips'),hint=tip.textContent;
  for(const [key,copy] of Object.entries(tips)){
    const input=$('#'+key),row=input.closest('.control');
    const show=()=>{if(instrument==='harmonium')tip.textContent=copy;};
    const reset=()=>{tip.textContent=hint;};
    row.addEventListener('pointerenter',show);row.addEventListener('pointerleave',reset);
    input.addEventListener('focus',show);input.addEventListener('input',show);
    input.addEventListener('blur',reset);
    const description=document.createElement('span');
    description.hidden=true;description.id=key+'-hint';description.textContent=copy;
    row.append(description);
  }
})();

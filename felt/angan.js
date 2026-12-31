/* Auditions own their audio graph. Only Keep or Add writes a sound to the project. */
(()=>{
  'use strict';
  const dialog=$('#sounds'),list=$('#soundsList'),source=$('#source'),info=$('#listenInfo');
  const families={harmonium:'Angan · Harmonium','piano-original':'Felt piano',rhythm:'Percussion',ghost:'Ghost Keys',soft:'Soft Circuit',atmosphere:'Atmosphere'};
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
  let adding,feeling,choice,runId=0,cleanup=()=>{},timer,tab='feeling',rhythmOnly=false;
  let favorites=new Set();try{favorites=new Set(JSON.parse(localStorage.getItem('felt-sound-favorites')||'[]'));}catch{}
  const rhythms={original:['After hours','Warm Rhythmic','Dusty electronic percussion'],tabla:['Baithak','Alive Rhythmic','Tabla-inspired resonant bass and ringing strokes']};
  const isRhythm=l=>l?.instrument==='rhythm';
  const collectionCopy='<div class="angan-cover" aria-hidden="true">angan.</div><div class="collection-copy"><h3>Some sounds take you somewhere.</h3><p>Angan explores the instruments of the Indian subcontinent and the feeling of home. Its first voices are the breathing reeds of a harmonium and the resonant strikes of a tabla. Each sound is a starting point for your own story.</p></div>';
  function setTab(next){
    tab=next;
    for(const [id,name] of [['byFeeling','feeling'],['byCollection','collection'],['byFavorite','favorite']])$('#'+id).setAttribute('aria-pressed',String(tab===name));
    $('#collectionStory').hidden=tab!=='collection';$('#collectionStory').innerHTML=tab==='collection'?collectionCopy:'';
    $('#source').hidden=tab!=='feeling';$('#feelings').hidden=tab!=='feeling';draw();
  }
  function silence(){
    runId++;clearTimeout(timer);cleanup();cleanup=()=>{};
    $('#silenceSound').disabled=true;
  }
  const atmosphere=l=>l.instrument==='atmosphere';
  function message(l){
    if(isRhythm(l))return (rhythms[l.preset]?.[0]||'Legacy kit')+' · '+(D.lastTick(drums,limit())?'Your rhythm · up to 2 bars':'Try the four strokes');
    return P.soundName(l)+' · '+(atmosphere(l)?'Continuous preview':instrument!=='atmosphere'&&notes.some(n=>n.start<limit())?'Your phrase · up to 2 bars':'Try a key below');
  }
  async function listen(original=false,key=null){
    silence();
    const token=runId,l=original?(rhythmOnly?{instrument:'rhythm',preset:drums.kit}:activeLayer()):choice;
    if(isRhythm(l)){
      const hits=new Set(),backing=[];try{
        await resumeEngine(synth);if(token!==runId)return;
        const entries=await getDrumKit(l.preset);if(token!==runId)return;
        const bus=audioContext.createGain();bus.gain.value=.75;bus.connect(output);
        cleanup=()=>{bus.disconnect();backing.forEach(v=>v.dispose());for(const h of hits)try{h.stop()}catch{};};
        const mix=$('#inMix').checked&&key===null;
        const parts=mix?layers.filter(b=>layerAudible(b)):[];
        for(const part of parts){const engine=new FeltSynth(part.params,bpm,part.instrument,part.envelope,part.sample);backing.push(engine);engine.setVolume(part.volume);await engine.resume(audioContext,bus);if(token!==runId)return;}
        const samples=Object.fromEntries(D.voices.map(v=>[v,entries[v].buffer])),t=audioContext.currentTime+.035,dt=60/bpm/4;
        const begin=drumPage*BAR,end=Math.min(limit(),begin+2*BAR);
        parts.forEach((part,i)=>{for(const n of part.notes){const a=Math.max(begin,n.start),z=Math.min(end,n.start+n.len);if(z>a)backing[i].voice(n.m,t+(a-begin)*dt,(z-a-.12)*dt,n.vel);}});
        let used=false;
        if(key!==null){playDrum(audioContext,bus,samples,D.voices[key],t,96,hits);used=true;}
        else for(let i=drumPage*BAR;i<Math.min(limit(),(drumPage+2)*BAR);i++)for(const hit of D.hitsAt(drums,i)){playDrum(audioContext,bus,samples,hit.voice,t+(i-drumPage*BAR)*dt,hit.velocity,hits);used=true;}
        if(!used)D.voices.forEach((v,i)=>playDrum(audioContext,bus,samples,v,t+i*.45,96,hits));
        info.textContent=message(l);$('#silenceSound').disabled=false;timer=setTimeout(silence,2*BAR*dt*1000+900);
      }catch(e){if(token===runId){silence();info.textContent='Could not audition this kit.';}}
      return;
    }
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
      cleanup=()=>{bus.disconnect();voices.forEach(v=>v.dispose());hits.forEach(h=>{try{h.stop()}catch{}});};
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
    silence();list.replaceChildren();choice=null;
    const allowed=[...source.options].slice(1).map(o=>o.value);
    let first=null;
    function card(kind,name,data,tags,description,label){
      if(tab==='feeling'&&source.value&&source.value!==kind)return;
      if(tab==='feeling'&&feeling!=='All'&&!tags.includes(feeling))return;
      if(tab==='collection'&&kind!=='harmonium'&&!(kind==='rhythm'&&name==='tabla'))return;
      const key=kind+'/'+name;
      if(tab==='favorite'&&!favorites.has(key))return;
      const entry=document.createElement('div');entry.className='sound-entry';
      const b=document.createElement('button');
      b.innerHTML='<small>'+(kind==='rhythm'&&name==='tabla'?'Angan · Tabla':families[kind])+'</small><strong>'+label+'</strong><span>'+description+'</span>';
      b.dataset.sound=name;
      function select(){
        list.querySelector('button[data-sound][aria-pressed=true]')?.setAttribute('aria-pressed','false');
        b.setAttribute('aria-pressed','true');choice={instrument:kind,preset:name,params:data?.slice()||null,envelope:null};
        info.textContent=message(choice);
        $('#tryKeys').hidden=atmosphere(choice);
        const pitches=isRhythm(choice)?D.voices.map((v,i)=>[FeltPercussion.label(name,v),i]):scales[mode].map(offset=>[noteName(48+root+offset),48+root+offset]);
        $('#tryKeys').replaceChildren(...pitches.map(([label,key])=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>listen(false,key);return b;}));
        $('#inMix').disabled=false;
        $('#keepSound').textContent=isRhythm(choice)?'Use rhythm kit':adding?'Add sound':'Keep sound';$('#keepSound').disabled=adding&&!isRhythm(choice)&&layers.length>=P.MAX_LAYERS;
      }
      b.onclick=()=>{select();listen();};
      const star=document.createElement('button');star.className='favorite';star.textContent=favorites.has(key)?'★':'☆';star.setAttribute('aria-pressed',String(favorites.has(key)));star.setAttribute('aria-label','Favourite '+label);
      star.onclick=()=>{if(favorites.has(key))favorites.delete(key);else favorites.add(key);try{localStorage.setItem('felt-sound-favorites',JSON.stringify([...favorites]));}catch{};star.textContent=favorites.has(key)?'★':'☆';star.setAttribute('aria-pressed',String(favorites.has(key)));if(tab==='favorite')draw();};
      entry.append(b,star);list.append(entry);if(!first)first=select;
    }
    for(const kind of allowed){
      if(kind==='rhythm'){
        for(const [name,[label,tags,description]] of Object.entries(rhythms))card(kind,name,null,tags,description,label);
      }else for(const [name,values] of Object.entries(P.bank(kind))){
        const [tags,description]=descriptions[name];card(kind,name,values,tags,description,P.labels[name]);
      }
    }
    if(first)first();else{info.textContent=tab==='favorite'?'Save a sound with its star to find it here.':'No matching sounds.';$('#tryKeys').hidden=true;}
    $('#listenSound').disabled=!first;$('#keepSound').disabled=!first||(adding&&!isRhythm(choice)&&layers.length>=P.MAX_LAYERS);
    list.scrollTop=0;
  }
  function open(add,collection=false,rhythm=false){
    adding=add;rhythmOnly=rhythm;
    stop();stopWander();syncLayer();
    $('#soundMode').textContent=rhythm?'Change rhythm kit':add?'New sound':'Change sound · '+activeLayer().name;
    $('#keepSound').textContent=add?'Add layer':'Keep sound';
    $('#originalSound').hidden=add;
    for(const id of ['recordSound','blankSound'])$('#'+id).hidden=!add;$('#kitSound').hidden=true;
    source.replaceChildren(new Option('All sounds',''));
    for(const [kind,label] of Object.entries(families)){
      if(rhythm?kind==='rhythm':add||kind!=='rhythm'&&(kind==='atmosphere')===(instrument==='atmosphere'))source.add(new Option(label,kind));
    }
    $('#tryKeys').replaceChildren(...scales[mode].map(offset=>{
      const b=document.createElement('button'),m=48+root+offset;
      b.textContent=noteName(m);b.onclick=()=>listen(false,m);return b;
    }));
    $('#inMix').checked=false;
    feeling='All';$('#feelings button').click();setTab(collection?'collection':'feeling');dialog.showModal();
  }
  for(const tag of ['All','Warm','Soft','Airy','Bright','Alive','Rhythmic']){
    const b=document.createElement('button');b.textContent=tag;
    b.onclick=()=>{
      feeling=tag;
      for(const chip of $('#feelings').children)chip.setAttribute('aria-pressed',String(chip===b));
      draw();
    };
    $('#feelings').append(b);
  }
  source.onchange=draw;$('#byFeeling').onclick=()=>setTab('feeling');$('#byCollection').onclick=()=>setTab('collection');$('#byFavorite').onclick=()=>setTab('favorite');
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
    if(isRhythm(choice)){setDrumKit(choice.preset);showDrums(true);return;}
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
  $('#collectionCurrent').onclick=()=>open(true,true);
  $('#changeDrumKit').onclick=()=>open(false,false,true);
  $('#drumCollection').onclick=()=>open(true,true);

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

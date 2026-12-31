/* Auditions own their audio graph. Only Keep or Add writes a sound to the project. */
(()=>{
  'use strict';
  const dialog=$('#sounds'),list=$('#soundsList'),info=$('#listenInfo');
  const families={'piano-original':'Piano',harmonium:'Harmonium',ghost:'Electric keys',soft:'Synths',atmosphere:'Atmosphere',rhythm:'Percussion'};
  const collections={
    angan:{name:'Angan',line:'Somewhere we belong.',story:'An exploration of memory, heritage and the familiarity of home. Breathing reeds and resonant strokes, reimagined for the music we haven’t made yet.',kinds:['harmonium','rhythm'],includes:(k,n)=>k==='harmonium'||k==='rhythm'&&n==='tabla'},
    ghost:{name:'Ghost Keys',line:'Somewhere between here and elsewhere.',story:'Exploring distance, uncertainty and the spaces between dreams and reality. Electric keys that shimmer, drift and linger.',kinds:['ghost'],includes:k=>k==='ghost'},
    stillroom:{name:'Stillroom',line:'A little closer.',story:'An exploration of intimacy, vulnerability and the beauty of sounds that barely need to speak. Our first voices are struck strings, heard close enough to feel their movement.',kinds:['piano-original'],includes:k=>k==='piano-original'}
  };
  const feelings=['Warm','Soft','Airy','Bright','Alive','Rhythmic'];
  const familyRoutes=[['piano-original','Piano'],['harmonium','Harmonium'],['ghost','Electric keys'],['soft','Synths'],['bass','Bass'],['rhythm','Percussion'],['atmosphere','Atmosphere']];
  const collectionFor=(kind,name)=>Object.entries(collections).find(([,c])=>c.includes(kind,name))?.[0];
  let allowed=[],route='home',filter='';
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
  let adding,choice,runId=0,cleanup=()=>{},timer,rhythmOnly=false;
  let favorites=new Set();try{favorites=new Set(JSON.parse(localStorage.getItem('felt-sound-favorites')||'[]'));}catch{}
  const rhythms={original:['After hours','Warm Rhythmic','Dusty electronic percussion'],tabla:['Baithak','Alive Rhythmic','Tabla-inspired resonant bass and ringing strokes']};
  const isRhythm=l=>l?.instrument==='rhythm';
  const home=$('#libraryHome'),story=$('#collectionStory'),footer=$('#soundAudition');
  function navigate(next,value=''){
    silence();choice=null;route=next;filter=value;
    home.hidden=next!=='home';list.hidden=next==='home';footer.hidden=true;
    $('#soundBack').hidden=next==='home';
    story.hidden=next!=='collection';
    $('#soundTitle').textContent=next==='home'?'Find your sound.':next==='collection'?collections[value].name:next==='family'?familyRoutes.find(([id])=>id===value)?.[1]:next==='feeling'?value: 'Favourites';
    if(next==='collection'){
      const c=collections[value];story.innerHTML='<div class="collection-cover cover-'+value+'" aria-hidden="true"></div><div class="collection-copy"><h3>'+c.line+'</h3><p>'+c.story+'</p></div>';
    }else story.replaceChildren();
    if(next==='home'){drawHome();list.replaceChildren();home.scrollTop=0;}
    else draw();
  }
  function link(label,handler,attrs={}){
    const b=document.createElement('button');b.textContent=label;Object.assign(b.dataset,attrs);b.onclick=handler;return b;
  }
  function drawHome(){
    const shelves=$('#libraryCollections');shelves.replaceChildren();
    for(const [id,c] of Object.entries(collections)){
      if(!c.kinds.some(k=>allowed.includes(k))||rhythmOnly&&id!=='angan')continue;
      const b=link('',()=>navigate('collection',id),{collection:id});b.className='collection-tile cover-'+id;
      b.innerHTML='<span class="cover-text"><strong>'+c.name+'</strong><small>'+c.line+'</small></span>';
      shelves.append(b);
    }
    $('#collectionShelf').hidden=!shelves.childElementCount;
    const familiesList=$('#libraryFamilies');familiesList.replaceChildren();
    for(const [id,label] of familyRoutes){
      if(!allowed.includes(id==='bass'?'soft':id))continue;
      const b=link(label,()=>navigate('family',id),{family:id});
      if(id==='atmosphere'){b.classList.add('atmosphere-route');const hint=document.createElement('small');hint.textContent='Score a scene · create space';b.append(hint);}
      familiesList.append(b);
    }
    const chips=$('#feelings');chips.replaceChildren();
    for(const tag of feelings)if(availableSounds().some(s=>s.tags.includes(tag)))chips.append(link(tag,()=>navigate('feeling',tag),{feeling:tag}));
  }
  function availableSounds(){
    return allowed.flatMap(kind=>kind==='rhythm'?Object.entries(rhythms).map(([name,[label,tags,description]])=>({kind,name,data:null,tags,description,label})):Object.entries(P.bank(kind)).map(([name,data])=>{
      const [tags,description]=descriptions[name];return {kind,name,data,tags,description,label:P.labels[name]};
    }));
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
    footer.hidden=true;
    let count=0,lastGroup=null;
    function card(kind,name,data,tags,description,label){
      if(route==='feeling'&&!tags.includes(filter))return;
      if(route==='family'&&(filter==='bass'?kind!=='soft'||name!=='weight':kind!==filter))return;
      if(route==='collection'&&!collections[filter].includes(kind,name))return;
      const key=kind+'/'+name;
      if(route==='favorite'&&!favorites.has(key))return;
      const collection=collectionFor(kind,name);
      if(route==='collection'&&filter==='angan'&&lastGroup!==kind){
        const group=document.createElement('h3');group.className='sound-group';group.textContent=kind==='rhythm'?'Tabla':families[kind];list.append(group);lastGroup=kind;
      }
      const entry=document.createElement('div');entry.className='sound-entry';
      const b=document.createElement('button');
      b.innerHTML='<small>'+(collection?collections[collection].name+' · ':'')+(kind==='rhythm'&&name==='tabla'?'Tabla':families[kind])+'</small><strong>'+label+'</strong><span>'+description+'</span>';
      b.dataset.sound=name;b.setAttribute('aria-pressed','false');
      function select(){
        list.querySelector('button[data-sound][aria-pressed=true]')?.setAttribute('aria-pressed','false');
        b.setAttribute('aria-pressed','true');choice={instrument:kind,preset:name,params:data?.slice()||null,envelope:null};
        footer.hidden=false;$('#listenSound').disabled=false;info.textContent=message(choice);
        $('#tryKeys').hidden=atmosphere(choice);
        const pitches=isRhythm(choice)?D.voices.map((v,i)=>[FeltPercussion.label(name,v),i]):scales[mode].map(offset=>[noteName(48+root+offset),48+root+offset]);
        $('#tryKeys').replaceChildren(...pitches.map(([label,key])=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>listen(false,key);return b;}));
        $('#inMix').disabled=false;
        $('#keepSound').textContent=isRhythm(choice)?'Use rhythm kit':adding?'Add sound':'Keep sound';$('#keepSound').disabled=adding&&!isRhythm(choice)&&layers.length>=P.MAX_LAYERS;
      }
      b.onclick=()=>{select();b.scrollIntoView({block:'nearest',inline:'nearest'});listen();};
      const star=document.createElement('button');star.className='favorite';star.textContent=favorites.has(key)?'★':'☆';star.setAttribute('aria-pressed',String(favorites.has(key)));star.setAttribute('aria-label','Favourite '+label);
      star.onclick=()=>{if(favorites.has(key))favorites.delete(key);else favorites.add(key);try{localStorage.setItem('felt-sound-favorites',JSON.stringify([...favorites]));}catch{};star.textContent=favorites.has(key)?'★':'☆';star.setAttribute('aria-pressed',String(favorites.has(key)));if(route==='favorite'&&!favorites.has(key)){draw();}};
      entry.append(b,star);list.append(entry);count++;
    }
    for(const s of availableSounds())card(s.kind,s.name,s.data,s.tags,s.description,s.label);
    if(!count){const empty=document.createElement('p');empty.className='library-empty';empty.textContent=route==='favorite'?'Save a sound with its star to find it here.':'No compatible sounds here.';list.append(empty);}
    list.scrollTop=0;
  }
  function open(add,collection=null,rhythm=false){
    adding=add;rhythmOnly=rhythm;
    stop();stopWander();syncLayer();
    $('#soundMode').textContent=rhythm?'Change rhythm kit':add?'New sound':'Change sound · '+activeLayer().name;
    $('#originalSound').hidden=add;
    for(const id of ['recordSound','blankSound'])$('#'+id).hidden=!add;
    allowed=Object.keys(families).filter(kind=>rhythm?kind==='rhythm':add||kind!=='rhythm'&&(kind==='atmosphere')===(instrument==='atmosphere'));
    $('#inMix').checked=false;
    navigate(collection?'collection':rhythm||allowed.length===1?'family':'home',collection||allowed[0]);
    dialog.showModal();
  }
  $('#soundBack').onclick=()=>navigate('home');
  $('#byFavorite').onclick=()=>navigate('favorite');
  dialog.onkeydown=e=>e.stopPropagation();
  dialog.oncancel=silence;
  dialog.onclose=silence;
  $('#cancelSound').onclick=()=>dialog.close();
  $('#originalSound').onclick=()=>listen(true);
  $('#listenSound').onclick=()=>listen();
  $('#silenceSound').onclick=silence;
  $('#recordSound').onclick=()=>{dialog.close();$('#newSample').click();};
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
  $('#collectionCurrent').onclick=()=>open(true,collectionFor(instrument,preset));
  $('#changeDrumKit').onclick=()=>open(false,null,true);
  $('#drumCollection').onclick=()=>open(true,'angan');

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

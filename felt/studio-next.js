/* Direct rhythm interaction and layer-local controls. */
(()=>{
  const q=$,fp=FeltPercussion;
  q('#drumEditButton').onclick=()=>{if(q('#drumPanel').hidden&&arrRange?.tracks.includes('@drums'))drumPage=arrRange.start/BAR;showDrums(q('#drumPanel').hidden);};
  q('#timingLabel').title='Tempo tells you how many beats happen each minute. Key and scale guide your playable notes.';
  q('#drumTrackMute').onclick=()=>q('#drumMute').click();
  q('#drumTrackSolo').onclick=()=>q('#drumSolo').click();
  q('#drumTrackVolume').oninput=e=>{drums.volume=+e.target.value;q('#drumVolume').value=drums.volume;refreshAudio();save();};
  q('#drumTrackVolume').title='Volume for the rhythm layer';
  let tapping=false,tapStart=0;
  const updatePads=()=>{
    q('#drumCollection').hidden=drums.kit!=='tabla';
    const children=[...q('#kitPreview').children];
    D.voices.forEach((v,i)=>{const b=children[i];if(!b)return;b.textContent=fp.label(drums.kit,v)+' · '+(i+1);b.title=fp.hint(drums.kit,v);b.onclick=()=>tap(v);});
  };
  const tap=voice=>{
    if(!tapping){previewDrum(voice,+q('#drumVelocity').value);return;}
    const stepMs=60000/bpm/4;const tick=playing&&lastVisual?Math.min(limit()-1,lastVisual.tick+Math.round(Math.max(0,audioContext.currentTime-lastVisual.time)*1000/stepMs)):drumPage*BAR+(Math.round((performance.now()-tapStart)/stepMs)%BAR);
    const velocity=+q('#drumVelocity').value,next=D.load(drums);
    next.hits[voice][tick]=velocity;drumChange(next);
    if(playing&&audioContext&&drumSamples&&drumKitLoaded===drums.kit)playDrum(audioContext,drumBus,drumSamples,voice,audioContext.currentTime,velocity,drumSources,drums.levels[voice]/100);
    else previewDrum(voice,velocity);
  };
  q('#tapRhythm').onclick=async()=>{
    tapping=!tapping;if(tapping)tapStart=performance.now();q('#tapRhythm').setAttribute('aria-pressed',String(tapping));q('#tapHelp').hidden=!tapping;
    if(tapping&&!playing){
      // Empty arrangements can still be tapped on the selected bar; no silent transport required.
      if(D.lastTick(drums,limit())||layers.some(l=>l.notes.length))q('#play').click();
    }
  };
  document.addEventListener('keydown',e=>{
    if(q('#drumPanel').hidden||q('#sounds').open||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,textarea,select,dialog')||! /^[1-4]$/.test(e.key))return;
    e.preventDefault();e.stopPropagation();tap(D.voices[Number(e.key)-1]);
  },true);
  const patterns={sparse:[[0,8],[4,12],[2,10],[]],steady:[[0,8,10],[4,12],[0,2,4,6,8,10,12,14],[15]],restless:[[0,3,8,11],[4,7,12],[1,2,5,6,9,10,13,14],[15]]};
  q('#useRhythm').onclick=()=>{
    const pattern=patterns[q('#rhythmIdea').value];if(!pattern)return;
    if(drumBarCount(drumPage)&&!confirm('Replace hits in the selected rhythm bar?'))return;
    const next=D.load(drums);
    D.voices.forEach((v,i)=>{next.hits[v].fill(0,drumPage*BAR,(drumPage+1)*BAR);for(const t of pattern[i])next.hits[v][drumPage*BAR+t]=t%4===0?102:79;});
    drumChange(next);setStatus('Starting rhythm placed · edit any hit');
  };
  // Refresh the playable pads whenever the selected kit or panel changes.
  const observer=new MutationObserver(updatePads);
  observer.observe(q('#drumSoundName'),{childList:true,subtree:true});observer.observe(q('#drumInspector'),{attributes:true,attributeFilter:['hidden']});
  updatePads();
})();

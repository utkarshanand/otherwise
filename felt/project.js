/* Layer data and migration. No DOM, storage or audio dependencies. */
(function(root,factory){
  const project=factory(typeof module==='object'&&module.exports?require('./model.js'):root.FeltModel,typeof module==='object'&&module.exports?require('./envelope.js'):root.FeltEnvelope);
  if(typeof module==='object'&&module.exports)module.exports=project;else root.FeltProject=project;
})(globalThis,function(M,E){
  const S=typeof module==='object'&&module.exports?require('./sample.js'):globalThis.FeltSample;
  'use strict';
  const STORAGE='felt-studio-070', MAX_LAYERS=8;
  const presets={haze:[37,28,34,48,24,42],after:[72,34,22,22,36,32],glass:[16,14,75,35,18,55],weight:[50,18,19,8,10,9],velvet:[40,32,26,38,12,25],amber:[27,38,38,64,15,42]};
  const reeds={angan:[56,18,57,34,38,12],lamp:[29,6,32,55,20,7],terrace:[72,35,76,20,53,29]};
  const pianoPresets={grand:[55,50,72,45,45,12],felt:[26,50,38,55,55,22],upright:[67,50,58,32,35,8]};
  const ghostPresets={midnight:[42,25,45,48,20,65],distant:[25,45,30,65,32,80],tines:[75,12,68,24,12,30],worn:[28,32,36,42,12,22]};
  // Index 3 identifies the underlying texture even after a preset is customized.
  const atmospherePresets={room:[48,72,48,0,18,24],rain:[70,45,60,20,45,42],city:[58,65,50,40,32,35],tape:[64,36,50,60,8,12],wind:[60,55,50,80,72,48],dream:[40,70,50,100,28,78]};
  const labels={angan:"Courtyard",lamp:"Lamplight",terrace:"Open terrace",haze:'Haze',after:'After hours',glass:'Glass',weight:'Weight',midnight:'Midnight',distant:'Distant',tines:'Tines',velvet:'Velvet',amber:'Amber pad',worn:'Worn keys',grand:'Natural grand',felt:'Soft piano',upright:'Bright piano',room:'Empty room',rain:'Distant rain',city:'City hum',tape:'Tape hiss',wind:'Soft wind',dream:'Dream haze',custom:'Custom'};
  const colors=['#c9ac8e','#92b6ae','#ac9dc9','#c49292','#a9b98c','#85a6c7','#d2b77d','#c4a3b5'];
  const bank=instrument=>instrument==="harmonium"?reeds:['piano','piano-original'].includes(instrument)?pianoPresets:instrument==='atmosphere'?atmospherePresets:instrument==='ghost'?ghostPresets:presets;
  const instrumentName=instrument=>instrument==="harmonium"?"Angan harmonium":instrument==='sample'?'Sampler':instrument==='piano-original'?'Felt piano':instrument==='piano'?'Legacy acoustic piano':instrument==='atmosphere'?'Atmosphere':instrument==='ghost'?'Ghost Keys':'Soft Circuit';
  const soundName=l=>l.instrument==='sample'?'Sample · '+((l.sample.end-l.sample.start)/S.rate).toFixed(2)+' s':instrumentName(l.instrument)+' · '+labels[l.preset];
  function layer(raw,makeId,index=0){
    const instrument=raw.instrument==="harmonium"?"harmonium":raw.instrument==='sample'?'sample':raw.instrument==='piano-original'?'piano-original':raw.instrument==='piano'?'piano':raw.instrument==='atmosphere'?'atmosphere':raw.instrument==='ghost'?'ghost':'soft', choices=bank(instrument);
    const preset=Object.hasOwn(choices,raw.preset)?raw.preset:raw.preset==='custom'?'custom':Object.keys(choices)[0];
    const params=Array.isArray(raw.params)&&raw.params.length===6?raw.params.map(x=>M.clamp(Number(x)||0,0,100)):(choices[preset]||Object.values(choices)[0]).slice();
    return {id:typeof raw.id==='string'&&raw.id?raw.id:makeId(),name:typeof raw.name==='string'&&raw.name.trim()?raw.name.trim().slice(0,40):'Layer '+(index+1),
      instrument,preset,params,...(instrument==='sample'?{sample:S.load(raw.sample)}:{}),envelope:E.normalize(raw.envelope),notes:M.normalize(raw.notes,makeId),
      volume:raw.volume==null?100:M.clamp(Math.round(Number(raw.volume)||0),0,150),muted:raw.muted===true,solo:raw.solo===true,
      color:colors.includes(raw.color)?raw.color:colors[index%colors.length]};
  }
  function load(data,format,makeId,scales){
    data=data||{};
    const bpm=M.clamp(Number(data.bpm)||84,45,200),root=M.clamp(Math.round(Number(data.root??5)||0),0,11),
      mode=Object.hasOwn(scales,data.mode)?data.mode:'minor',barCount=M.BAR_COUNTS.includes(Number(data.barCount))?Number(data.barCount):8;
    let layers;
    if(format===70){
      if(!Array.isArray(data.layers)||!data.layers.length||data.layers.length>MAX_LAYERS||data.layers.some(l=>!l||typeof l!=='object'))throw new Error('Invalid layered project');
      layers=data.layers.map((l,i)=>layer(l,makeId,i));
      const seen=new Set();for(const l of layers){if(seen.has(l.id))l.id=makeId();seen.add(l.id);}
    }else{
      const notes=format===30||format===20?M.migratePattern(data.pattern,format,makeId,root,scales[mode]):data.notes;
      layers=[layer({...data,id:undefined,name:'Layer 1',notes,preset:data.preset??(data.instrument==='ghost'?'midnight':'haze')},makeId)];
    }
    if(layers.some(l=>l.sample)&&layers.reduce((n,l)=>n+(l.sample?.frames||0),0)>S.max)throw new Error('Sample audio exceeds 20 seconds.');
    return {schema:7,finish:['natural','balanced','present'].includes(data.finish)?data.finish:'balanced',name:typeof data.name==='string'?data.name.slice(0,80):'',bpm,root,mode,barCount,layers,activeLayerId:layers.find(l=>l.id===data.activeLayerId)?.id||layers[0].id};
  }
  function addLayer(layers,role,makeId){
    if(layers.length>=MAX_LAYERS)return null;
    const choices={harmonium:["Angan","harmonium","angan"],piano:['Piano','piano-original','grand'],'piano-original':['Piano','piano-original','grand'],melody:['Melody','ghost','tines'],atmosphere:['Atmosphere','atmosphere','room'],pad:['Atmospheric pad','soft','haze'],bass:['Bass','soft','weight'],warm:['Warm synth','soft','velvet'],blank:['Layer','soft','haze']};
    const [base,instrument,preset]=choices[role]||choices.blank;
    let name=role==='blank'?'Layer '+(layers.length+1):base,n=2;
    while(layers.some(l=>l.name===name))name=base+' '+n++;
    const color=colors.find(c=>!layers.some(l=>l.color===c))||colors[layers.length%colors.length];
    return layer({name,instrument,preset,color,volume:role==='atmosphere'?30:75},makeId,layers.length);
  }
  // Atmosphere clips use a pitch-neutral sentinel in the shared timeline model.
  // Toggle one bar, merging contiguous clips to avoid retriggering the texture.
  function atmosphereBar(notes,bar,makeId){
    const a=bar*M.BAR,b=a+M.BAR;
    const on=M.inRange(notes,a,b).length>0;
    const next=M.removeRange(notes,a,b,makeId);
    if(!on)next.push({id:makeId(),m:60,start:a,len:M.BAR,vel:100});
    const merged=[];
    for(const n of next.sort((x,y)=>x.start-y.start)){
      const prev=merged.at(-1);
      if(prev&&M.end(prev)>=n.start)prev.len=Math.max(M.end(prev),M.end(n))-prev.start;
      else merged.push({...n,m:60});
    }
    return merged;
  }
  function loopEnd(layers,limit){
    let last=0;for(const l of layers)for(const n of l.notes)if(n.start<limit)last=Math.max(last,M.end(n));
    return Math.min(limit,Math.max(M.BAR,Math.ceil(last/M.BAR)*M.BAR));
  }
  const audible=(l,layers,muted=false)=>!muted&&!l.muted&&(!layers.some(o=>o.solo)||l.solo);
  return Object.freeze({STORAGE,MAX_LAYERS,presets,ghostPresets,pianoPresets,atmospherePresets,atmosphereBar,labels,colors,bank,instrumentName,soundName,load,addLayer,loopEnd,audible});
});

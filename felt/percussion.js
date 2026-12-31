/* Felt original deterministic percussion synthesis: isolated strikes, no recordings. */
(function(root){
'use strict';
const duration={kick:.65,snare:.36,hat:.13,open:.7},tablaDuration={kick:.62,snare:.23,hat:.48,open:.65};
const names={original:'After hours',tabla:'Angan · Tabla — Baithak',legacy:'Legacy drum kit'};
const labels={kick:'Kick',snare:'Snare',hat:'Closed hat',open:'Open hat'},bols={kick:'Ge',snare:'Na',hat:'Tin',open:'Dha'};
const hints={kick:'Ge · low, resonant bayan stroke',snare:'Na · dry, sharp dayan rim stroke',hat:'Tin · ringing dayan stroke',open:'Dha · combined bass and rim strokes'};
function strike(kit,voice,rate=48000){
  const tabla=kit==='tabla',n=Math.round(rate*(tabla?tablaDuration:duration)[voice]),data=new Float32Array(n);
  let seed=0x7a83f21,prev=0,phase=0;
  for(let i=0;i<n;i++){
    const t=i/rate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1,high=noise-prev;prev=noise;
    let val=0;
    if(tabla){
      phase+=2*Math.PI*(88+66*Math.exp(-t/0.045))/rate;
      const bass=(Math.sin(phase)+.16*Math.sin(phase*2.08))*Math.exp(-t/.155);
      const rim=(Math.sin(2*Math.PI*272*t)*.40*Math.exp(-t/.052)+Math.sin(2*Math.PI*542*t)*.29*Math.exp(-t/.032)+Math.sin(2*Math.PI*1157*t)*.17*Math.exp(-t/.016)+noise*.27*Math.exp(-t/.009));
      const ring=(.56*Math.sin(2*Math.PI*262*t)*Math.exp(-t/.115)+.25*Math.sin(2*Math.PI*524.6*t)*Math.exp(-t/.078)+.13*Math.sin(2*Math.PI*798*t)*Math.exp(-t/.041)+.07*noise*Math.exp(-t/.012));
      val=voice==='kick'?bass:voice==='snare'?rim:voice==='hat'?ring:.62*bass+.8*rim;
    }else if(voice==='kick'){
      phase+=2*Math.PI*(48+112*Math.exp(-t/.023))/rate;
      val=.91*Math.sin(phase)*Math.exp(-t/.13)+.16*noise*Math.exp(-t/.009);
    }else if(voice==='snare'){
      val=.65*high*Math.exp(-t/.065)+.45*Math.sin(2*Math.PI*179*t)*Math.exp(-t/.046)+.14*Math.sin(2*Math.PI*309*t)*Math.exp(-t/.022);
    }else{
      val=.5*high*Math.exp(-t/(voice==='hat'?.026:.16));
      for(const f of [3217,4711,6487,7901])val+=.065*Math.sin(2*Math.PI*f*t)*Math.exp(-t/(voice==='hat'?.021:.11));
    }
    data[i]=val*Math.min(1,t/.0018)*Math.min(1,(n-i)/(rate*.015));
  }
  let peak=0;for(const x of data)peak=Math.max(peak,Math.abs(x));
  if(peak>0)for(let i=0;i<n;i++)data[i]*=.83/peak;
  return data;
}
function buffer(ac,kit,voice){const data=strike(kit,voice,ac.sampleRate),b=ac.createBuffer(1,data.length,ac.sampleRate);b.copyToChannel(data,0);return b;}
root.FeltPercussion=Object.freeze({strike,buffer,names,label:(kit,v)=>(kit==='tabla'?bols:labels)[v],hint:(kit,v)=>kit==='tabla'?hints[v]:labels[v]});
})(globalThis);

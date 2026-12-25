/* Offline finishing: stereo-linked peak protection and gated loudness estimation.
   Processes only rendered project audio; no note generation or audio dependencies. */
(function(root,factory){
  const F=factory();if(typeof module==='object'&&module.exports)module.exports=F;else root.FeltFinish=F;
})(globalThis,function(){
  'use strict';
  const modes=Object.freeze({natural:{label:'As mixed',target:null},balanced:{label:'Balanced',target:-16},present:{label:'More presence',target:-12}});
  const normalize=value=>Object.hasOwn(modes,value)?value:'balanced';
  const db=x=>20*Math.log10(Math.max(x,1e-12)),linear=x=>10**(x/20);
  const ceiling=linear(-1.5);
  // BS.1770 K weighting at the studio's fixed 48 kHz sample rate (stereo).
  const shelf=[1.53512485958697,-2.69169618940638,1.19839281085285,-1.69065929318241,.73248077421585];
  const highpass=[1,-2,1,-1.99004745483398,.99007225036621];
  function measure(buffer){
    if(buffer.sampleRate!==48000||buffer.numberOfChannels!==2)throw new Error('Finishing requires 48 kHz stereo.');
    const a=buffer.getChannelData(0),b=buffer.getChannelData(1);
    const hop=4800,energies=[],states=Array.from({length:2},()=>[0,0,0,0]);let peak=0,energy=0,count=0;
    function filtered(x,c){
      const s=states[c],y=shelf[0]*x+s[0];s[0]=shelf[1]*x-shelf[3]*y+s[1];s[1]=shelf[2]*x-shelf[4]*y;
      const z=highpass[0]*y+s[2];s[2]=highpass[1]*y-highpass[3]*z+s[3];s[3]=highpass[2]*y-highpass[4]*z;return z;
    }
    for(let i=0;i<a.length;i++){
      const l=Number.isFinite(a[i])?a[i]:0,r=Number.isFinite(b[i])?b[i]:0;peak=Math.max(peak,Math.abs(l),Math.abs(r));
      const x=filtered(l,0),y=filtered(r,1);energy+=x*x+y*y;count++;
      if(count===hop){energies.push(energy/hop);energy=0;count=0;}
    }
    const blocks=[];
    for(let i=3;i<energies.length;i++)blocks.push((energies[i]+energies[i-1]+energies[i-2]+energies[i-3])/4);
    if(!blocks.length&&a.length)blocks.push((energies.reduce((sum,e)=>sum+e*hop,0)+energy)/a.length);
    const loud=e=>e>0?-.691+10*Math.log10(e):-Infinity;
    const absolute=blocks.filter(e=>loud(e)>-70);
    const average=xs=>xs.reduce((sum,x)=>sum+x,0)/xs.length;
    const threshold=absolute.length?loud(average(absolute))-10:-Infinity;
    const gated=absolute.filter(e=>loud(e)>threshold);
    return {lufs:gated.length?loud(average(gated)):null,peak,peakDb:peak?db(peak):null};
  }
  function finish(buffer,mode){
    mode=normalize(mode);const before=measure(buffer),target=modes[mode].target;
    if(!before.peak)return {before,after:before,gainDb:0,limited:false,mode};
    // A ceiling alone is not a loudness target. Preserve dynamics when asked,
    // otherwise use bounded gain and a linked short-lookahead peak limiter.
    const gainDb=target===null?Math.min(0,db(ceiling/before.peak)):before.lufs===null?0:Math.max(-24,Math.min(24,target-before.lufs));
    const gain=linear(gainDb),a=buffer.getChannelData(0),b=buffer.getChannelData(1),block=240;
    const n=Math.ceil(a.length/block),needs=new Float32Array(n);let limited=false;
    for(let j=0;j<n;j++){
      let peak=0;for(let i=j*block;i<Math.min(a.length,(j+1)*block);i++)peak=Math.max(peak,Math.abs(Number.isFinite(a[i])?a[i]:0),Math.abs(Number.isFinite(b[i])?b[i]:0));
      needs[j]=Math.min(1,ceiling/(peak*gain||1));if(needs[j]<.99999)limited=true;
    }
    let previous=needs[0]??1;
    const release=1-Math.exp(-block/(48000*.10));
    for(let j=0;j<n;j++){
      const start=Math.min(previous,needs[j]),end=Math.min(needs[j],needs[j+1]??1,start+(1-start)*release);
      const first=j*block,last=Math.min(a.length,first+block);
      for(let i=first;i<last;i++){
        const g=gain*(start+(end-start)*(i-first)/Math.max(1,last-first-1));
        a[i]=Math.max(-ceiling,Math.min(ceiling,(Number.isFinite(a[i])?a[i]:0)*g));
        b[i]=Math.max(-ceiling,Math.min(ceiling,(Number.isFinite(b[i])?b[i]:0)*g));
      }
      previous=end;
    }
    return {before,after:measure(buffer),gainDb,limited,mode};
  }
  return Object.freeze({modes,normalize,measure,finish,ceiling});
});

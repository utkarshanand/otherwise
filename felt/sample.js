/* Short, project-local samples. Only the selected audio goes into project files. */
(function(root){
  'use strict';
  const rate=32000,min=320,max=20*rate;
  function encode(data){
    const bytes=new Uint8Array(data.length*2),view=new DataView(bytes.buffer);
    for(let i=0;i<data.length;i++)view.setInt16(i*2,Math.round(Math.max(-1,Math.min(1,data[i]))*32767),true);
    let text='';
    for(let i=0;i<bytes.length;i+=16384)text+=String.fromCharCode(...bytes.subarray(i,i+16384));
    return btoa(text);
  }
  function load(raw){
    const fail=()=>{throw new Error('Invalid or incomplete sample audio.')};
    if(!raw||typeof raw.pcm!=='string'||raw.pcm.length>Math.ceil(max*2/3)*4||raw.rate!==rate)fail();
    let bytes;
    try{bytes=atob(raw.pcm)}catch{fail()}
    const frames=bytes.length/2;
    if(!Number.isInteger(frames)||frames<min||frames>max||!Number.isInteger(raw.start)||!Number.isInteger(raw.end)||
       raw.start<0||raw.end>frames||raw.end-raw.start<min)fail();
    return {pcm:raw.pcm,rate,frames,start:raw.start,end:raw.end,reverse:raw.reverse===true,loop:raw.loop===true};
  }
  function decode(s,full=false){
    const bytes=atob(s.pcm),length=full?s.frames:s.end-s.start,values=new Float32Array(length);
    for(let i=0;i<length;i++){
      const n=2*(full?i:s.reverse?s.end-i-1:s.start+i);
      values[i]=((bytes.charCodeAt(n)|bytes.charCodeAt(n+1)<<8)<<16>>16)/32768;
    }
    return values;
  }
  function buffer(ac,data,start,end,reverse){
    const size=end-start,out=ac.createBuffer(1,size,rate),wave=out.getChannelData(0);
    // A short ramp on either edge softens discontinuities at cuts and loop seams.
    const fade=Math.min(64,Math.floor(size/8));
    for(let i=0;i<size;i++)wave[i]=data[reverse?end-1-i:start+i]*Math.min(1,i/fade,(size-1-i)/fade);
    return out;
  }
  const api=Object.freeze({rate,min,max,encode,load,decode,buffer});
  if(typeof module==='object'&&module.exports)module.exports=api;else root.FeltSample=api;
})(globalThis);

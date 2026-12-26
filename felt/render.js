/* Audio rendering helpers. The only scheduled events are the user's project events. */
(function(root,factory){
  const R=factory();
  if(typeof module==='object'&&module.exports)module.exports=R;else root.FeltRender=R;
})(globalThis,function(){
  'use strict';
  const sampleRate=48000,tail=2;
  function duration(ticks,bpm,repeats){return ticks*60/bpm/4*repeats;}
  function plan(ticks,bpm,repeats){
    if(!Number.isInteger(repeats)||repeats<1||repeats>16||!Number.isInteger(ticks)||ticks<16||ticks>256||!Number.isFinite(bpm)||bpm<45||bpm>200)throw new Error('Invalid export settings');
    const seconds=duration(ticks,bpm,repeats);
    if(seconds>180)throw new Error('Choose fewer repetitions (maximum 180 seconds).');
    return {seconds,frames:Math.ceil((seconds+tail)*sampleRate),sampleRate,tail};
  }
  function pcm(buffer){
    const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
    let peak=0;for(const row of channels)for(const s of row)if(Number.isFinite(s))peak=Math.max(peak,Math.abs(s));
    const scale=peak>.94?.94/peak:1;
    return {channels,read(c,i){const s=channels[c][i],x=Math.max(-1,Math.min(1,(Number.isFinite(s)?s:0)*scale));return Math.round(x*(x<0?32768:32767));}};
  }
  function filename(name,format,tempo,repeats){
    let base=String(name||'').trim().replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').replace(/\.(wav|mp3)$/i,'').replace(/[. ]+$/g,'').slice(0,80);
    if(!base)base='felt-'+tempo+'bpm-'+repeats+'x';
    if(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(base))base='felt-'+base;
    return base+'.'+(format==='mp3'?'mp3':'wav');
  }
  function wav(buffer){
    const channels=buffer.numberOfChannels,frames=buffer.length,bytes=frames*channels*2;
    const b=new ArrayBuffer(44+bytes),v=new DataView(b);
    const text=(offset,s)=>{for(let i=0;i<s.length;i++)v.setUint8(offset+i,s.charCodeAt(i));};
    text(0,'RIFF');v.setUint32(4,36+bytes,true);text(8,'WAVE');text(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);
    v.setUint32(24,buffer.sampleRate,true);v.setUint32(28,buffer.sampleRate*channels*2,true);v.setUint16(32,channels*2,true);v.setUint16(34,16,true);text(36,'data');v.setUint32(40,bytes,true);
    const data=pcm(buffer);
    for(let i=0;i<frames;i++)for(let c=0;c<channels;c++)v.setInt16(44+(i*channels+c)*2,data.read(c,i),true);
    return b;
  }
  async function mp3(buffer,Encoder,onProgress=()=>{}){
    if(typeof Encoder!=='function')throw new Error('MP3 encoder unavailable. Try WAV or reload Felt.');
    if(buffer.numberOfChannels!==2||buffer.sampleRate!==48000)throw new Error('MP3 export requires a 48 kHz stereo mix.');
    const encoder=new Encoder(2,buffer.sampleRate,192),data=pcm(buffer),parts=[],size=1152;
    for(let start=0;start<buffer.length;start+=size){
      const n=Math.min(size,buffer.length-start),left=new Int16Array(n),right=new Int16Array(n);
      for(let i=0;i<n;i++){left[i]=data.read(0,start+i);right[i]=data.read(1,start+i);}
      const chunk=encoder.encodeBuffer(left,right);if(chunk.length)parts.push(new Uint8Array(chunk));
      // Give the UI time to paint progress while encoding a longer soundtrack.
      if((start/size)%64===0){onProgress(start/buffer.length);await new Promise(resolve=>setTimeout(resolve,0));}
    }
    const end=encoder.flush();if(end.length)parts.push(new Uint8Array(end));onProgress(1);
    return parts;
  }
  return Object.freeze({duration,plan,wav,mp3,filename});
});

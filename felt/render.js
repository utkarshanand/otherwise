/* Audio rendering helpers. The only scheduled events are the user's project events. */
(function(root,factory){
  const R=factory();
  if(typeof module==='object'&&module.exports)module.exports=R;else root.FeltRender=R;
})(globalThis,function(){
  'use strict';
  const sampleRate=48000,tail=2;
  function duration(ticks,bpm,repeats){return ticks*60/bpm/4*repeats;}
  function plan(ticks,bpm,repeats){
    if(!Number.isInteger(repeats)||repeats<1||repeats>16||ticks<16||ticks>128||!Number.isFinite(bpm)||bpm<45||bpm>200)throw new Error('Invalid export settings');
    const seconds=duration(ticks,bpm,repeats);
    if(seconds>180)throw new Error('Choose fewer repetitions (maximum 180 seconds).');
    return {seconds,frames:Math.ceil((seconds+tail)*sampleRate),sampleRate,tail};
  }
  function wav(buffer){
    const channels=buffer.numberOfChannels,frames=buffer.length,bytes=frames*channels*2;
    const b=new ArrayBuffer(44+bytes),v=new DataView(b);
    const text=(offset,s)=>{for(let i=0;i<s.length;i++)v.setUint8(offset+i,s.charCodeAt(i));};
    text(0,'RIFF');v.setUint32(4,36+bytes,true);text(8,'WAVE');text(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);
    v.setUint32(24,buffer.sampleRate,true);v.setUint32(28,buffer.sampleRate*channels*2,true);v.setUint16(32,channels*2,true);v.setUint16(34,16,true);text(36,'data');v.setUint32(40,bytes,true);
    const data=Array.from({length:channels},(_,i)=>buffer.getChannelData(i));
    let peak=0;for(const row of data)for(const s of row)if(Number.isFinite(s))peak=Math.max(peak,Math.abs(s));
    const scale=peak>.94?.94/peak:1;
    for(let i=0;i<frames;i++)for(let c=0;c<channels;c++){
      const x=Math.max(-1,Math.min(1,(Number.isFinite(data[c][i])?data[c][i]:0)*scale));
      v.setInt16(44+(i*channels+c)*2,Math.round(x*(x<0?32768:32767)),true);
    }
    return b;
  }
  return Object.freeze({duration,plan,wav});
});

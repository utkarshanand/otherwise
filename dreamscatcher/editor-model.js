/* Shared timing and audio-analysis helpers, independent of browser UI. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DreamModel=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const sample=()=>({duration:15,format:'9:16',font:'Georgia',size:8,color:'#fff1d5',position:'bottom',look:'warm',glow:.65,overlay:.16,audioOffset:0,audioMode:'sample',beats:Array.from({length:30},(_,i)=>i*.5),clips:[{name:'Dusk',kind:0,start:0,duration:4},{name:'City lights',kind:1,start:4,duration:4},{name:'The horizon',kind:2,start:8,duration:4},{name:'Afterglow',kind:3,start:12,duration:3}],lyrics:[{text:'Somewhere in the quiet',start:0,duration:4},{text:'the city learns to breathe',start:4,duration:4},{text:'we carry little sparks',start:8,duration:4},{text:'into the blue',start:12,duration:3}]});
const blank=()=>({...sample(),audioMode:'none',beats:[],clips:[],lyrics:[]});
function segment(buffer,offset,duration,bins=320){
 if(!buffer)return {peaks:[],beats:[]};
 const rate=buffer.sampleRate,data=buffer.getChannelData(0),start=Math.min(data.length,Math.max(0,Math.floor(offset*rate))),end=Math.min(data.length,Math.ceil((offset+duration)*rate));
 let peaks=[];for(let i=0;i<bins;i++){const a=Math.floor(start+(end-start)*i/bins),b=Math.floor(start+(end-start)*(i+1)/bins);let peak=0;for(let j=a;j<b;j++)peak=Math.max(peak,Math.abs(data[j]));peaks.push(peak)}
 const hop=512,energy=[];for(let i=start;i+1024<=end;i+=hop){let sum=0;for(let j=0;j<1024;j++)sum+=data[i+j]**2;energy.push(Math.sqrt(sum/1024))}
 let beats=[],last=-1;for(let i=8;i<energy.length-1;i++){const avg=energy.slice(i-8,i).reduce((a,b)=>a+b,0)/8,time=i*hop/rate;if(energy[i]>Math.max(.018,avg*1.45)&&energy[i]>=energy[i-1]&&energy[i]>energy[i+1]&&time-last>.24){beats.push(time);last=time}}
 return {peaks,beats};
}
function snap(start,duration,span,beats){let n=clamp(start,0,Math.max(0,span-duration));const near=beats.filter(b=>Math.abs(b-n)<.12).sort((a,b)=>Math.abs(a-n)-Math.abs(b-n))[0];return near===undefined?n:clamp(near,0,Math.max(0,span-duration))}
function cuts(count,span,beats,pacing=1){if(!count)return [];const min=Math.min(.1,span/(count*2)),out=[0],power=[.8,1,1.5][pacing]??1;for(let i=1;i<count;i++){const ideal=span*Math.pow(i/count,power),lo=out.at(-1)+min,hi=span-(count-i)*min,choices=beats.filter(b=>b>=lo&&b<=hi);out.push(choices.length?choices.reduce((a,b)=>Math.abs(a-ideal)<Math.abs(b-ideal)?a:b):clamp(ideal,lo,hi))}out.push(span);return out.slice(0,-1).map((start,i)=>({start,duration:out[i+1]-start}))}
function formatTime(seconds){const s=Math.max(0,seconds);return Math.floor(s/60)+':'+(s%60).toFixed(1).padStart(4,'0')}
return {clamp,sample,blank,segment,snap,cuts,formatTime};
});

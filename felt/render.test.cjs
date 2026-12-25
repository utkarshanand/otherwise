const test=require('node:test'),assert=require('node:assert/strict'),R=require('./render'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
test('name-based exports use the selected extension and safe filenames',()=>{
 assert.equal(R.filename('Morning light','mp3',84,4),'Morning light.mp3');
 assert.equal(R.filename('Morning light.wav','mp3',84,4),'Morning light.mp3');
 assert.equal(R.filename('a/b:c','wav',84,4),'a-b-c.wav');
 assert.equal(R.filename('','wav',84,4),'felt-84bpm-4x.wav');
 assert.equal(R.filename('CON','mp3',84,4),'felt-CON.mp3');
});
test('local separate LAME script encodes PCM into real MPEG audio frames',async()=>{
 const context=vm.createContext({console});vm.runInContext(fs.readFileSync(path.join(__dirname,'vendor/lame.min.js'),'utf8'),context);
 const row=new Float32Array(4800),buffer={numberOfChannels:2,sampleRate:48000,length:row.length,getChannelData:()=>row};
 const progress=[],parts=await R.mp3(buffer,context.lamejs.Mp3Encoder,p=>progress.push(p)),bytes=Buffer.concat(parts.map(c=>Buffer.from(c)));
 assert.ok(bytes.length>1000);assert.equal(bytes[0],0xff);assert.equal(bytes[1]&0xe0,0xe0);assert.equal(progress.at(-1),1);
 await assert.rejects(R.mp3(buffer,null),/encoder unavailable/);
});

"""Run python felt/tests/angan.py with Playwright and Chromium installed."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(Path(__file__).resolve().parents[1])))
Thread(target=server.serve_forever,daemon=True).start()
from playwright.sync_api import sync_playwright
w=sync_playwright().start()
b=w.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
p=b.new_page(viewport={'width':1280,'height':850})
p.set_default_timeout(5000)
errors=[]
p.on('pageerror',lambda e:(print(e),errors.append(e)))
p.goto('http://127.0.0.1:%s/studio/' % server.server_port)
ev=p.evaluate
click=p.click
print(ev('[instrument,notes.length,STORAGE]'))
click('#addLayerMenu summary')
assert p.locator('[data-sound]').count()==0 and not p.is_visible('#soundAudition')
assert p.locator('[data-collection]').count()==3
click('[data-collection=stillroom]')
assert 'intimacy' in p.inner_text('#collectionStory') and p.locator('[data-sound]').count()==3
click('#soundBack')
click('[data-collection=ghost]')
assert p.locator('[data-sound]').count()==4
click('#soundBack')
click('[data-family=bass]')
assert p.locator('[data-sound=weight]').count()==1 and p.locator('[data-sound]').count()==1
click('#soundBack')
click('[data-collection=angan]')
click('[data-sound=angan]')
click('#keepSound')
print(ev('[instrument,layers.length]'))
p.mouse.move(*ev("(()=>{const r=$('.key').getBoundingClientRect();return [r.x+6,r.y+6]})()"))
p.mouse.down()
p.wait_for_timeout(200)
assert ev('held.size===1 && synth.voices.size===1')
p.mouse.up()
click('#shapeSound summary');p.hover('#p4')
assert 'pressure' in p.inner_text('#soundHelp')
ev("replaceNotes([{m:60,start:4,len:8,vel:96,id:'one'},{m:64,start:4,len:8,vel:80,id:'two'}]);drums.hits.kick[4]=110;save()")
saved=ev('localStorage.getItem(STORAGE)')
click('#changeSound')
click('[data-family=piano-original]')
click('[data-sound=grand]')
click('#inMix')
click('#listenSound')
p.wait_for_timeout(350)
p.wait_for_function('!!drumSamples')
assert ev('!!drumSamples')
click('#originalSound')
p.keyboard.press('Escape')
assert ev('localStorage.getItem(STORAGE)')==saved
click('#changeSound')
click('[data-family=piano-original]')
click('[data-sound=grand]')
click('#keepSound')
assert ev("instrument==='piano-original'&&notes.length===2")
click('#undo')
assert ev('localStorage.getItem(STORAGE)')==saved
click('#redo')
assert ev("instrument==='piano-original'")
click('#undo')
p.reload()
assert ev("instrument==='harmonium'&&notes.length===2 && drums.hits.kick[4]===110")
rendered=ev("""async()=>{const project=X.restore(JSON.stringify(snapshotProject()),id,scales);
 const l=project.layers[1],out=await renderOffline(project,R.plan(16,bpm,1),16,1,[l],[]);
 const samples=out.getChannelData(0);return [l.instrument,R.wav(out).byteLength,samples.reduce((a,x)=>Math.max(a,Math.abs(x)),0)]}""")
assert rendered[0]=="harmonium" and rendered[1]>44 and 0<rendered[2]<1
click('#addLayerMenu summary')
click('[data-family=atmosphere]')
click('[data-sound=rain]')
click('#keepSound')
assert ev("instrument==='atmosphere'&&notes.length===1")
click('#changeSound')
assert p.locator('[data-sound]').count()==6
click('#cancelSound')
click('#addLayerMenu summary')
click('#recordSound')
assert ev("$('#sampleDialog').open")
p.keyboard.press('Escape')
p.set_viewport_size({'width':375,'height':667})
click('#addLayerMenu summary')
assert not errors
click('[data-feeling=Warm]')
assert p.locator('[data-sound=lamp]').count()==1
click('[data-sound=lamp]')
click('#keepSound')
assert ev("instrument==='harmonium'&&preset==='lamp'")
ev("document.activeElement.blur()")
p.keyboard.down('a')
p.wait_for_timeout(100)
assert ev("held.size===1 && !![...synth.voices][0].shape")
ev("setParam(4,77)")
p.keyboard.up('a')
p.wait_for_timeout(350)
assert ev('synth.voices.size===0')
print('mobile, filter, held voice, release passed')
ev("""localStorage.clear();localStorage.setItem('felt-studio-050',JSON.stringify({instrument:'ghost',preset:'tines',barCount:16,notes:[{m:60,start:0,len:4,vel:90,id:'a'}]}))""")
p.reload()
assert ev("instrument==='ghost'&&preset==='tines'&&notes.length===1&&barCount===16")
print('legacy OK')
assert not errors
print(ev("""async()=>{
const project=snapshotProject(),l=project.layers[0],results={};
for(const kind of ['soft','ghost','piano','piano-original','atmosphere','harmonium','sample']){
 const bank=P.bank(kind);
 for(const preset of kind==='sample'?['haze']:Object.keys(bank)){
 Object.assign(l,{instrument:kind,preset,params:bank[preset]});
 if(kind==='sample')l.sample={rate:32000,start:0,end:3200,pcm:FeltSample.encode(Float32Array.from({length:3200},(_,i)=>.2*Math.sin(.09*i)))};
 const loaded=X.restore(JSON.stringify(project),id,scales).layers[0];
 if(loaded.instrument!==kind||loaded.preset!==preset)throw Error('restore '+kind);
 const audio=await renderOffline(project,R.plan(16,bpm,1),16,1,[loaded],[]);
 let peak=0;for(const x of audio.getChannelData(0))peak=Math.max(peak,Math.abs(x));
 if(!(peak>0&&peak<1))throw Error(kind+' '+preset+' '+peak);
 results[kind]=(results[kind]||0)+1;
 }
}
return results}"""))
assert not errors
# Studio journey with collections, single rhythm surface and ownership-compatible engines.
p.set_viewport_size({'width':1280,'height':850})
click('#addLayerMenu summary')
click('[data-collection=angan]')
assert p.is_visible('#collectionStory') and p.locator('[data-sound=tabla]').count()==1
click('[aria-label="Favourite Courtyard"]')
click('#soundBack')
click('#byFavorite')
assert p.locator('[data-sound=angan]').count()==1
click('#soundBack')
click('[data-collection=angan]')
click('[data-sound=tabla]')
p.wait_for_timeout(100)
click('#keepSound')
assert ev("drums.kit==='tabla' && !$('#drumPanel').hidden && $('#arrangement').contains($('#drumPanel'))")
assert 'Ge' in p.inner_text('#drumGrid')
click('[data-voice=kick][data-tick="0"]')
assert ev('drums.hits.kick[0]>0')
p.select_option('#rhythmIdea','steady')
p.once('dialog',lambda d:d.accept())
click('#useRhythm')
assert ev('drums.hits.hat[4]>0')
before=ev('JSON.stringify(drums.hits)')
click('#changeDrumKit')
click('[data-sound=original]')
click('#keepSound')
assert ev("drums.kit==='original'&&JSON.stringify(drums.hits)")==before
click('#drumUndo')
assert ev("drums.kit==='tabla'")
click('#drumEditButton')
assert ev("$('#drumPanel').hidden")
click('#addLayerMenu summary')
click('[data-collection=angan]')
click('[data-sound=angan]')
click('#keepSound')
ev("replaceNotes([{m:60,start:0,len:8,vel:96,id:'next'}])")
click('#arrangementView')
# Header selection should keep timeline overview; block double-click enters focused editor.
p.locator('.arrangement-title').first.click()
assert ev("viewMode==='overview'")
p.locator('.arrangement-target').first.dblclick(position={'x':30,'y':20})
assert ev("viewMode==='focused'")
print('timeline direct edit passed')
p.reload()
assert ev("drums.kit==='tabla'")
print(ev("""async()=>{
const project=snapshotProject(),results={};
for(const kit of ['original','tabla','legacy']){
 project.drums.kit=kit;
 for(const voice of D.voices)project.drums.hits[voice][0]=100;
 const buffer=await renderOffline(project,R.plan(16,bpm,1),16,1,[],D.voices);
 let peak=0;for(const x of buffer.getChannelData(0))peak=Math.max(peak,Math.abs(x));
 if(!(peak>.001&&peak<1))throw Error(kit+' peak '+peak);
 results[kit]=peak;
}
return results}"""))
# Tap capture and legacy warning are visible with real DOM controls.
click('#drumEditButton')
click('#tapRhythm')
p.keyboard.press('1')
p.wait_for_timeout(200)
p.keyboard.press('2')
assert ev("D.lastTick(drums,limit())>0")
click('#tapRhythm')
if ev('playing'):click('#play')
click('#drumEditButton')
click('#exportAudio')
assert not p.is_visible('#exportRightsWarning')
click('#closeExport')
ev("drums.kit='legacy';save()")
click('#exportAudio')
assert p.is_visible('#exportRightsWarning')
click('#closeExport')
assert not errors

b.close()
w.stop()
server.shutdown()

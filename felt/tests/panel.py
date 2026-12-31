"""Inspect sound-shaping copy, control visibility, layout and playback in Chromium."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(Path(__file__).resolve().parents[1])))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as w:
    b=w.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    p=b.new_page(viewport={'width':1280,'height':800},device_scale_factor=2)
    errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(f'http://127.0.0.1:{server.server_port}/studio/')
    ev=p.evaluate
    p.click('#shapeSound summary')
    assert not p.is_visible('#scope')
    assert p.inner_text('label[for=p0]')=='Tone character'
    p.click('#addLayerMenu summary')
    p.click('[data-collection=angan]')
    p.click('[data-sound=angan]')
    p.click('#keepSound')
    assert p.inner_text('label[for=p4]')=='Bellows movement'
    ev("replaceNotes([{m:60,start:0,len:8,vel:96,id:'test'},{m:64,start:0,len:16,vel:80,id:'test2'}])")
    # Keep both slider and shared description in view; changing the description must not cause layout changes.
    ev("$('#instrument').scrollTop=160")
    p.mouse.move(850,400)
    geometry="""()=>Object.fromEntries(['#instrument','#shapeSound','#soundHelp','#controls','#p0','#p4','#envelopeShape','#editor'].map(k=>{const e=$(k),r=e.getBoundingClientRect();return [k,[r.x,r.y,r.width,r.height,e.scrollTop,e.clientWidth,e.scrollWidth]]}))"""
    before=ev(geometry)
    p.hover('#p4')
    # Hover helper can scroll the slider into view; compare only after scrolling completes.
    stable=ev(geometry)
    assert 'pressure' in p.inner_text('#soundHelp')
    p.mouse.move(850,400)
    assert ev(geometry)==stable
    p.locator('#p4').focus()
    assert 'pressure' in p.inner_text('#soundHelp')
    p.locator('#p4').blur()
    if os.getenv('FELT_PANEL_SCREENSHOT'):p.locator('#instrument').screenshot(path=os.getenv('FELT_PANEL_SCREENSHOT'))
    p.click('#play');p.wait_for_function('playing')
    stable=ev(geometry)
    def stable_frames():
        return ev("""async snapshot=>{const f=eval(snapshot),samples=[];for(let i=0;i<100;i++){await new Promise(requestAnimationFrame);samples.push(JSON.stringify(f()));}return new Set(samples).size}""",geometry)
    assert stable_frames()==1
    assert ev(geometry)==stable
    p.click('#waveformDetails summary')
    p.locator('#scope').scroll_into_view_if_needed()
    assert p.is_visible('#scope')
    p.wait_for_function("$('#scope').width>300")
    assert stable_frames()==1
    p.click('#play')
    # Every engine has appropriate descriptions and hides irrelevant controls.
    for kind,indices,first in [('ghost',[0,1,2,4,5],'Strike character'),('piano-original',[0,1,2,4,5],'Key strike'),('piano',[0,1,2,4,5],'Hammer edge'),('atmosphere',[0,1,4,5],'Texture strength'),('soft',[0,1,2,4,5],'Tone character')]:
        ev("""kind=>{const [preset,params]=Object.entries(P.bank(kind))[0];applySound({instrument:kind,preset,params:params.slice(),envelope:null})}""",kind)
        assert ev("Array.from(document.querySelectorAll('#controls .control:not([hidden]) input')).map(e=>+e.id.slice(1))")==indices
        assert p.inner_text('label[for=p0]')==first
        assert p.is_visible('.envelope')==(kind!='atmosphere')
    ev("""()=>{const data=Float32Array.from({length:3200},(_,i)=>.2*Math.sin(.09*i));applySound({instrument:'sample',preset:'haze',params:P.bank('soft').haze.slice(),sample:FeltSample.load({rate:32000,start:0,end:3200,pcm:FeltSample.encode(data)}),envelope:null});}""")
    assert ev("Array.from(document.querySelectorAll('#controls .control:not([hidden]) input')).map(e=>+e.id.slice(1))")==[5]
    assert p.is_visible('.envelope') and not p.is_visible('#wander')
    # Phone-width controls must not overflow horizontally.
    p.set_viewport_size({'width':375,'height':667})
    ev("$('#instrument').scrollTop=0")
    assert ev("$('#instrument').scrollWidth <= $('#instrument').clientWidth + 1")
    assert not errors,errors
    print('Panel copy, focus and hover, waveform and playback geometry, instrument visibility, mobile width passed.')
    b.close()
server.shutdown()

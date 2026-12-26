"""Extract the original mono PCM and pitch zones from TimGM6mb.sf2 Piano 1.
Usage: python extract.py /path/to/TimGM6mb.sf2 > piano-samples.js
The extracted data remains GPL-2. No composed music is included.
"""
import base64
import json
from pathlib import Path
import struct
import sys

p = Path(sys.argv[1]).read_bytes()
chunks = {}
def walk(start, end):
    while start + 8 <= end:
        tag = p[start:start+4]
        size = struct.unpack_from('<I', p, start+4)[0]
        offset = start+8
        if tag == b'LIST':
            walk(offset+4, offset+size)
        else:
            chunks[tag] = p[offset:offset+size]
        start = offset+size+(size%2)
walk(12,len(p))
def rows(tag, fmt):
    return list(struct.iter_unpack(fmt,chunks[tag]))
ph,pb,pg=rows(b'phdr','<20sHHHIII'),rows(b'pbag','<HH'),rows(b'pgen','<HH')
ins,ib,ig,sh=rows(b'inst','<20sH'),rows(b'ibag','<HH'),rows(b'igen','<HH'),rows(b'shdr','<20sIIIIIBbHH')
i=next(i for i,r in enumerate(ph) if r[1:3]==(0,0))
instrument=next(v for j in range(ph[i][3],ph[i+1][3]) for o,v in pg[pb[j][0]:pb[j+1][0]] if o==41)
samples={}
zones=[]
for j in range(ins[instrument][1],ins[instrument+1][1]):
    z=dict(ig[ib[j][0]:ib[j+1][0]])
    if 53 not in z or 43 not in z: continue
    lo,hi=z[43]&255,z[43]>>8
    if hi<36 or lo>83:continue
    n=z[53]
    name,a,b,ls,le,sr,root,cor,*_=sh[n]
    if n not in samples:
        samples[n]=dict(name=name.rstrip(b'\0').decode(),rate=sr,loopStart=ls-a,loopEnd=le-a,pcm=base64.b64encode(chunks[b'smpl'][2*a:2*b]).decode())
    fine=z.get(52,0)
    if fine>32767:fine-=65536
    zones.append(dict(lo=max(36,lo),hi=min(83,hi),sample=n,root=z.get(58,root),fine=fine+cor))
print('/* TimGM6mb Piano 1 sample data, GPL-2. See samples/piano/README.md and COPYING. */')
print('globalThis.FeltPianoSamples='+json.dumps(dict(samples=samples,zones=zones),separators=(',',':'))+';')

/* Felt's timeline model. A tick is one sixteenth note in 4/4.
   No DOM, audio or storage dependencies. Also usable by Node tests. */
(function (root, factory) {
  const model = factory();
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.FeltModel = model;
})(globalThis, function () {
  'use strict';
  const BAR = 16, MAX_BARS = 16, MIN = 36, MAX = 83, MAX_TICKS = BAR * MAX_BARS;
  const BAR_COUNTS=Object.freeze([1,2,4,8,16]);
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const chords = Object.freeze({
    major:[0,4,7], minor:[0,3,7], dim:[0,3,6], aug:[0,4,8], sus2:[0,2,7], sus4:[0,5,7],
    maj7:[0,4,7,11], min7:[0,3,7,10], dom7:[0,4,7,10], halfDim7:[0,3,6,10], dim7:[0,3,6,9], minMaj7:[0,3,7,11],
    add9:[0,4,7,14], minAdd9:[0,3,7,14], maj9:[0,4,7,11,14], min9:[0,3,7,10,14], dom9:[0,4,7,10,14], maj6:[0,4,7,9], min6:[0,3,7,9]
  });
  const end = n => n.start + n.len;
  const intersects = (n, a, b) => n.start < b && end(n) > a;
  const inRange = (notes, a, b) => notes.filter(n => intersects(n, a, b));
  const overlap = (notes, n, ignore = null) => notes.some(o => o.id !== ignore && o.m === n.m && intersects(o, n.start, end(n)));
  const valid = (n, limit = MAX_TICKS) => !!n && Number.isInteger(n.m) && n.m >= MIN && n.m <= MAX &&
    Number.isInteger(n.start) && n.start >= 0 && Number.isInteger(n.len) && n.len >= 1 && end(n) <= limit;
  const fits = (notes, n, limit, ignore = null) => valid(n, limit) && !overlap(notes, n, ignore);
  const snapshot = notes => notes.map(n => ({ ...n }));
  function normalize(notes, makeId) {
    if (!Array.isArray(notes)) return [];
    return notes.filter(n => valid(n)).map(n => ({
      id: makeId(), m:n.m, start:n.start, len:n.len,
      vel:clamp(Math.round(Number(n.vel) || 96), 1, 127)
    }));
  }
  function migratePattern(pattern, format, makeId, root, scale) {
    if (!Array.isArray(pattern)) return [];
    const events = [];
    pattern.slice(0, 8).forEach((bar, index) => {
      if (!Array.isArray(bar)) return;
      if (format === 30) {
        for (const n of bar) {
          if (n && Number.isInteger(n.start) && n.start >= 0 && n.start < BAR &&
              Number.isInteger(n.len) && n.len > 0 && n.start+n.len <= BAR) {
            events.push({ ...n, start:index*BAR+n.start });
          }
        }
      } else {
        for (let row = 0; row < 8; row++) {
          const r = bar[row] || [];
          for (let j = 0; j < BAR; j++) {
            if (!r[j]) continue;
            let len=1; while (j+len<BAR && r[j+len]) len++;
            events.push({m:48+root+scale[7-row], start:index*BAR+j, len, vel:96});
            j+=len-1;
          }
        }
      }
    });
    return normalize(events, makeId);
  }
  function chordAt(type, m, start, len, vel, limit) {
    return (chords[type] || []).map(offset => ({m:m+offset, start, len:Math.min(len,limit-start), vel}));
  }
  function drawAt(notes, m, start, len, vel, limit) {
    const n={m,start,len:Math.min(len,limit-start),vel};
    while (n.len > 1 && overlap(notes,n)) n.len--;
    return fits(notes,n,limit) ? n : null;
  }
  function transform(n, kind, dx, dy, limit) {
    // A note crossing the current loop end remains intact when the loop is shortened.
    // Explicitly editing it operates on its visible portion without exceeding the loop.
    const visibleEnd=Math.min(end(n),limit);
    if (kind==='left') {
      const start=clamp(n.start+dx,0,visibleEnd-1);
      return {...n,start,len:visibleEnd-start};
    }
    if (kind==='right') return {...n,len:clamp(visibleEnd+dx-n.start,1,limit-n.start)};
    const len=Math.min(n.len,limit-n.start);
    return {...n,m:clamp(n.m-dy,MIN,MAX),start:clamp(n.start+dx,0,limit-len),len};
  }
  function split(n, at, makeId) {
    if (!Number.isInteger(at) || at<=n.start || at>=end(n)) return null;
    return [{...n,len:at-n.start},{...n,id:makeId(),start:at,len:end(n)-at}];
  }
  function removeRange(notes, a, b, makeId) {
    return notes.flatMap(n => {
      if (!intersects(n,a,b)) return [n];
      const pieces=[];
      if(n.start<a) pieces.push({...n,len:a-n.start});
      if(end(n)>b) pieces.push({...n,id:pieces.length?makeId():n.id,start:b,len:end(n)-b});
      return pieces;
    });
  }
  function repeatBar(notes, bar, barCount, makeId) {
    const a=bar*BAR, b=a+BAR, limit=barCount*BAR;
    if (b>=limit) return snapshot(notes);
    const source=inRange(notes,a,b).map(n=>({...n,start:Math.max(n.start,a)-a,len:Math.min(end(n),b)-Math.max(n.start,a)}));
    const result=removeRange(notes,b,limit,makeId);
    for(let i=bar+1;i<barCount;i++) for(const n of source) result.push({...n,id:makeId(),start:i*BAR+n.start});
    return result;
  }
  function eventsAt(notes, tick, limit) {
    return notes.filter(n=>n.start===tick && tick<limit).map(n=>({...n,len:Math.min(n.len,limit-tick)}));
  }
  function scrollForAnchor(oldScroll, pointerX, oldStep, newStep) {
    return Math.max(0,(oldScroll+pointerX)/oldStep*newStep-pointerX);
  }
  return Object.freeze({BAR,MAX_BARS,BAR_COUNTS,MIN,MAX,MAX_TICKS,clamp,chords,end,intersects,inRange,overlap,valid,fits,snapshot,normalize,migratePattern,chordAt,drawAt,transform,split,removeRange,repeatBar,eventsAt,scrollForAnchor});
});

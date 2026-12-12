function makeStore(storage,key="intent-signal-knowledge-v1"){
 const types=["evidence","interpretation","constraint","decision"], statuses=["proposed","approved","superseded"], allowed=["id","type","text","source","revision","refs","rationale","status"];
 const ref=r=>`${r.id}@${r.revision}`;
 function validate(records){
  if(!Array.isArray(records))throw Error("Expected records");
  const seen=new Set();
  for(const r of records){
   if(!r||Object.keys(r).some(k=>!allowed.includes(k))||!(/^[A-Z]+-[0-9]+$/.test(r.id||""))||!types.includes(r.type)||!Number.isInteger(r.revision)||r.revision<1||!["text","source"].every(k=>typeof r[k]==="string"&&r[k].trim()))throw Error("Invalid record");
   if(r.refs!==undefined&&(!Array.isArray(r.refs)||r.refs.some(x=>typeof x!=="string"||!(/^[A-Z]+-[0-9]+@[1-9][0-9]*$/.test(x)))||new Set(r.refs).size!==r.refs.length))throw Error("Invalid references");
   if(r.rationale!==undefined&&(typeof r.rationale!=="string"||!r.rationale.trim()))throw Error("Invalid rationale");
   if(r.status!==undefined&&!statuses.includes(r.status))throw Error("Invalid status");
   if(r.type==="decision"&&(!r.rationale||!r.status||!Array.isArray(r.refs)))throw Error("Decision requires rationale, status and references");
   if(seen.has(ref(r)))throw Error("Duplicate revision"); seen.add(ref(r));
  }
  for(const r of records){for(const x of r.refs||[])if(!seen.has(x)||x===ref(r))throw Error("Missing or self reference: "+x);if(r.revision>1&&!seen.has(`${r.id}@${r.revision-1}`))throw Error("Missing prior revision");}
  return records;
 }
 function read(){const v=storage.getItem(key);return v===null?[]:validate(JSON.parse(v));}
 function initialize(seed){if(storage.getItem(key)===null)storage.setItem(key,JSON.stringify(validate(seed)));return read();}
 function append(batch){const old=read(), all=validate([...old,...batch]);storage.setItem(key,JSON.stringify(all));return all;}
 function latest(){const m=new Map();for(const r of read())if(!m.has(r.id)||m.get(r.id).revision<r.revision)m.set(r.id,r);return [...m.values()];}
 function resolve(refs){const m=new Map(read().map(r=>[ref(r),r]));return refs.map(x=>{if(!m.has(x))throw Error("Unknown reference "+x);return m.get(x);});}
 return {read,initialize,append,latest,resolve,ref,validate};
}
if(typeof module!=='undefined')module.exports=makeStore;else globalThis.makeKnowledgeStore=makeStore;

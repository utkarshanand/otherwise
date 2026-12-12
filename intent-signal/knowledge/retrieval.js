function makeRetrieval(store,embed){
 const text=r=>[r.text,r.rationale||""].join(" ");
 const words=s=>new Set(s.toLowerCase().match(/[a-z0-9]+/g)||[]);
 const cache=new Map();
 function cosine(a,b){if(!a.length||a.length!==b.length||[...a,...b].some(x=>!Number.isFinite(x)))throw Error("Invalid embedding");let d=0,x=0,y=0;for(let i=0;i<a.length;i++){d+=a[i]*b[i];x+=a[i]*a[i];y+=b[i]*b[i]}return x&&y?d/Math.sqrt(x*y):0}
 async function search(q,{mode="semantic",limit=3}={}){
  if(!q.trim())throw Error("Enter a question");
  const records=store.latest();let scored;
  if(mode==="semantic"){const [v]=await embed([q]);const missing=records.filter(r=>!cache.has(store.ref(r)));if(missing.length){const vectors=await embed(missing.map(text));if(vectors.length!==missing.length)throw Error("Embedding count mismatch");missing.forEach((r,i)=>{cosine(v,vectors[i]);cache.set(store.ref(r),vectors[i])})}scored=records.map(r=>({record:r,score:cosine(v,cache.get(store.ref(r)))}));}
  else if(mode==="keyword"){const terms=words(q);scored=records.map(r=>({record:r,score:[...words(text(r))].filter(w=>terms.has(w)&&w.length>2).length})).filter(x=>x.score>0);}
  else throw Error("Unknown search mode");
  const matches=scored.sort((a,b)=>b.score-a.score||store.ref(a.record).localeCompare(store.ref(b.record))).slice(0,limit);
  const visited=new Set(matches.map(x=>store.ref(x.record))), linked=[];const queue=matches.flatMap(x=>(x.record.refs||[]).map(ref=>({ref,via:store.ref(x.record)})));
  while(queue.length){const {ref,via}=queue.shift();if(visited.has(ref))continue;visited.add(ref);const [record]=store.resolve([ref]);linked.push({record,via});queue.push(...(record.refs||[]).map(ref=>({ref,via:store.ref(record)})));}
  return {matches,linked,mode};
 }
 return {search};
}
if(typeof module!=='undefined')module.exports=makeRetrieval;else globalThis.makeKnowledgeRetrieval=makeRetrieval;
function makeInvestigator(retrieval,generate,onProgress=()=>{}){
 const unique=xs=>[...new Set(xs)];
 const validText=x=>typeof x==="string"&&x.trim().length>0;
 async function investigate(question,{mode="semantic"}={}){
  if(!validText(question))throw Error("Question required");
  const q=question.trim(), records=new Map(), searches=[];
  const plan=await generate("plan",{question:q});
  if(!Array.isArray(plan.queries)||plan.queries.some(x=>!validText(x)))throw Error("Invalid investigation plan");
  async function search(query){if(searches.includes(query)||searches.length>=5)return;searches.push(query);onProgress("Searching shared knowledge · search "+searches.length+" of up to 5…");const result=await retrieval.search(query,{mode,limit:3});for(const {record:r} of [...result.matches,...result.linked])records.set(r.id+"@"+r.revision,r);}
  for(const query of unique([q,...plan.queries.map(s=>s.trim())]).slice(0,4))await search(query);
  const review=await generate("review",{question:q,records:[...records.values()],searches:[...searches]});
  if(review.followup!==null&&!validText(review.followup))throw Error("Invalid follow-up");
  if(review.followup)await search(review.followup.trim());
  if(!records.size)return {question:q,searches,sources:[],findings:[],gaps:["No evidence retrieved. Gather more context."],status:"unresolved"};
  const result=await generate("synthesize",{question:q,records:[...records.values()],searches:[...searches]});
  if(!Array.isArray(result.findings)||!Array.isArray(result.gaps)||result.gaps.some(x=>!validText(x)))throw Error("Invalid investigation report");
  for(const f of result.findings){if(!validText(f.text)||!["evidence","inference","conflict"].includes(f.kind)||!Array.isArray(f.refs)||!f.refs.length||f.refs.some(x=>!records.has(x)))throw Error("Invalid or unsupported citation");}
  return {question:q,searches,sources:[...records.values()],findings:result.findings,gaps:result.gaps,status:"unresolved"};
 }
 return {investigate};
}
if(typeof module!=='undefined')module.exports=makeInvestigator;else globalThis.makeKnowledgeInvestigator=makeInvestigator;
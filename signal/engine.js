(function(root){
const docs=[
{id:'ENG-01',title:'Architecture review',team:'Platform engineering',body:'Both applications maintain separate search ingestion and indexing pipelines. Document parsing and indexing could be shared, but query processing has not been evaluated. No cost baseline exists.'},
{id:'SEC-01',title:'Investigation data policy',team:'Security',body:'Application A search processes sensitive investigation documents. External model processing is prohibited. Search inference must run within an approved private environment.'},
{id:'ENG-02',title:'Hosted search proposal',team:'Application B engineering',body:'Application B semantic search prototype uses a hosted language model for document processing and query interpretation. No private deployment has been tested.'},
{id:'CS-01',title:'Investigator feedback',team:'Customer success',body:'Application A investigators need natural-language search across case documents, accurate citations and predictable response times. Feedback was relayed by customer success.'},
{id:'CS-02',title:'Knowledge workspace discovery',team:'Application B product',body:'Application B customers request natural-language search across knowledge documents, source citations and rapid answers. The sample includes three accounts.'},
{id:'FIN-01',title:'Planning memo',team:'Leadership',body:'Reduce duplicated search infrastructure expenditure next quarter. Security constraints must not be compromised. No quantified savings target has been approved.'},
{id:'OPS-01',title:'Search performance notes',team:'Operations',body:'Search latency measurements exist for keyword queries only. No comparable semantic search benchmark exists. Peak load requirements remain unconfirmed.'},
{id:'UX-01',title:'Notification feedback',team:'Design',body:'Users report excessive email notifications for task updates. They want notification preferences and digest scheduling.'},
{id:'ENG-03',title:'Notification architecture',team:'Engineering',body:'Both applications emit task events. A shared notification service could subscribe. Delivery guarantees and retry requirements have not been established.'}
];
const words=s=>String(s).toLowerCase().match(/[a-z0-9]+/g)||[];
const stop=new Set('a an the is are was were be to of in on for and or can could should would we our both use using it this that with what how do does have has application applications shared service'.split(' '));
function retrieve(q){const terms=[...new Set(words(q).filter(w=>!stop.has(w)))];return docs.map(d=>({d,score:terms.reduce((n,t)=>n+(words(d.title).includes(t)?3:0)+(words(d.body).includes(t)?1:0),0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.d.id.localeCompare(b.d.id)).slice(0,7).map(x=>x.d)}
function investigate(q){const sources=retrieve(q),ids=new Set(sources.map(d=>d.id)),findings=[];const add=(kind,text,sourceIds)=>{if(sourceIds.every(id=>ids.has(id)))findings.push({kind,text,sourceIds})};
add('Supporting evidence','Both teams report a need for natural-language document search; customer evidence has limited breadth.',['CS-01','CS-02']);
add('Supporting evidence','Parsing and indexing may be reusable; query processing is not evaluated.',['ENG-01']);
add('Potential conflict','A single hosted implementation would conflict with Application A policy. Different deployments may resolve this tension.',['SEC-01','ENG-02']);
add('Knowledge gap','No quantified cost baseline or savings target supports the business case.',['ENG-01','FIN-01']);
add('Knowledge gap','Comparable latency and load measurements are missing.',['OPS-01']);
add('Constraint','Application A requires private model processing.',['SEC-01']);
add('Supporting evidence','Both applications emit task events; notification preferences are a reported user need.',['UX-01','ENG-03']);
add('Knowledge gap','Notification retry and delivery guarantees remain undefined.',['ENG-03']);
if(!findings.length)findings.push({kind:'Knowledge gap',text:sources.length?'Related documents were retrieved, but no scripted reasoning rule applies. Inspect originals.':'No matching evidence in this fictional corpus. Refine the objective or gather evidence.',sourceIds:sources.map(d=>d.id)});
return {version:1,id:'SIG-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),objective:q.trim(),createdAt:new Date().toISOString(),status:'unresolved',reasoning:'scripted',findings,sources}}
const api={docs,retrieve,investigate};if(typeof module!=='undefined')module.exports=api;else root.Signal=api;
})(globalThis);
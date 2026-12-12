export const exampleQuestion="How can outside counsel review documents securely without creating an account?";
export function guidedReport(store){
 const sources=store.resolve(["EVID-001@1","JUDG-001@1","CON-001@1","DEC-001@1","ENG-001@1"]);
 return {question:exampleQuestion,status:"unresolved",mode:"guided",sources,searches:[],findings:[
 {kind:"evidence",text:"Customers want outside lawyers to review and comment on shared documents without a cumbersome onboarding process. The stated need is less friction; anonymous access is not a stated requirement.",refs:["EVID-001@1"]},
 {kind:"inference",text:"Avoiding manual account creation is a proposed way to reduce friction, not an approved requirement. The experience still needs to restrict access to authorized recipients. Identity verification without manual signup is a possible approach, not a confirmed solution.",refs:["JUDG-001@1","DEC-001@1","CON-001@1"]},
 {kind:"conflict",text:"Today, document access requires an authenticated internal session. To let outside lawyers review without manually creating an account, engineering needs to establish whether an external recipient can obtain authorized access without an internal account. Until we know that, committing to a particular sharing experience would be premature.",refs:["ENG-001@1","DEC-001@1","CON-001@1"]}
 ],gaps:["Can the existing architecture verify an external recipient and establish an authorized session without an internal account?","Would email-based verification reduce friction enough while meeting the authorized-access constraint?"]};
}
export const exampleDraft={decision:"Prototype email-based recipient verification before committing to external sharing.",rationale:"Reduce account-creation friction while validating that only authorized recipients can access shared documents.",refs:["EVID-001@1","CON-001@1","ENG-001@1","DEC-001@1"],question:null};

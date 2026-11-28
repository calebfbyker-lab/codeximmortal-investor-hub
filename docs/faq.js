// Approved answers only. Edit this file to change what the bot can say.
const FAQ = [
 {id:"what", q:"What is CodexImmortal?", k:["what","codeximmortal","company","do","build","product","about","overview"],
  a:"CodexImmortal builds governed AI agent systems. Agents analyze and recommend, humans approve every irreversible action, and each step goes into a tamper-evident record."},
 {id:"problem", q:"What problem does it solve?", k:["problem","why","need","solve","audit","trust","regulated"],
  a:"Organizations want AI agents but struggle to audit what an agent decided or to limit what it may do. CodexImmortal designs agents with approvals, kill switches, fail-closed behavior and audit trails built in."},
 {id:"humans", q:"Do agents act on their own?", k:["autonomous","own","approve","approval","human","control","gate","authority","irreversible"],
  a:"No. Agents propose. Actions in restricted domains wait for a human to approve them. In the demo, a key-admin trust-purge stays pending until a person approves it."},
 {id:"demo", q:"Is there a working demo?", k:["demo","demonstration","working","run","prototype","try","show"],
  a:"Yes, a small one. It runs four agents on synthetic data, detects four planted anomalies, gates a restricted action behind human approval, and shows that editing the audit log is detected. See the demo folder in the repository."},
 {id:"detect", q:"How accurate is the detection?", k:["accurate","accuracy","detection","detect","model","machine","learning","trained","ai"],
  a:"Not measured. The demo uses a few fixed rules on synthetic data. No trained model is involved, and real-world accuracy is unknown until an outside review and pilot test it."},
 {id:"pqc", q:"Does it use post-quantum cryptography?", k:["post","quantum","pqc","crypto","cryptography","signature","signatures","ml-dsa","encryption"],
  a:"It is a design goal. The demo uses a placeholder signature, not a post-quantum one. Replacing it with real ML-DSA signing, with tests, is a planned milestone."},
 {id:"traction", q:"Do you have customers or revenue?", k:["customers","customer","revenue","traction","sales","clients","users","paying"],
  a:"Not yet. Traction is listed as unknown. The plan aims for a first paid pilot after the demo, real signatures and an independent security review."},
 {id:"built", q:"What is actually built?", k:["built","real","exists","status","stage","today","modules","finished","complete"],
  a:"Built: the demo, a CodexRevenueOS catalog slice, a Codex Local engineering foundation with tests, and some reference packages. Most of the 50+ War Lab modules are written specifications. The risks and unknowns page lists the gaps."},
 {id:"team", q:"Who is behind it?", k:["team","founder","who","caleb","people","staff","hiring"],
  a:"Caleb Fedor Byker is the founder and currently the only team member. The hiring plan describes contractors first, with hires tied to milestones."},
 {id:"gov", q:"Do you have government contracts or certifications?", k:["government","contract","contracts","certified","certification","endorsement","defense","dod","clearance","grant","grants","sbir"],
  a:"No contracts, certifications or endorsements are claimed. Government grant programs are being evaluated, and eligibility has not been confirmed."},
 {id:"risks", q:"What are the main risks?", k:["risk","risks","weakness","gaps","unknown","unknowns","concern","challenge"],
  a:"A single-founder team, an early prototype, no documented traction, long government sales cycles and unverified technical claims. The risks and unknowns page lists them in detail."},
 {id:"contact", q:"How do I talk to the founder?", k:["contact","talk","meet","call","email","reach","speak","data","room","request"],
  a:"Use the contact details on codeximmortal.com to request a conversation. Details beyond this public overview are shared only in a private setting."}
];
const BLOCK = ["invest","investing","investment","return","returns","roi","valuation","worth","price","terms","equity","shares","stock","safe","note","guarantee","guaranteed","profit","buy","raise","funding","round","dilution","should"];
const STOP = new Set(["the","a","an","is","are","do","does","you","your","it","of","to","in","and","or","for","how","can","i","me","my","we","with","on","at","this","that","there","have","has","be","tell","about","please","know","want"]);
const BLOCK_REPLY = "I can't discuss investment terms, returns, valuation or whether to invest, and nothing here is investment advice or an offer of securities. To talk about that, request a private conversation with the founder through codeximmortal.com.";
const FALLBACK = "I don't have an approved answer for that. Try one of the suggested questions, or request a conversation with the founder through codeximmortal.com.";

function tokens(s){return s.toLowerCase().replace(/[^a-z0-9\- ]/g," ").split(/\s+/).filter(w=>w&&!STOP.has(w));}
function answer(input){
  const t = tokens(input);
  if(!t.length) return {text:FALLBACK, id:null};
  if(t.some(w=>BLOCK.includes(w))) return {text:BLOCK_REPLY, id:"blocked"};
  let best=null, bestScore=0;
  for(const f of FAQ){
    let s=0;
    for(const w of t){ if(f.k.includes(w)) s+=2; else if(f.q.toLowerCase().includes(w)) s+=1; }
    if(s>bestScore){bestScore=s;best=f;}
  }
  if(best && bestScore>=2) return {text:best.a, id:best.id};
  return {text:FALLBACK, id:null};
}
if(typeof module!=="undefined") module.exports={answer,FAQ};

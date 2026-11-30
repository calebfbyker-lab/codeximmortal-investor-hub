/* city-demo.js: additive. Guided investor demo, 5 steps. It does not modify city.js or city-ui.js.
   It opens the existing "Governed agent demo" building through the list view and shows a replay of the
   committed sample report (demo/sample_report.md) and the demo code. It is a replay of a synthetic run,
   not live agent activity. Step 3's "with approval" view follows from the Executor code. */
(function(){
"use strict";
if(typeof NODES==="undefined"){return;}
var REPO="https://github.com/calebfbyker-lab/codeximmortal-investor-hub/";
var DEMO_NODE="Governed agent demo";
var SRC=REPO+"blob/main/demo/codeximmortal_demo/";
var REPORT=["View the sample report",REPO+"blob/main/demo/sample_report.md"];
var STEPS=[
 {
  id:"detect", title:"Detect",
  summary:"A rule flags suspicious activity in a synthetic event stream.",
  facts:[
   "The demo creates 28 synthetic events for four fictional users and one build bot: 24 routine events and 4 planted incidents. No real data, systems or credentials are involved.",
   "Sentinel scores each event with four fixed rules. This is a transparent heuristic, not a trained model, and its accuracy has not been measured.",
   "Four events reach the 0.3 flagging threshold."
  ],
  tables:[{caption:"Findings in the sample run",head:["Event","Actor","What was flagged","Score"],rows:[
   ["E900","user_c","Login at 03:00 (off-hours)","0.35"],
   ["E901","user_c","Bulk download (4,200 MB)","0.45"],
   ["E902","user_c","Privileged role granted (key_admin)","0.40"],
   ["E903","build_bot","Dependency hash mismatch","0.70"]]}],
  details:{summary:"Scoring rules",items:[
   "Off-hours login: +0.35",
   "Download over 1,000 MB: +0.45",
   "Privileged role granted: +0.40",
   "Dependency hash mismatch: +0.70",
   "Flag at a score of 0.3 or above"]},
  proves:"Detection is deterministic: the same seed produces the same four findings.",
  notProves:"Real-world detection accuracy. The incidents were planted to trigger these rules, so this says nothing about performance on real traffic.",
  links:[["View the detection rules",SRC+"agents.py"],REPORT]
 },
 {
  id:"propose", title:"Propose",
  summary:"A second agent turns the findings into proposed actions. It proposes only and cannot execute anything.",
  facts:[
   "Strategist groups the findings by actor and category, then adds up their scores (capped at 1.0).",
   "user_c has three correlated insider signals that add up to 1.0. At 0.8 or above, Strategist proposes a trust-purge. One of the signals is a privileged role grant, so the action targets the CRYPTO_KEY domain, which is restricted and requires a human.",
   "build_bot has one supply-chain finding (0.7), so Strategist proposes quarantining the package in the BUILD domain, which is not restricted."
  ],
  tables:[{caption:"Proposed actions in the sample run",head:["Action","Playbook","Target","Domain","Human required","Why"],rows:[
   ["A0","quarantine-package","build_bot","BUILD","No","Integrity failure, combined score 0.7"],
   ["A1","trust-purge","user_c","CRYPTO_KEY","Yes","3 correlated insider signals, combined score 1.0"]]}],
  proves:"Whether an action needs a human is set by a fixed rule in the code: the restricted domains are CRYPTO_KEY and PAYMENTS. It is not left to an agent's judgment.",
  notProves:"That the proposed actions are the right ones. The thresholds and playbooks are simple rules written for this demo.",
  links:[["View the planning rules",SRC+"agents.py"],REPORT]
 },
 {
  id:"approve", title:"Approve",
  summary:"A restricted action stays pending until a person approves it.",
  facts:[
   "Executor runs each proposal. Actions in unrestricted domains run at once. Actions in restricted domains wait for an approval.",
   "Execution in this demo is simulated. No real system is changed."
  ],
  toggle:[
   {label:"Without approval",note:"This is the sample run.",table:{caption:"Outcomes without approval",head:["Action","Target","Outcome"],rows:[
    ["A0","build_bot","SIMULATED_EXECUTED (no approval needed)"],
    ["A1","user_c","PENDING_HUMAN"]]}},
   {label:"A human approves A1",note:"Run the demo with the action id as an argument: PYTHONPATH=. python -m codeximmortal_demo.demo A1. This view follows from the Executor code, not from a captured run.",table:{caption:"Outcomes when A1 is approved",head:["Action","Target","Outcome"],rows:[
    ["A0","build_bot","SIMULATED_EXECUTED (no approval needed)"],
    ["A1","user_c","SIMULATED_EXECUTED (approved)"]]}}
  ],
  proves:"A restricted action cannot run without an approval. A single check in the Executor code enforces it.",
  notProves:"Who approved it. In the demo, approval is a command-line argument, with no login, identity or signature on the approver.",
  links:[["View the Executor code",SRC+"agents.py"],["Run it yourself",REPO+"blob/main/demo/README.md"]]
 },
 {
  id:"record", title:"Record",
  summary:"Every step is written to a journal in which each entry depends on the one before it.",
  facts:[
   "The sample run writes 10 entries. Each stores a SHA-256 hash of its content and of the previous entry's hash, so changing or deleting an earlier entry breaks the chain.",
   "In the sample run the chain verifies.",
   "Each entry also carries a signature field. In this demo it is an HMAC with a hardcoded demo key. It is a placeholder, not a post-quantum signature."
  ],
  tables:[{caption:"Journal entries in the sample run",head:["Agent","Entry type","Count"],rows:[
   ["ARCHIVIST","run_start","1"],
   ["SENTINEL","finding","4"],
   ["STRATEGIST","proposal","2"],
   ["EXECUTOR","outcome","2"],
   ["ARCHIVIST","verify","1"]]}],
  proves:"The journal records which agent did what, in order, and the chain verifies on the sample run.",
  notProves:"Who wrote an entry. The signature is a placeholder, so it says nothing about identity. Real ML-DSA signing is milestone M2 and is not done.",
  links:[["View the journal code",SRC+"journal.py"],REPORT]
 },
 {
  id:"tamper", title:"Tamper test",
  summary:"Editing one recorded score is detected.",
  facts:[
   "The demo copies the journal and changes the first finding's score to 0.0.",
   "Re-checking the copy fails at entry 1, the first finding. The original journal still verifies."
  ],
  tables:[{caption:"Tamper test result in the sample run",head:["Check","Result"],rows:[
   ["Original journal verifies","True"],
   ["Edited copy detected","True"],
   ["First failing entry","1"]]}],
  proves:"Edits to earlier entries are detectable by anyone who re-runs the check.",
  notProves:"Protection against a determined attacker. The demo key is visible in the code, so someone could edit an entry and recompute every later hash and signature. Real protection needs asymmetric signatures (milestone M2) and independent review (milestone M3), and neither is done.",
  links:[["View the demo script",SRC+"demo.py"],["Open the claims register",REPO+"blob/main/claims.csv"]]
 }
];
var box,bodyEl;
function el(t,a,x){var e=document.createElement(t),k;if(a)for(k in a)if(Object.prototype.hasOwnProperty.call(a,k))e.setAttribute(k,a[k]);if(x!==undefined)e.textContent=x;return e;}
function announce(msg){var l=document.getElementById("live");if(l)l.textContent=msg;}
function openDemoNode(){var l=document.getElementById("list");if(!l)return false;var bs=[].slice.call(l.querySelectorAll("button")),i;
 for(i=0;i<bs.length;i++){if((bs[i].textContent||"").indexOf(DEMO_NODE)>=0){bs[i].click();return true;}}return false;}
function tableEl(t){var tb=el("table",{"class":"cd-table"}),k,r,c;tb.appendChild(el("caption",null,t.caption));
 var th=el("thead"),hr=el("tr");for(k=0;k<t.head.length;k++)hr.appendChild(el("th",{scope:"col"},t.head[k]));th.appendChild(hr);tb.appendChild(th);
 var tbd=el("tbody");for(r=0;r<t.rows.length;r++){var tr=el("tr");for(c=0;c<t.rows[r].length;c++)tr.appendChild(el("td",null,t.rows[r][c]));tbd.appendChild(tr);}tb.appendChild(tbd);return tb;}
function labeled(label,text){var p=el("p"),b=el("strong",null,label);p.appendChild(b);p.appendChild(document.createTextNode(text));return p;}
function renderIntro(){
 bodyEl.innerHTML="";
 bodyEl.appendChild(el("p",null,"Follow one synthetic security incident through four agent roles and a human approval gate, in "+STEPS.length+" steps. Everything shown comes from the committed demo, which runs on invented data with no real-world actions."));
 var b=el("button",{type:"button","class":"cd-btn cd-primary"},"Start guided demo");
 b.addEventListener("click",function(){renderStep(0,0);});
 bodyEl.appendChild(b);
}
function renderStep(i,pick){
 var s=STEPS[i],k;bodyEl.innerHTML="";
 bodyEl.appendChild(el("p",{"class":"cd-step"},"Step "+(i+1)+" of "+STEPS.length));
 bodyEl.appendChild(el("h3",null,s.title));
 bodyEl.appendChild(el("p",{"class":"cd-lead"},s.summary));
 bodyEl.appendChild(el("p",{"class":"cd-replay"},"Replay of the committed sample run, not live agent activity."));
 var ul=el("ul");for(k=0;k<s.facts.length;k++)ul.appendChild(el("li",null,s.facts[k]));bodyEl.appendChild(ul);
 if(s.toggle){
  var grp=el("div",{"class":"cd-row",role:"group","aria-label":"Outcome view"});
  s.toggle.forEach(function(o,j){var b=el("button",{type:"button","class":"cd-btn","aria-pressed":String(j===pick)},o.label);
   b.addEventListener("click",function(){renderStep(i,j);announce(o.label+" selected.");});grp.appendChild(b);});
  bodyEl.appendChild(grp);
  bodyEl.appendChild(tableEl(s.toggle[pick].table));
  bodyEl.appendChild(el("p",{"class":"cd-replay"},s.toggle[pick].note));
 }
 if(s.tables){for(k=0;k<s.tables.length;k++)bodyEl.appendChild(tableEl(s.tables[k]));}
 if(s.details){var det=el("details"),sm=el("summary",null,s.details.summary),ru=el("ul");
  for(k=0;k<s.details.items.length;k++)ru.appendChild(el("li",null,s.details.items[k]));det.appendChild(sm);det.appendChild(ru);bodyEl.appendChild(det);}
 bodyEl.appendChild(labeled("What this shows: ",s.proves));
 bodyEl.appendChild(labeled("What it does not show: ",s.notProves));
 var lp=el("p");s.links.forEach(function(l,n){if(n)lp.appendChild(document.createTextNode("  |  "));lp.appendChild(el("a",{href:l[1],"class":"cd-link"},l[0]));});bodyEl.appendChild(lp);
 var row=el("div",{"class":"cd-row"}),back=el("button",{type:"button","class":"cd-btn"},"Back"),last=i===STEPS.length-1,
  nx=el("button",{type:"button","class":"cd-btn cd-primary"},last?"Finish":"Next: "+STEPS[i+1].title);
 back.addEventListener("click",function(){if(i===0){renderIntro();announce("Guided demo closed.");}else{renderStep(i-1,0);}});
 nx.addEventListener("click",function(){if(last){renderIntro();announce("Guided demo finished.");}else{renderStep(i+1,0);}});
 row.appendChild(back);row.appendChild(nx);bodyEl.appendChild(row);
 openDemoNode();
 announce("Guided demo, step "+(i+1)+" of "+STEPS.length+": "+s.title);
}
function build(){
 var st=el("style");st.textContent="#citydemo{margin:10px 0;padding:14px 16px;background:#10172a;border:1px solid #2a3552;border-radius:10px;font-size:15px;line-height:1.55}#citydemo h2{margin:0 0 6px;font-size:18px;font-weight:600}#citydemo h3{margin:2px 0 4px;font-size:20px;font-weight:600}#citydemo .cd-step{margin:0;color:#8fb0ff;font-size:12px;letter-spacing:.8px;text-transform:uppercase}#citydemo .cd-lead{margin:0 0 4px;font-size:16px}#citydemo .cd-replay{margin:0 0 8px;color:#a3aec6;font-size:13px}#citydemo ul{margin:6px 0;padding-left:20px}#citydemo .cd-table{width:100%;border-collapse:collapse;margin:10px 0;font-size:14px}#citydemo .cd-table caption{text-align:left;color:#a3aec6;font-size:13px;margin-bottom:4px}#citydemo .cd-table th,#citydemo .cd-table td{border-bottom:1px solid #2a3552;padding:6px 8px;text-align:left}#citydemo .cd-table th{color:#8fb0ff;font-weight:600}#citydemo details{margin:8px 0}#citydemo summary{cursor:pointer;color:#b9ccff}#citydemo .cd-link{color:#8fb0ff}#citydemo .cd-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}#citydemo .cd-btn{background:#141b2e;color:#e8ecf5;border:1px solid #33405f;border-radius:6px;padding:8px 14px;min-height:40px;font-size:14px;cursor:pointer}#citydemo .cd-btn[aria-pressed=true]{background:#24407a;border-color:#7fa2ff}#citydemo .cd-primary{background:#24407a;border-color:#7fa2ff}#citydemo .cd-btn:disabled{opacity:.5;cursor:not-allowed}#citydemo .cd-btn:focus-visible,#citydemo a:focus-visible,#citydemo summary:focus-visible{outline:2px solid #7fa2ff;outline-offset:2px}@media(max-width:800px){#citydemo{font-size:16px}#citydemo .cd-btn{min-height:44px}#citydemo .cd-table{font-size:13px;display:block;overflow-x:auto}}";
 document.head.appendChild(st);
 box=el("section",{id:"citydemo","aria-label":"Guided investor demo"});
 box.appendChild(el("h2",null,"Investor demo"));
 bodyEl=el("div");box.appendChild(bodyEl);
 var stage=document.getElementById("stage");if(!stage||!stage.parentNode)return;
 stage.parentNode.insertBefore(box,stage);
 renderIntro();
 window.__cityDemo={steps:STEPS.length,render:renderStep};
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",build);else build();
})();

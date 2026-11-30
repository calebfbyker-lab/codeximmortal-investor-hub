/* city-demo.js: additive. Guided investor demo, step 1 of 5 (Detect). It does not modify city.js or city-ui.js.
   It opens the existing "Governed agent demo" building through the list view and shows a replay of the
   committed sample report (demo/sample_report.md). It is a replay of a synthetic run, not live agent activity. */
(function(){
"use strict";
if(typeof NODES==="undefined"){return;}
var REPO="https://github.com/calebfbyker-lab/codeximmortal-investor-hub/";
var DEMO_NODE="Governed agent demo";
var STEPS=[
 {
  id:"detect", title:"Detect",
  summary:"A rule flags suspicious activity in a synthetic event stream.",
  facts:[
   "The demo creates 28 synthetic events for four fictional users and one build bot: 24 routine events and 4 planted incidents. No real data, systems or credentials are involved.",
   "Sentinel scores each event with four fixed rules. This is a transparent heuristic, not a trained model, and its accuracy has not been measured.",
   "Four events reach the 0.3 flagging threshold."
  ],
  caption:"Findings in the sample run",
  head:["Event","Actor","What was flagged","Score"],
  rows:[
   ["E900","user_c","Login at 03:00 (off-hours)","0.35"],
   ["E901","user_c","Bulk download (4,200 MB)","0.45"],
   ["E902","user_c","Privileged role granted (key_admin)","0.40"],
   ["E903","build_bot","Dependency hash mismatch","0.70"]
  ],
  rules:[
   "Off-hours login: +0.35",
   "Download over 1,000 MB: +0.45",
   "Privileged role granted: +0.40",
   "Dependency hash mismatch: +0.70",
   "Flag at a score of 0.3 or above"
  ],
  proves:"Detection is deterministic: the same seed produces the same four findings.",
  notProves:"Real-world detection accuracy. The incidents were planted to trigger these rules, so this says nothing about performance on real traffic.",
  source:["View the detection rules",REPO+"blob/main/demo/codeximmortal_demo/agents.py"],
  report:["View the sample report",REPO+"blob/main/demo/sample_report.md"]
 }
];
var box,bodyEl;
function el(t,a,x){var e=document.createElement(t),k;if(a)for(k in a)if(Object.prototype.hasOwnProperty.call(a,k))e.setAttribute(k,a[k]);if(x!==undefined)e.textContent=x;return e;}
function announce(msg){var l=document.getElementById("live");if(l)l.textContent=msg;}
function openDemoNode(){var l=document.getElementById("list");if(!l)return false;var bs=[].slice.call(l.querySelectorAll("button")),i;
 for(i=0;i<bs.length;i++){if((bs[i].textContent||"").indexOf(DEMO_NODE)>=0){bs[i].click();return true;}}return false;}
function link(label,href){return el("a",{href:href,"class":"cd-link"},label);}
function renderIntro(){
 bodyEl.innerHTML="";
 bodyEl.appendChild(el("p",null,"Follow one synthetic security incident through four agent roles and a human approval gate. Everything shown comes from the committed demo, which runs on invented data with no real-world actions."));
 var b=el("button",{type:"button","class":"cd-btn cd-primary"},"Start guided demo");
 b.addEventListener("click",function(){renderStep(0);});
 bodyEl.appendChild(b);
}
function renderStep(i){
 var s=STEPS[i];bodyEl.innerHTML="";
 bodyEl.appendChild(el("p",{"class":"cd-step"},"Step "+(i+1)+" of 5"));
 bodyEl.appendChild(el("h3",null,s.title));
 bodyEl.appendChild(el("p",{"class":"cd-lead"},s.summary));
 bodyEl.appendChild(el("p",{"class":"cd-replay"},"Replay of the committed sample run, not live agent activity."));
 var ul=el("ul"),k;for(k=0;k<s.facts.length;k++)ul.appendChild(el("li",null,s.facts[k]));bodyEl.appendChild(ul);
 var tb=el("table",{"class":"cd-table"});tb.appendChild(el("caption",null,s.caption));
 var th=el("thead"),hr=el("tr");for(k=0;k<s.head.length;k++)hr.appendChild(el("th",{scope:"col"},s.head[k]));th.appendChild(hr);tb.appendChild(th);
 var tbd=el("tbody"),r,c;for(r=0;r<s.rows.length;r++){var tr=el("tr");for(c=0;c<s.rows[r].length;c++)tr.appendChild(el("td",null,s.rows[r][c]));tbd.appendChild(tr);}tb.appendChild(tbd);bodyEl.appendChild(tb);
 var det=el("details"),sm=el("summary",null,"Scoring rules"),ru=el("ul");
 for(k=0;k<s.rules.length;k++)ru.appendChild(el("li",null,s.rules[k]));det.appendChild(sm);det.appendChild(ru);bodyEl.appendChild(det);
 var p1=el("p"),b1=el("strong",null,"What this shows: ");p1.appendChild(b1);p1.appendChild(document.createTextNode(s.proves));bodyEl.appendChild(p1);
 var p2=el("p"),b2=el("strong",null,"What it does not show: ");p2.appendChild(b2);p2.appendChild(document.createTextNode(s.notProves));bodyEl.appendChild(p2);
 var lp=el("p");lp.appendChild(link(s.source[0],s.source[1]));lp.appendChild(document.createTextNode("  |  "));lp.appendChild(link(s.report[0],s.report[1]));bodyEl.appendChild(lp);
 var row=el("div",{"class":"cd-row"}),back=el("button",{type:"button","class":"cd-btn"},"Back"),nx=el("button",{type:"button","class":"cd-btn cd-primary",disabled:"disabled",title:"The next step is not available yet"},"Next: Propose action (not yet available)");
 back.addEventListener("click",function(){renderIntro();announce("Guided demo closed.");});
 row.appendChild(back);row.appendChild(nx);bodyEl.appendChild(row);
 openDemoNode();
 announce("Guided demo, step "+(i+1)+" of 5: "+s.title);
}
function build(){
 var st=el("style");st.textContent="#citydemo{margin:10px 0;padding:14px 16px;background:#10172a;border:1px solid #2a3552;border-radius:10px;font-size:15px;line-height:1.55}#citydemo h2{margin:0 0 6px;font-size:18px;font-weight:600}#citydemo h3{margin:2px 0 4px;font-size:20px;font-weight:600}#citydemo .cd-step{margin:0;color:#8fb0ff;font-size:12px;letter-spacing:.8px;text-transform:uppercase}#citydemo .cd-lead{margin:0 0 4px;font-size:16px}#citydemo .cd-replay{margin:0 0 8px;color:#a3aec6;font-size:13px}#citydemo ul{margin:6px 0;padding-left:20px}#citydemo .cd-table{width:100%;border-collapse:collapse;margin:10px 0;font-size:14px}#citydemo .cd-table caption{text-align:left;color:#a3aec6;font-size:13px;margin-bottom:4px}#citydemo .cd-table th,#citydemo .cd-table td{border-bottom:1px solid #2a3552;padding:6px 8px;text-align:left}#citydemo .cd-table th{color:#8fb0ff;font-weight:600}#citydemo details{margin:8px 0}#citydemo summary{cursor:pointer;color:#b9ccff}#citydemo .cd-link{color:#8fb0ff}#citydemo .cd-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}#citydemo .cd-btn{background:#141b2e;color:#e8ecf5;border:1px solid #33405f;border-radius:6px;padding:8px 14px;min-height:40px;font-size:14px;cursor:pointer}#citydemo .cd-primary{background:#24407a;border-color:#7fa2ff}#citydemo .cd-btn:disabled{opacity:.5;cursor:not-allowed}#citydemo .cd-btn:focus-visible,#citydemo a:focus-visible,#citydemo summary:focus-visible{outline:2px solid #7fa2ff;outline-offset:2px}@media(max-width:800px){#citydemo{font-size:16px}#citydemo .cd-btn{min-height:44px}#citydemo .cd-table{font-size:13px}}";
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

(function(){
"use strict";
/* city-ui.js: additive interaction layer. It does not modify city.js. It reads NODES and DISTRICTS from
   graph-data.js and drives the existing list view and panel through the DOM. */
if(typeof NODES==="undefined"||typeof DISTRICTS==="undefined"){return;}
var REPO="https://github.com/calebfbyker-lab/codeximmortal-investor-hub/";
var PUBLIC_REPOS=["codeximmortalagent","codeximmortalmaster","codeximmortal-homelab-starter","codeximmortal-investor-hub","codeximmortal-model-lab","codex-local-llm","CodexImmortal-ImmortalOS","codeximmortal-mcp","codeximmortal-commerceos"];
var EVS=["specified","packaged","tested","simulation","unverified"];
var CLAIMLINE={C01:2,C02:3,C03:4,C04:5,C08:9,C09:10,C10:11,C16:17,C17:18,C28:29};
var LINKS={
 "ms-m1":[["claims.csv C28 (target, not evidence)","claims.csv","C28"]],
 "ms-m2":[["claims.csv C10 (signer status)","claims.csv","C10"]],
 "ms-m3":[["claims.csv C11 (independent review: unknown)","claims.csv",null]],
 "co-workflow":[["claims.csv C17","claims.csv","C17"]],
 "pr-trust":[["claims.csv C08","claims.csv","C08"]],
 "pr-doctrine":[["claims.csv C08","claims.csv","C08"]],
 "pr-hunt":[["claims.csv C08","claims.csv","C08"]],
 "pr-pqc":[["claims.csv C16","claims.csv","C16"]],
 "pr-heal":[["claims.csv C16","claims.csv","C16"]],
 "pr-a2a":[["claims.csv C09","claims.csv","C09"]],
 "pr-kill":[["claims.csv C09","claims.csv","C09"]],
 "pr-memory":[["claims.csv C09","claims.csv","C09"]]
};
function byId(i){for(var k=0;k<NODES.length;k++)if(NODES[k].id===i)return NODES[k];return null;}
function demoNode(){for(var k=0;k<NODES.length;k++)if(/demo folder in this repository/i.test(NODES[k].what||""))return NODES[k];return null;}
var dn=demoNode();
if(dn){LINKS[dn.id]=[["demo/README.md","blob","demo/README.md"],["demo/sample_report.md","blob","demo/sample_report.md"],["claims.csv C01","claims.csv","C01"],["claims.csv C02","claims.csv","C02"]]}
function el(t,a,x){var e=document.createElement(t),k;if(a)for(k in a)if(Object.prototype.hasOwnProperty.call(a,k))e.setAttribute(k,a[k]);if(x!==undefined)e.textContent=x;return e;}
function claimUrl(c){var n=c&&CLAIMLINE[c];return REPO+"blob/main/claims.csv"+(n?"#L"+n:"");}
var proofPublished=null;
function checkProof(){if(!window.fetch){proofPublished=false;return;}
 fetch("proof/message.json",{cache:"no-store"}).then(function(r){proofPublished=!!r.ok;}).catch(function(){proofPublished=false;});}
function linksFor(n){var out=[],L=LINKS[n.id]||[],i;
 for(i=0;i<L.length;i++){var l=L[i];
  if(l[1]==="claims.csv")out.push([l[0],claimUrl(l[2])]);
  else if(l[1]==="blob")out.push([l[0],REPO+"blob/main/"+l[2]]);}
 if(n.vis==="public"&&PUBLIC_REPOS.indexOf(n.name)>=0)out.push(["Repository: "+n.name,"https://github.com/calebfbyker-lab/"+n.name]);
 if(dn&&n.id===dn.id){out.push([proofPublished?"Proof page (bundle found: verify it in the page)":"Proof page (no bundle published yet; verifies nothing)","proof.html"]);}
 if(n.id==="wb-hub")out.push(["Claims register (claims.csv)",claimUrl(null)]);
 return out;}
var bar,badge,results,tourBox,state={ev:"all",q:"",tour:-1};
function listButtons(){var l=document.getElementById("list");return l?[].slice.call(l.querySelectorAll("button")):[];}
function openNode(n){var bs=listButtons(),i,nm=n.name;
 for(i=0;i<bs.length;i++)if((bs[i].textContent||"").indexOf(nm)>=0){bs[i].click();return true;}}
 return false;}
function setHash(n){try{if(history.replaceState)history.replaceState(null,"","#node="+encodeURIComponent(n.id));}catch(e){}}
function nodeFromPanel(){var p=document.getElementById("panel"),h=p&&p.querySelector("h2");if(!h)return null;var t=h.textContent,k;
 for(k=0;k<NODES.length;k++)if(NODES[k].name===t)return NODES[k];return null;}
var applying=false;
function decoratePanel(){var p=document.getElementById("panel");if(!p||applying)return;var n=nodeFromPanel();
 var old=p.querySelector("#ui-links");if(old&&old.getAttribute("data-id")===(n&&n.id))return;if(old)old.remove();
 if(!n)return;applying=true;setHash(n);var ls=linksFor(n),box=el("div",{id:"ui-links","data-id":n.id});
 box.appendChild(el("h3",null,"Evidence links"));
 if(!ls.length){box.appendChild(el("p",{"class":"meta"},"No evidence links recorded for this building. [unknown]"));}
 else{var ul=el("ul",{style:"margin:0;padding-left:18px"}),i;for(i=0;i<ls.length;i++){var li=el("li"),a=el("a",{href:ls[i][1],style:"color:var(--link)"},ls[i][0]);li.appendChild(a);ul.appendChild(li);}box.appendChild(ul);}
 var sh=el("button",{type:"button","class":"uib"},"Copy link to this building");
 sh.addEventListener("click",function(){var u=location.href.split("#")[0]+"#node="+encodeURIComponent(n.id);
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(u).then(function(){sh.textContent="Link copied";},function(){sh.textContent=u;});}else{sh.textContent=u;}});
 box.appendChild(sh);p.appendChild(box);applying=false;}
function matches(n){var q=state.q.toLowerCase();
 if(state.ev!=="all"&&n.ev!==state.ev)return false;
 if(!q)return true;
 return ((n.name||"")+" "+(n.what||"")+" "+(n.why||"")+" "+(n.not||"")+" "+(n.id)).toLowerCase().indexOf(q)>=0;}
function renderResults(){results.innerHTML="";var c=0,k;
 for(k=0;k<NODES.length;k++){var n=NODES[k];if(!matches(n))continue;c++;
  if(c>40)continue;var li=el("li"),b=el("button",{type:"button","class":"uib"},n.name+"  ["+n.ev+"]");
  (function(nn){b.addEventListener("click",function(){state.tour=-1;renderTour();openNode(nn);});})(n);li.appendChild(b);results.appendChild(li);}
 var cnt=document.getElementById("ui-count");if(cnt)cnt.textContent=c+" of "+NODES.length+" buildings match"+(c>40?" (first 40 shown)":"")+".";
 var live=document.getElementById("live");if(live)live.textContent=c+" buildings match.";}
var TOUR=[
 {t:"The demo",id:function(){return dn&&dn.id;},real:"A governed-agent demo (Sentinel, Strategist, Executor, Archivist) runs on synthetic data. 8 unit tests passed in the author's environment.",not:"Not run in CI. Detection is fixed rules with no measured accuracy. The journal signature is a placeholder HMAC, not post-quantum."},
 {t:"The claims register",id:function(){return "wb-hub";},real:"Every claim in claims.csv has an evidence level, an evidence path, limitations and an as-of date.",not:"Evidence levels are self-assessed. Several claims are marked unknown, on purpose.",link:["Open claims.csv",claimUrl(null)]},
 {t:"The proof page",id:function(){return dn&&dn.id;},real:"A script and a browser page exist to sign a demo run with ML-DSA and let you re-check the hash chain.",not:"The script has not been run against liboqs by anyone outside the author, and unless a bundle is published the page verifies nothing. A self-run is not independent evidence.",link:["Open the proof page","proof.html"]},
 {t:"The milestones",id:function(){return "ms-m1";},real:"M1 (demo in CI), M2 (real ML-DSA in the demo) and M3 (independent review) are drawn as construction sites.",not:"None of the three is done. Target dates are targets, not commitments."},
 {t:"The unknowns",id:function(){return null;},real:"Stated openly in the README and claims.csv: revenue, customers, pipeline, unit economics, independent review, legal entity, insurance and any agent-market sale.",not:"No evidence is supplied for any of these. List prices are not collected revenue. Any valuation figure here is arithmetic, not a forecast.",link:["Open claims.csv",claimUrl(null)]}
];
function renderTour(){tourBox.innerHTML="";if(state.tour<0){tourBox.style.display="none";return;}tourBox.style.display="block";
 var s=TOUR[state.tour];
 tourBox.appendChild(el("strong",null,"Tour "+(state.tour+1)+" of "+TOUR.length+": "+s.t));
 var r=el("p",null,"What is real: "+s.real),nt=el("p",null,"What is not true yet: "+s.not);tourBox.appendChild(r);tourBox.appendChild(nt);
 if(s.link){var a=el("a",{href:s.link[1],style:"color:var(--link)"},s.link[0]);tourBox.appendChild(a);}
 var row=el("div",{"class":"uirow"}),pv=el("button",{type:"button","class":"uib"},"Back"),nx=el("button",{type:"button","class":"uib"},state.tour===TOUR.length-1?"Finish":"Next"),ex=el("button",{type:"button","class":"uib"},"Exit tour");
 pv.disabled=state.tour===0;
 pv.addEventListener("click",function(){state.tour--;goTour();});
 nx.addEventListener("click",function(){if(state.tour===TOUR.length-1){state.tour=-1;renderTour();}else{state.tour++;goTour();}});
 ex.addEventListener("click",function(){state.tour=-1;renderTour();});
 row.appendChild(pv);row.appendChild(nx);row.appendChild(ex);
 tourBox.appendChild(row);
 var live=document.getElementById("live");if(live)live.textContent="Tour step "+(state.tour+1)+": "+s.t;}
function goTour(){renderTour();var s=TOUR[state.tour];if(!s)return;var id=s.id(),n=id&&byId(id);if(n)openNode(n);}
function selfCheck(){var issues=[],proto=NODES.filter(function(n){return n.d==="proto";}).length,pd=DISTRICTS.some(function(d){return d.id==="proto";});
 var c=window.__city,up=!!(c&&typeof c.fillers==="function");
 if(!c)issues.push("renderer not started");
 else if(c.nodes!==NODES.length)issues.push("renderer has "+c.nodes+" nodes, data has "+NODES.length);
 if(proto&&!pd)issues.push("prototypes district fell back into War Lab (layout shim did not apply)");
 var ids={},dup=0;NODES.forEach(function(n){if(ids[n.id])dup++;ids[n.id]=1;});if(dup)issues.push(dup+" duplicate node ids");
 var bad=NODES.filter(function(n){return EVS.indexOf(n.ev)<0;}).length;if(bad)issues.push(bad+" nodes with unknown evidence level");
 var txt="Data check: "+NODES.length+" nodes, "+(pd?"prototypes district placed":(proto?"prototypes district NOT placed":"no prototypes district"))+", upgrade layer "+(up?"applied":"not applied or not detected")+", "+issues.length+" issue"+(issues.length===1?"":"s")+(issues.length?": "+issues.join("; "):"")+".";
 badge.textContent=txt;badge.style.borderColor=issues.length?"var(--danger-strong)":"var(--ok)";}
function deepLink(){var m=/[#&]node=([^&]+)/.exec(location.hash||"");if(!m)return;var n=byId(decodeURIComponent(m[1]));
 if(!n){badge.setAttribute("data-note","Unknown node in link: "+m[1]);return;}
 var tries=0,iv=setInterval(function(){tries++;if(listButtons().length&&openNode(n)||tries>40)clearInterval(iv);},250);}
function build(){
 var st=el("style");st.textContent="#cityui{margin:10px 0;padding:12px;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-m);font-size:var(--fs-body);box-shadow:var(--shadow-1)}#cityui .uirow{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0;align-items:center}#cityui input{min-height:40px}.uib{background:var(--surface);color:var(--text);border:1px solid var(--border-strong);border-radius:var(--radius-l);padding:8px 14px;min-height:40px;font-size:var(--fs-body)}.uib[aria-pressed=true]{background:var(--accent-press);border-color:var(--accent)}.uib:disabled{opacity:.45}.uib:focus-visible,#cityui input:focus-visible,#cityui a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}#ui-results{list-style:none;margin:6px 0;padding:0;max-height:180px;overflow:auto}#ui-results .uib{border-radius:6px;width:100%;text-align:left}#ui-tour{display:none;margin-top:8px;padding:10px;border:1px solid var(--gold-border);background:var(--gold-bg);border-radius:var(--radius-s)}#ui-badge{margin-top:8px;padding:6px 8px;border:1px solid var(--ok-border);border-radius:6px;font-size:var(--fs-caption);color:var(--text-2)}#list button,#filters button,#chips button{min-height:36px}@media(max-width:800px){#cityui{font-size:var(--fs-m)}.uib{min-height:44px}#list button{min-height:44px}}";
 document.head.appendChild(st);
 bar=el("section",{id:"cityui","aria-label":"Search, filters and guided tour"});
 var row1=el("div",{"class":"uirow"}),q=el("input",{type:"search",id:"ui-q",placeholder:"Search buildings (name, what it is, what is not true)","aria-label":"Search buildings",style:"flex:1;min-width:200px"});
 q.addEventListener("input",function(){state.q=q.value;renderResults();});
 var tb=el("button",{type:"button","class":"uib"},"Start guided tour");tb.addEventListener("click",function(){state.tour=0;goTour();});
 row1.appendChild(q);row1.appendChild(tb);bar.appendChild(row1);
 var row2=el("div",{"class":"uirow",role:"group","aria-label":"Evidence level filter"});row2.appendChild(el("span",{"class":"meta"},"Evidence:"));
 ["all"].concat(EVS).forEach(function(e){var cnt=e==="all"?NODES.length:NODES.filter(function(n){return n.ev===e;}).length,b=el("button",{type:"button","class":"uib","aria-pressed":String(e===state.ev)},e+" ("+cnt+")");
  b.addEventListener("click",function(){state.ev=e;[].slice.call(row2.querySelectorAll("button")).forEach(function(x){x.setAttribute("aria-pressed","false");});b.setAttribute("aria-pressed","true");renderResults();});row2.appendChild(b);});
 bar.appendChild(row2);
 bar.appendChild(el("p",{id:"ui-count","class":"meta",role:"status"},""));
 results=el("ul",{id:"ui-results","aria-label":"Matching buildings"});bar.appendChild(results);
 bar.appendChild(el("p",{"class":"meta"},"Search and the evidence filter list matching buildings and open their panels. They do not dim the 3D view."));
 tourBox=el("div",{id:"ui-tour",role:"region","aria-label":"Guided tour"});bar.appendChild(tourBox);
 badge=el("div",{id:"ui-badge",role:"status"},"Data check: running...");bar.appendChild(badge);
 var stage=document.getElementById("stage");stage.parentNode.insertBefore(bar,stage);
 var p=document.getElementById("panel");if(p){new MutationObserver(function(){decoratePanel();}).observe(p,{childList:true});}
 renderResults();checkProof();deepLink();
 window.addEventListener("hashchange",deepLink);
 setTimeout(selfCheck,1500);setTimeout(selfCheck,5000);
 window.__cityUI={state:state,matches:function(){return NODES.filter(matches).length;},selfCheck:selfCheck,links:linksFor};
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",build);else build();
})();

/* world/game/research.js: the proposal writer's retrieval and drafting layer for the game kernel. Pure logic: no DOM, no network, no storage, no eval.
   It routes a query over three corpora the repo already has - the stable doctrine (CAG: the whole small corpus rides in context, nothing is missed by retrieval),
   the churning game logs (RAG: BM25 over the ledger and lineage entries), and the entity graph (GRAPH: one-hop neighbors of the entities named in the query).
   It reacts to a game view with threshold triggers (reactive layer) and drafts a plain-text proposal (generative layer) with cited evidence and a reviewer box;
   nothing it writes is canon and nothing is applied anywhere - a human decides, exactly like the select.js proposal export.
   Content policy, fail-closed: passages containing banned claims (revenue, customers, money...) or currency symbols are withheld and counted, never shown.
   Deterministic: same inputs give the same proposal (no clock, no randomness). Loads as window.WorldGameResearch and with require() in Node.
   Tests: node --test tools/world_game/proposal-writer.test.js */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.WorldGameResearch=api;})(typeof self!=="undefined"?self:this,function(){
"use strict";
var BANNED_KEY=/revenue|customer|price|payment|money|wallet|salary|profit|securities|valuation/i,CURRENCY=/[\$\u20ac\u00a3\u00a5]/,CAG_LIMIT=12000,BM25_K1=1.5,BM25_B=0.75;
function tokenize(text){return String(text).toLowerCase().replace(/[^a-z0-9\s-]/g," ").split(/\s+/).filter(function(w){return w.length>2;});}
function totalChars(docs){var n=0,i;for(i=0;i<docs.length;i++)n+=docs[i].text.length;return n;}
function makeIndex(docs){var df={},postings=[],i,tok,avg=0,j;
 for(i=0;i<docs.length;i++){tok=tokenize(docs[i].text);postings.push(tok);avg+=tok.length;
  var seen={};for(j=0;j<tok.length;j++)if(!seen[tok[j]]){seen[tok[j]]=1;df[tok[j]]=(df[tok[j]]||0)+1;}}
 avg=docs.length?avg/docs.length:1;
 return {docs:docs,postings:postings,df:df,avg:avg,N:docs.length};}
function bm25Search(index,query,k){var q=tokenize(query),scores=[],i,j,t,tf,idf,d;
 for(i=0;i<index.N;i++){d=0;
  for(j=0;j<q.length;j++){t=q[j];tf=0;
   var p=index.postings[i],m;for(m=0;m<p.length;m++)if(p[m]===t)tf++;
   if(!tf)continue;
   idf=Math.log(1+(index.N-(index.df[t]||0)+0.5)/((index.df[t]||0)+0.5));
   d+=idf*tf/(tf+BM25_K1*(1-BM25_B+BM25_B*p.length/index.avg));}
  scores.push({i:i,s:d});}
 scores.sort(function(a,b){return b.s-a.s||index.docs[a.i].id<index.docs[b.i].id?-1:1;});
 return scores.slice(0,k||5).filter(function(x){return x.s>0;}).map(function(x){return index.docs[x.i];});}
function entityQuery(query,graph){var q=tokenize(query),hits={},i,n;
 for(i=0;i<graph.nodes.length;i++){n=graph.nodes[i];var nt=tokenize(n.name+" "+n.id);
  for(var j=0;j<q.length;j++)for(var m=0;m<nt.length;m++)if(q[j]===nt[m])hits[n.id]=1;}
 return Object.keys(hits);}
function graphPassages(graph,ids){var out=[],i,j,e,n,relOf={};
 for(i=0;i<graph.edges.length;i++){e=graph.edges[i];
  if(ids.indexOf(e.a)>=0)relOf[e.b]=(relOf[e.b]||[]).concat(e.rel+" "+e.a);
  if(ids.indexOf(e.b)>=0)relOf[e.a]=(relOf[e.a]||[]).concat(e.rel+" "+e.b);}
 for(i=0;i<graph.nodes.length;i++){n=graph.nodes[i];
  if(ids.indexOf(n.id)<0&&!relOf[n.id])continue;
  out.push({id:"graph:"+n.id,text:n.name+" ("+n.kind+"): "+(relOf[n.id]?relOf[n.id].join("; "):"the node the query named")+". "+String(n.note||"")});}
 return out;}
function route(query,corpora){var c=corpora||{};
 if(c.graph&&entityQuery(query,c.graph).length)return {mode:"GRAPH",passages:graphPassages(c.graph,entityQuery(query,c.graph))};
 var doc=c.doctrine||[];
 if(doc.length&&totalChars(doc)<=CAG_LIMIT)return {mode:"CAG",passages:doc.slice()};
 var pool=(c.logs&&c.logs.length)?c.logs:doc;
 if(pool.length)return {mode:"RAG",passages:bm25Search(makeIndex(pool),query,5)};
 return {mode:"NONE",passages:[]};}
function policyFilter(passages){var keep=[],held=0,i;
 for(i=0;i<passages.length;i++){if(BANNED_KEY.test(passages[i].text)||CURRENCY.test(passages[i].text))held++;else keep.push(passages[i]);}
 return {passages:keep,held:held};}
function giniOf(values){var v=values.slice().sort(function(a,b){return a-b;}),n=v.length,tot=0,g=0,i;
 for(i=0;i<n;i++)tot+=v[i];if(!tot||n<2)return 0;
 for(i=0;i<n;i++)g+=(2*(i+1)-n-1)*v[i];return g/(n*tot);}
function react(view,opts){var o=opts||{},out=[],i,hs=view&&view.houses||[],minC=Infinity,minH=null,maxC=0;
 if(!hs.length)return out;
 for(i=0;i<hs.length;i++){if(hs[i].crowned<minC){minC=hs[i].crowned;minH=hs[i];}maxC=Math.max(maxC,hs[i].crowned);}
 var g=giniOf(hs.map(function(h){return Math.max(0,Number(h.treasury)||0);}));
 if(g>(o.giniAt||0.6))out.push({why:"treasury gini "+g.toFixed(2)+" is above "+(o.giniAt||0.6),numbers:{gini:Math.round(g*100)/100},
  suggest:[{key:"hoardBleed",direction:"up"},{key:"rubber",direction:"up"}]});
 if(minH&&maxC>0&&minC/maxC<(o.weakAt||0.2))out.push({why:minH.name+" holds "+minC+" crowns against a leader's "+maxC,
  numbers:{weak:minH.id,minCrowns:minC,maxCrowns:maxC},suggest:[{key:"rubber",direction:"up"}]});
 if(view.cards&&view.cards.length>(o.cardsAt||8))out.push({why:view.cards.length+" escalation cards pending (decision fatigue)",
  numbers:{cards:view.cards.length},suggest:[{key:"meshStage",direction:"up"},{key:"meshRate",direction:"down"}]});
 for(i=0;i<hs.length;i++)if(hs[i].fault){out.push({why:"containment fault in the Weapon Lab of "+hs[i].name,
  numbers:{house:hs[i].id},suggest:[{key:"faultChance",direction:"down"}],action:"clearFault"});break;}
 return out;}
function writeProposal(view,retrieval,trigger){var L=[],held=0,pol,src,i;
 L.push("SIMULATION PROPOSAL (not canon, not a record of anything real)");
 L.push("Reactive layer: this was drafted because "+trigger.why+".");
 L.push("Everything here is simulation. Codex cash is a simulation score; registry figures are illustrations. Nothing is sent anywhere; a human decides.");
 L.push("");
 L.push("OBSERVATION");
 if(view){var hs=view.houses||[];L.push("Season "+view.season+", tick "+view.tick+", crown "+(view.king||"none")+", "+hs.length+" houses.");
  for(i=0;i<hs.length;i++)L.push("  "+hs[i].name+": score "+hs[i].K+", treasury "+Math.round(hs[i].treasury)+", crowns "+hs[i].crowned+".");}
 if(trigger.numbers)L.push("Trigger numbers: "+JSON.stringify(trigger.numbers)+".");
 L.push("");
 L.push("EVIDENCE (retrieved, mode "+(retrieval?retrieval.mode:"NONE")+")");
 pol=policyFilter(retrieval?retrieval.passages:[]);held=pol.held;
 for(i=0;i<pol.passages.length;i++){src=pol.passages[i];L.push("["+src.id+"] "+String(src.text).replace(/\s+/g," ").trim().slice(0,240));}
 if(!pol.passages.length)L.push("(no passages cleared the content policy for this query)");
 if(held)L.push("("+held+" passage(s) withheld by the content policy: banned claims or currency symbols)");
 L.push("");
 L.push("PROPOSED CHANGE");
 for(i=0;i<(trigger.suggest||[]).length;i++)L.push("  tuning "+trigger.suggest[i].key+" "+trigger.suggest[i].direction+" (exact value is a human decision; clamped by world/game/tuning.js ranges)");
 if(trigger.action)L.push("  steward action "+trigger.action+" (available in the panel now)");
 L.push("");
 L.push("RISKS: second-order effects are unmeasured; run node tools/world_game/harness.js 30 30 with the proposed override before applying.");
 L.push("Reviewer decision (a human fills this in): approve / hold / reject");
 L.push("Reviewer notes:");
 return L.join("\n");}
return {tokenize:tokenize,makeIndex:makeIndex,bm25Search:bm25Search,route:route,react:react,writeProposal:writeProposal,
 policyFilter:policyFilter,giniOf:giniOf,CAG_LIMIT:CAG_LIMIT};});

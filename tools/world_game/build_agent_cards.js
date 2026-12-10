"use strict";
/* tools/world_game/build_agent_cards.js
   Builds the four MN-NET agent cards (A2A v1.0 shape) and a registry with a SHA3-256 hash per card.
   Run from the repo root: node tools/world_game/build_agent_cards.js
   Writes docs/a2a/<agent>/agent-card.json and docs/a2a/index.json.
   Simulation roles only. No A2A endpoint is running: the interface URL is reserved for a future gateway. */
const fs=require("fs"),path=require("path"),crypto=require("crypto");
const BASE="https://calebfbyker-lab.github.io/codeximmortal-investor-hub/";
const NOTE=" Simulation role: an illustration, not a running agent. The A2A endpoint below is reserved and not live yet.";
const AGENTS=[
 {id:"sentinel",name:"SENTINEL",description:"Watches the simulated city and swarm for anomalies and scores every spawn event."+NOTE,
  skills:[{id:"anomaly-score",name:"Anomaly score",description:"Scores a bot, house or spawn event from 0 to 1 against its own history.",tags:["monitoring","scoring"],examples:["Score the spawn event for genome 3f9a"]},
          {id:"threat-motif",name:"Repeated pattern watch",description:"Flags a pattern that repeats across episodes so ARCHIVIST can promote it to semantic memory.",tags:["monitoring","memory"]}]},
 {id:"strategist",name:"STRATEGIST",description:"Plans missions, allocates compute and proposes spawn orders for the simulated swarm."+NOTE,
  skills:[{id:"mission-plan",name:"Mission plan",description:"Turns a goal into a ranked list of tasks using semantic, episodic and procedural memory.",tags:["planning","memory"],examples:["Plan next week's build order for house 3"]},
          {id:"spawn-order",name:"Spawn order",description:"Proposes a child genome. Subject to depth cap 5, branching cap 4, the poison gate and the human gate.",tags:["evolution","governance"]}]},
 {id:"archivist",name:"ARCHIVIST",description:"Owns memory and lineage: records, promotes, compresses and audits what the swarm learns."+NOTE,
  skills:[{id:"memory-recall",name:"Memory recall",description:"Returns a bounded packet of facts, similar episodes, procedures and skills for a task.",tags:["memory","retrieval"],examples:["Recall episodes similar to a failed lockdown"]},
          {id:"lineage-verify",name:"Lineage verify",description:"Checks that a genome or ledger entry hash-chains back to its parent without a break.",tags:["lineage","audit"]},
          {id:"memory-promote",name:"Memory promote",description:"Promotes an episode to a procedure or skill only after repeated benchmark success.",tags:["memory","governance"]}]},
 {id:"executor",name:"EXECUTOR",description:"Runs approved plans in three phases: automated work, a human gate, then an audit stamp."+NOTE,
  skills:[{id:"run-plan",name:"Run plan",description:"Executes an approved plan. Pauses at input-required for any human gate, and records an audit stamp when done.",tags:["execution","governance"]},
          {id:"rollback",name:"Rollback",description:"Restores the last attested checkpoint when a post-run check fails.",tags:["execution","safety"]}]}
];
function canon(v){if(Array.isArray(v))return v.map(canon);if(v&&typeof v==="object"){const o={};for(const k of Object.keys(v).sort())o[k]=canon(v[k]);return o;}return v;}
function sha3(obj){return crypto.createHash("sha3-256").update(JSON.stringify(canon(obj))).digest("hex");}
function card(a){return {name:a.name,description:a.description,version:"0.1.0",
 supportedInterfaces:[{url:BASE+"a2a/v1/"+a.id,protocolBinding:"JSONRPC"}],
 provider:{organization:"CodexImmortal",url:BASE},
 capabilities:{streaming:false,pushNotifications:false},
 defaultInputModes:["application/json"],defaultOutputModes:["application/json"],
 skills:a.skills};}
const REQUIRED=["name","description","version","supportedInterfaces","capabilities","defaultInputModes","defaultOutputModes","skills"];
function check(c){const bad=REQUIRED.filter(k=>c[k]===undefined);if(!c.supportedInterfaces||!c.supportedInterfaces.length)bad.push("supportedInterfaces[0]");
 (c.skills||[]).forEach(s=>["id","name","description","tags"].forEach(k=>{if(!s[k])bad.push("skills."+(s.id||"?")+"."+k);}));return bad;}
function build(){const cards={},index={version:1,note:"simulation roles; endpoints reserved, not live",agents:[]};
 for(const a of AGENTS){const c=card(a),bad=check(c);if(bad.length)throw new Error(a.id+" card is missing "+bad.join(", "));
  cards[a.id]=c;index.agents.push({id:a.id,name:a.name,card:"a2a/"+a.id+"/agent-card.json",sha3:sha3(c),status:"simulation, endpoint not live"});}
 index.chain=sha3(index.agents.map(x=>x.sha3));return {cards,index};}
if(require.main===module){const root=path.join(__dirname,"..","..","docs","a2a"),r=build();
 for(const id of Object.keys(r.cards)){fs.mkdirSync(path.join(root,id),{recursive:true});fs.writeFileSync(path.join(root,id,"agent-card.json"),JSON.stringify(r.cards[id],null,2)+"\n");}
 fs.writeFileSync(path.join(root,"index.json"),JSON.stringify(r.index,null,2)+"\n");console.log("wrote 4 cards and docs/a2a/index.json, chain "+r.index.chain.slice(0,12));}
module.exports={build,check,sha3,canon,AGENTS};

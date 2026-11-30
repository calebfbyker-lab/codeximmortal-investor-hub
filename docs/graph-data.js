// City map data. Every node: evidence level, what it is, why a reviewer cares, what is NOT yet true.
// Evidence levels: specified, packaged, tested, simulation, unverified. Unknown stays unknown.
// Source: docs/ecosystem-repos.md (snapshot 2026-11-27, metadata only), the README "What is real today" table,
// and claims.csv (claim IDs are cited in each prototype's "why" text).
// Repo names and public/private status were rechecked against the GitHub account on 2026-11-30.
// Rendering note: use type "repo", "module", "product" or "site" for anything that may be "specified" or
// "unverified". Other types are drawn as solid buildings and would look more built than they are.
const EVIDENCE = {
  specified:  "Specified: written design only. No code is claimed.",
  packaged:   "Packaged: files exist, as described in this data room. Not independently verified.",
  tested:     "Tested: automated tests passed in the environment named below. No CI run or outside review yet.",
  simulation: "Simulation: a prototype that runs on simulated data. Its outputs are not real-world results.",
  unverified: "Unverified: only repository metadata was reviewed. Contents, tests and deployment are unknown."
};
const DISTRICTS = [
  {id:"warlab", name:"War Lab", color:"#c2415b"},
  {id:"commercial", name:"Commercial", color:"#d49a2a"},
  {id:"research", name:"Research", color:"#3fa7c9"},
  {id:"infra", name:"Infrastructure", color:"#6fb36b"},
  {id:"web", name:"Web", color:"#9b6fd1"},
  {id:"proto", name:"Prototypes", color:"#e08a3c"}
];
const NODES = [
 // War Lab
 {id:"wl-warlab", d:"warlab", name:"codeximmortal-warlab", type:"repo", vis:"private", ev:"specified",
  what:"Private repository for the War Lab platform and its CI module blueprints.",
  why:"It holds the design of the 50+ module defense research track. Reviewers can ask to see the blueprints under NDA.",
  not:"Blueprints are written specifications. No running platform, certification or government endorsement is claimed."},
 {id:"wl-master", d:"warlab", name:"codeximmortalmaster", type:"repo", vis:"public", ev:"packaged",
  what:"Public repository described as a governed multi-agent platform with PQC, a BFT agent mesh, sharded storage and attested audit trails.",
  why:"It is the public face of the War Lab architecture, so a reviewer can read it directly.",
  not:"A liboqs-based ML-DSA signer file (pqc_signer_oqs.py) and several test files exist. Test results and CI evidence are not published, and how much of the description is implemented has not been checked in this data room."},
 {id:"wl-earlier", d:"warlab", name:"codeximmortalwarlab", type:"repo", vis:"private", ev:"unverified",
  what:"Earlier War Lab repository, private.",
  why:"Shows project history. It is not the current plan.",
  not:"Contents and status are unknown here."},
 {id:"wl-bazaar", d:"warlab", name:"codex-sovereign-bazaar", type:"repo", vis:"private", ev:"unverified",
  what:"CI-043 FastAPI backend and ERC-721 contract, marked UNCERTIFIED and testnet only.",
  why:"It would show how attested records could be minted. The repository itself says it is not certified.",
  not:"Not audited, not certified, no mainnet use. Test status is unknown."},
 {id:"wl-pqc", d:"warlab", name:"PQC Spine", type:"module", vis:"design", ev:"specified",
  what:"Planned post-quantum cryptography layer using ML-KEM, ML-DSA and SLH-DSA.",
  why:"Post-quantum readiness is a core claim. Real signing in the demo is milestone M2 in the plan.",
  not:"A signer file exists in codeximmortalmaster, but its tests and CI evidence are pending. The demo here uses an HMAC placeholder."},
 {id:"wl-vault", d:"warlab", name:"Shard Vault", type:"module", vis:"design", ev:"specified",
  what:"Planned Shamir-split storage across IPFS, Arweave and Filecoin.",
  why:"Addresses recoverability of audit records and keys.",
  not:"Written design only. No storage has been deployed or tested."},
 {id:"wl-mesh", d:"warlab", name:"MN-NET Agent Mesh", type:"module", vis:"design", ev:"specified",
  what:"Planned mesh of Sentinel, Strategist, Archivist and Executor agents under Byzantine fault-tolerant consensus.",
  why:"It is the multi-agent core. The small demo is a single-process stand-in for the idea.",
  not:"No consensus network exists. Nothing here has run across machines."},
 {id:"wl-nft", d:"warlab", name:"NFT Vault", type:"module", vis:"design", ev:"specified",
  what:"Planned ERC-721 attestation on Base L2 with zero-knowledge proofs.",
  why:"Intended as a public, tamper-evident record of doctrine and decisions.",
  not:"Specified only. Whether it is needed by customers is untested."},
 {id:"wl-play", d:"warlab", name:"Playbooks", type:"module", vis:"design", ev:"specified",
  what:"Planned lockdown, restore, trust-purge and federation-sync playbooks.",
  why:"Shows which restricted actions would sit behind human approval.",
  not:"The demo gates one trust-purge on synthetic data. Real playbooks are not built."},
 {id:"wl-demo", d:"warlab", name:"Governed agent demo", type:"demo", vis:"public", ev:"tested", env:"a sandbox",
  what:"The demo folder in this repository: four agents (Sentinel, Strategist, Executor, Archivist) on synthetic data, a hash-chained journal, and a human gate on restricted actions.",
  why:"It is the one thing a reviewer can run end to end today.",
  not:"8 unit tests passed in the author's sandbox. A CI workflow (demo-tests) was added on 2026-11-30, but no run result is linked yet. Data is synthetic, detection is fixed rules with unmeasured accuracy, and the signature is an HMAC placeholder, not post-quantum."},
 // Prototypes (reference packages and specifications; see claims.csv C08, C09, C16)
 {id:"pr-trust", d:"proto", name:"Insider Trust Graph (CI-045)", type:"module", vis:"private", ev:"packaged",
  what:"Reference package for scoring insider-risk signals as a trust graph.",
  why:"Insider threat is a common defense-adjacent concern. See claims.csv C08.",
  not:"Uses placeholder signatures. Test results are not published. Not independently verified."},
 {id:"pr-doctrine", d:"proto", name:"Doctrine Vault (CI-051)", type:"module", vis:"private", ev:"packaged",
  what:"Reference package for a tamper-evident record of approved doctrine.",
  why:"Shows how approved rules could be recorded so changes are detectable. See claims.csv C08.",
  not:"Uses placeholder signatures. Not independently verified. No deployment."},
 {id:"pr-hunt", d:"proto", name:"Threat Hunt and OSINT Agents", type:"module", vis:"private", ev:"packaged",
  what:"Reference packages for detection and open-source intelligence triage.",
  why:"They show the detect-and-triage side of the agent mesh. See claims.csv C08.",
  not:"Not independently verified. Detection accuracy is unmeasured."},
 {id:"pr-pqc", d:"proto", name:"PQC Retrofit Toolkit", type:"module", vis:"private", ev:"packaged",
  what:"Early package for post-quantum readiness and migration planning.",
  why:"The nearest paid-pilot candidate in the plan. See claims.csv C16.",
  not:"Unverified. No published tests. Real ML-DSA and ML-KEM integration is not done (milestone M2)."},
 {id:"pr-heal", d:"proto", name:"Self-Heal Fabric (CI-033)", type:"module", vis:"private", ev:"packaged",
  what:"Reference package for detecting and recovering from failures.",
  why:"Recoverability is part of the continuity story. See claims.csv C16.",
  not:"Unverified. No published tests. No production use."},
 {id:"pr-a2a", d:"proto", name:"A2A Gateway (CI-059)", type:"module", vis:"design", ev:"specified",
  what:"Specified gateway for controlled agent-to-agent communication.",
  why:"Shows how agents from different parties could be limited and logged. See claims.csv C09.",
  not:"Written design only. No code is claimed."},
 {id:"pr-kill", d:"proto", name:"ICS Kill-Switch Guard (CI-052)", type:"module", vis:"design", ev:"specified",
  what:"Specified guard that keeps agents away from control systems unless a human approves.",
  why:"Kill-switch design is central to the safety claim. See claims.csv C09.",
  not:"Written design only. Independent review is pending."},
 {id:"pr-memory", d:"proto", name:"CoALA Memory Mesh (CI-058)", type:"module", vis:"design", ev:"specified",
  what:"Specified memory layers (working, semantic, episodic, procedural, skill) for agents.",
  why:"Persistent memory is a common agent requirement. See claims.csv C09.",
  not:"Written design only. No implementation is claimed."},
 // Commercial
 {id:"co-rev", d:"commercial", name:"codex-revenue-os", type:"product", vis:"private", ev:"packaged",
  what:"Human-gated revenue and contract operations platform. The README lists a public catalog slice (order store, catalog API, Pages preview) merged to main.",
  why:"It is the most concrete commercial candidate.",
  not:"Verification items remain open. Customers, revenue and deployment status are unknown."},
 {id:"co-res", d:"commercial", name:"codexresourceos", type:"repo", vis:"private", ev:"unverified",
  what:"Polyglot kernel substrate in Go, Rust, Python and TypeScript.",
  why:"Possible foundation for the commercial products.",
  not:"Contents, tests and use are unknown."},
 {id:"co-mcp", d:"commercial", name:"codeximmortal-mcp", type:"repo", vis:"public", ev:"packaged",
  what:"Public MCP server and agent-discovery surface: catalog tools, attestation verification and x402/AP2 checkout integration.",
  why:"It is how outside agents would find and call the services.",
  not:"No agent purchase is documented. Production readiness and payment execution are not verified."},
 {id:"co-commerce", d:"commercial", name:"codeximmortal-commerceos", type:"repo", vis:"public", ev:"packaged",
  what:"Commercial automation system: owner-only admin API, dashboard, versioned policy simulator and audit records. Live financial execution is disabled.",
  why:"Disabled live execution is a safety choice a reviewer can check.",
  not:"No sale or collected payment is documented. Not independently verified."},
 {id:"co-base44", d:"commercial", name:"codex-immortal-base44", type:"repo", vis:"private", ev:"unverified",
  what:"Base44 app for CodexImmortal.",
  why:"Possible customer-facing front end.",
  not:"Status and usage are unknown."},
 {id:"co-workflow", d:"commercial", name:"Governed Workflow Builds", type:"product", vis:"public", ev:"specified",
  what:"Planned service: client workflows with human approval gates, audit logs and kill switches.",
  why:"Could bring cash earlier than a packaged product. See claims.csv C17.",
  not:"No client workflow has been delivered. Price, margin and timeline are unknown."},
 // Research
 {id:"rs-agent", d:"research", name:"codeximmortalagent", type:"repo", vis:"public", ev:"unverified",
  what:"Public governed AI engineering research: capability registries, FastAPI interfaces, telemetry.",
  why:"Public code that shows how agent capabilities are registered and limited.",
  not:"Tests and maturity have not been verified here."},
 {id:"rs-local", d:"research", name:"codex-local-llm", type:"repo", vis:"public", ev:"packaged",
  what:"Offline-first LLM and coding-agent research preview, created 2026-11-27. The README describes an engineering foundation with unit tests.",
  why:"Supports the goal of agents that run on a customer's own infrastructure.",
  not:"No model has been trained. The unit tests were not re-run for this map."},
 {id:"rs-sam", d:"research", name:"codeximmortal-model-lab", type:"repo", vis:"public", ev:"packaged",
  what:"Research scaffold for from-scratch, offline-first model training (formerly sovereign-agent-model). A training loop keeps a candidate only on strictly lower validation loss.",
  why:"Long-term research direction.",
  not:"Synthetic fixtures only. No model results or capability claims are made. Not independently verified."},
 {id:"rs-v42", d:"research", name:"CodexImmortal-ImmortalOS", type:"repo", vis:"public", ev:"simulation",
  what:"Abstract, synthetic-data simulation framework in TypeScript with policy guardrails, human approval gates and tamper-evident audit seals.",
  why:"Shows exploratory work on governed agent behavior in simulation.",
  not:"Simulation only, on synthetic data. No scientific or biological claims. Not independently verified. Its outputs say nothing about real-world performance."},
 {id:"rs-early", d:"research", name:"codeximmortal", type:"repo", vis:"private", ev:"unverified",
  what:"Early agentic swarm development, private.",
  why:"Project history.",
  not:"Contents and status are unknown."},
 // Infrastructure
 {id:"in-start", d:"infra", name:"codeximmortal-homelab-starter", type:"repo", vis:"public", ev:"unverified",
  what:"Sanitized OPNsense and access-point guides, a hardening checklist and a read-only LAN checker.",
  why:"Public, low-risk example of security-minded documentation and tooling.",
  not:"Not tested here, not a security product, and not a substitute for professional review."},
 {id:"in-lab", d:"infra", name:"codeximmortal-homelab", type:"repo", vis:"private", ev:"unverified",
  what:"Defensive homelab documentation and offline validation, private.",
  why:"Supports the infrastructure side of the work.",
  not:"Contents and status are unknown."},
 // Web
 {id:"wb-main", d:"web", name:"codeximmortal.com", type:"site", vis:"public", ev:"unverified",
  what:"The project's main website and the contact point named in the README.",
  why:"It is where a reviewer is told to request a conversation.",
  not:"The site was not reviewed for this map. Traffic and conversions are unknown."},
 {id:"wb-honey", d:"web", name:"honeyhivenexus.com", type:"site", vis:"public", ev:"unverified",
  what:"A founder-associated website listed in project settings.",
  why:"Possible part of the wider ecosystem.",
  not:"Not reviewed for this map. Its purpose, status and traffic are unknown."},
 {id:"wb-hub", d:"web", name:"Investor hub docs", type:"site", vis:"public", ev:"packaged",
  what:"This repository's documents, FAQ bot and this city map.",
  why:"It is the data room itself. Claims in it are labeled by evidence level.",
  not:"Not an offer of securities and not investment advice. Traction is unknown."},
 // Milestones drawn as construction sites (specified = wireframe)
 {id:"ms-m1", d:"web", name:"M1: Demo in CI", type:"module", vis:"public", ev:"specified",
  what:"Public CI run of the governed-agent demo.",
  why:"Turns the local test result into reproducible evidence.",
  not:"Not done. A demo-tests workflow (Python 3.10 and 3.12) was added on 2026-11-30, but no run result is linked yet. The 8 tests passed locally only."},
 {id:"ms-m2", d:"web", name:"M2: Real ML-DSA", type:"module", vis:"public", ev:"specified",
  what:"Real post-quantum signatures replace the HMAC placeholder.",
  why:"Removes the main technical gap.",
  not:"Not done in the demo. A liboqs-based signer file exists in codeximmortalmaster, but its tests and CI evidence are pending."},
 {id:"ms-m3", d:"web", name:"M3: Independent Review", type:"module", vis:"public", ev:"specified",
  what:"Written findings from an outside security reviewer.",
  why:"Third-party validation.",
  not:"Not done."}
];
const ROLES = [
 {id:"sentinel", name:"Sentinel", color:"#e0556f", hair:"#2b1b17", what:"Planned role: watches for anomalies and raises alerts.",
  real:"In the demo, Sentinel is a fixed-rule detector on synthetic data. Accuracy is unmeasured."},
 {id:"strategist", name:"Strategist", color:"#4aa3df", hair:"#6b4423", what:"Planned role: turns alerts into proposed responses.",
  real:"In the demo, Strategist proposes actions by simple rules. It does not authorize anything."},
 {id:"archivist", name:"Archivist", color:"#7bc47f", hair:"#cfcfcf", what:"Planned role: keeps the tamper-evident record.",
  real:"In the demo, Archivist keeps a hash-chained journal. Editing it is detected. The signature is an HMAC placeholder."},
 {id:"executor", name:"Executor", color:"#e2a33b", hair:"#111111", what:"Planned role: carries out approved actions only.",
  real:"In the demo, restricted actions wait for a human to approve them."},
 {id:"guide", name:"Guide", color:"#a67be0", hair:"#8a3b2e", what:"Explains the city using pre-written text.",
  real:"The Guide is not a language model. It shows the text stored in graph-data.js."}
];
// Layout shim: city.js has a fixed district layout table (LAY). This adds the Prototypes district to it at load.
// If the anchor text is not found exactly once, or city.js cannot be fetched, prototype nodes are moved into the
// War Lab district and the Prototypes district is removed, so the city still renders. Not used under Node.
(function(){
 var ANCHOR="web:{c:[-38,-3],cols:3,sp:10}};",PATCH="web:{c:[-38,-3],cols:3,sp:10},proto:{c:[-50,-36],cols:3,sp:10}};";
 function degrade(){NODES.forEach(function(n){if(n.d==="proto")n.d="warlab";});var i=DISTRICTS.length;while(i--)if(DISTRICTS[i].id==="proto")DISTRICTS.splice(i,1);}
 if(typeof window==="undefined")return;
 if(!window.fetch||typeof Response==="undefined"){degrade();return;}
 var real=window.fetch;
 window.fetch=function(u){
  var a=arguments;
  if(typeof u==="string"&&u.slice(-7)==="city.js"){
   window.fetch=real;
   return real.apply(window,a).then(function(r){
    if(!r.ok){degrade();return r;}
    return r.text().then(function(t){
     if(t.indexOf(ANCHOR)<0||t.indexOf(ANCHOR)!==t.lastIndexOf(ANCHOR)){degrade();return new Response(t,{status:200});}
     return new Response(t.replace(ANCHOR,PATCH),{status:200});
    });
   },function(e){degrade();throw e;});
  }
  return real.apply(window,a);
 };
})();
if (typeof module !== "undefined") module.exports = {EVIDENCE, DISTRICTS, NODES, ROLES};

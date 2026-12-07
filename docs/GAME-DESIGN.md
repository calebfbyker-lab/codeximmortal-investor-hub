# CodexImmortal city: game design (v1 city)

Status: design for human review, partly implemented. This file is the plan; where the code differs, the code and its tests win. It does not change the engine or canon. See "Implementation status" below for what exists.

Basis: written from docs/city-agents.js, docs/city-engine.js, docs/city-engine.md, docs/crx-agents.json, docs/ARCHITECTURE-V2.md and the blueprints for CI-035, CI-036, CI-042, CI-051, CI-052, CI-058, CI-059, CI-061, CI-066, CI-068 and CI-070. Not read: the draw loop in docs/city.js, docs/city-ui.js, docs/city-labels.js, the definitions of authority levels L0 to L5, the end of the CI-070 v2 blueprint (truncated in my read), and most other CI blueprints (known by file name only). Statements about those are marked unknown. The existing docs/DESIGN.md is the engine design and is not changed by this file.

Direction change (2026-12-07): the game is built on the classic (v1) city, not on the separate v2 renderer. The v2 renderer is no longer loaded by the page. Its files stay in the repo until they are deleted in a later change.

## Implementation status (as of 2026-12-07)

Built, behind ?game=on only:

- Game kernel (docs/world/game/kernel.js, tuning.js): seven houses, Codex cash, Weapon Lab items, market, war under a steward delegation, kingship and votes, Space-Kinetic Mesh cards, steward actions and rule checks.
- Text steward panel (panel.js).
- Seven houses drawn in the classic 3D city, with violet labels ending in "simulation" (city3d.js through CityAPI, with v1api.js installing the frame hook).
- Tests: the kernel, panel, 3D drawing and v1 adapter suites passed on the owner's machine on 2026-12-07 (42 tests, run locally, not in CI).

Seen in a browser: the violet chips and the "Game quarter" label rendered in the classic city (owner screenshot, 2026-12-07). Not yet verified: a played season in the browser, the crown and log, and the console check of the frame hook.

Not built: the building catalog in Appendix A as separate buildings (0 of 41; the Space-Kinetic Mesh and Weapon Lab exist only as house features), drawing of items, agents and wars, click-select of houses, walkers connected to the kernel, the engine rule change for Codex cash (the kernel keeps its own state), the generative AI layer, services trading, and any balance tuning beyond first harness runs. All tuning values are starting guesses.

## 1. Goal and rules

Goal: turn the city into a playable game world in which simulated agents, led by houses, compete to build AI systems, trade, vote, fight and rule, while a human steward oversees them.

Rules that do not bend:

- Only humans approve canon changes. Nothing in the game writes canon. Anything canon-bound becomes an exported text proposal that a human reviews and merges outside the game.
- Everything the game adds is simulation: violet and labeled 'simulation'. Nothing else is violet.
- Registry figures are illustrations of documented roles, not running agents. No panel may say or imply that an agent is running, deployed or earning anything real.
- No invented agents, businesses, customers or real revenue.
- Private buildings (vis 'private') are never labeled at rest.
- The game saves nothing in the browser. State is carried in the address (seed, tick, policy), as the engine already does.

Owner decisions recorded 2026-12-06 (they take effect only when a human merges this change):

1. A fictional currency, 'Codex cash', is allowed in the simulation. This changes the engine rule that it never creates money or prices. See section 5.
2. Live server-side generative AI is allowed (option C). This changes the rule 'the public page makes no AI calls'. See section 10.
3. All game numbers are tunable. See section 11.
4. The houses are the seven registry groups, led at the start by the leaders in section 3.
5. The war, arsenal and agent deaths are simulation only and abstract.
6. Two further buildings join the city as abstract, simulation-only buildings: the Space-Kinetic Mesh (from CI-042) and the Weapon Lab (from CI-070). The game keeps each blueprint's safety structure and none of its real-world technical content.

## 2. Core loop

The player is the human steward. The loop:

1. Observe: agents plan, build, trade and compete.
2. Decide: the steward picks an agent to interact with, sets policy, and approves or refuses proposals at the Human Approval Gateway.
3. See consequences: every outcome has a stated cause in the log.
4. Export: a worthwhile result becomes a proposal text. A human decides whether it ever reaches canon.

Principle: generative AI is flavor, not mechanics. Prices, scores, votes, deaths and war results are deterministic from the seed and tick.

## 3. Houses, leaders and council

The houses are the seven groups in docs/crx-agents.json, with 73 registry agents. House names below are working labels; replace them with the registry's group names (unverified).

| House | Agents | Starting leader (game assignment, not a registry fact) |
|---|---|---|
| Demand and deals | 10 | CRX-003 Offer Architect |
| Service delivery | 12 | CRX-012 Local AI Architect |
| Digital products | 12 | CRX-024 Blueprint Foundry |
| Affiliate and sponsors | 12 | CRX-040 Affiliate Link Governor |
| Marketplace and community | 8 | CRX-049 Marketplace Listing Builder |
| Finance and proof | 8 | CRX-061 Experiment Governance Agent |
| Opportunity pipeline | 11 | CRX-078 Product & Service Forge |

- Leaders can change by vote (section 6). Each panel states that the assignment is a game choice.
- CRX-080 Human Approval Gateway is 'human decision only': it never leads, votes or acts. It is the player's gate.
- CRX-081 Isolated Checkout Gateway is not reachable by agents and stays closed.
- Compliance agents (such as CRX-010, CRX-041, CRX-079) are referees. They can block a purchase, a sale or a war move. The exact ids are unverified.
- The MN-NET council (SENTINEL, STRATEGIST, ARCHIVIST, EXECUTOR) is neutral. In the game they call out events and keep the season record. They never take sides.
- Authority ceilings limit what each agent may do (for example, a read-only agent cannot attack or build). The exact rules wait until the L0 to L5 definitions are read.

## 4. Agents and verbs

Population A: the 73 registry figures. They walk a road graph, hand off along the 19 documented chains (10 microproducts, 7 service units, 2 pipelines) and finish concept items in the Workshop Yard. The pipeline always ends at CRX-080 and waits for a human. These are the walkers already in the classic city; the kernel does not use them yet.

Population B: simulation agents. The engine only counts agents per building, so the game derives named individuals from the building id. They are violet.

Verbs: Plan, Review, Build, Open, Live, Maintain, Evolve, Retire (each tied to an engine event), plus Trade, Buy, Vote, Challenge and Fight.

Death: an agent that dies in the simulation restarts under the same registry id with 0 capability and the starting Codex cash. Its panel says this is a simulated restart. A short protection period prevents death spirals.

Not allowed: any verb that touches real systems, real data or real money.

## 5. Economy: Codex cash

- Codex cash is a simulation-only currency. It is shown as 'Codex cash (simulation only, not money or revenue)', with no currency symbols. It has no link to any wallet, chain, payment or real asset.
- Faucets: finished builds and chains, selling systems or items, season rewards.
- Sinks: upkeep for buildings, item decay, market fees, repair after war, and a bleed on hoarded cash above what the economy supports. Without sinks, cash inflates and loses meaning.
- Prices: sellers set an 'ask', buyers see asks across the city and the steward can compare them. A compliance referee can block a sale.
- Arsenal: drones, robots, AI swords and weapons are abstract items made in the Weapon Lab (section 8.2). They carry no real-world detail and matter only in the simulated war.
- Engine changes needed (they need owner review, because the engine's tests protect its limits): allow a clearly labeled codexCash field and an ask field; keep the FORBIDDEN list (payment, wallet, money movement, customer messaging and so on) unchanged; keep the banned-key check for revenue, customer, payment, wallet, salary and profit; add a check that no real currency symbol or link appears. Until this is approved, the kernel keeps its own state and the engine is untouched.

## 6. Scores, votes and kingship

- Capability score: rises with finished builds, lineage depth (within the cap of 5 generations), trade and war results. It is 0 after a restart.
- Kingship score (per house): combines capability, interconnection (how many other houses use its systems), war resilience and Codex cash earned. The weights are tunable.
- Leader vote: each house's agents vote for their house leader. One agent, one vote. Votes are never weighted by cash, so wealth can't buy outcomes.
- King: the house with the highest kingship score holds the crown for a season. To remain king, it must stay ahead for a set number of seasons in a row. Ties go to the incumbent.
- Removal: a rival that overtakes the king for a set stretch can call a no-confidence vote, or challenge the king in a war. A successful vote needs a threshold of all agents, normalized per house so large houses don't dominate.
- Balance: a negative feedback taper slows a leader who is far ahead, while a starter boost helps agents that have fallen behind. Both are tuned so early moves still matter.
- The crown is a simulation title. Banner: 'Simulation outcomes say nothing about real agents.'

## 7. War

War is abstract and simulation only, the same scope as the Defense Simulation Forge in CI-068: fictional data, no real techniques, no live targeting and no real-world targets.

- Stakes: building slots, compute quota and trust. Canon buildings are never destroyed.
- Moves: abstract disruption events against defenses. A poison attempt faces the poison gate, a spoof faces the firewall and a flood faces the gateway. Items certified from the Weapon Lab add to Strike, Shield or Speed.
- Resolution: deterministic from the seed. Offense is compared with defense, and every result has a stated cause in the log.
- Early warning: a house with a Space-Kinetic Mesh sees incoming war moves a few ticks early.
- Permission (proposed, not decided): a house may only declare war under a steward delegation. A delegation names the number of wars, the rule profile (restrictive, measured or permissive), a season expiry and the houses it covers. It lapses by itself, and the steward can revoke it at any time. This is modeled on CI-073 (bounds, expiry, revocation). If declined, war permission becomes a plain steward toggle.
- Limits: wars last a few rounds and end in a ceasefire when one house is too far ahead. There is a cap on wars per season.
- Steward control: the steward can freeze trading or war at any time, like the LOCKDOWN playbook (Lockdown lattice building).
- Display: violet beams and shield domes, plus a battle log in the panel.

## 8. Buildings

Each building is a simulated building, named from a canon idea, with its evidence shown as 'simulation'. The full catalog is in Appendix A. The engine caps stay as they are: 24 buildings, 6 simulated agents per district and a 120-entry log. The cap is what makes the houses compete for slots.

Left out: CI-066 profit generator (profit and revenue conflict with the rules), CI-072 military capability registry (it turns lab output into real-world records), CI-074 psychological profiler (unread).

### 8.1 Space-Kinetic Mesh (game rules)

- Inputs: synthetic 'orbital anomaly' and 'ground anomaly' events from the simulation. They are fictional and carry no real orbital, sensor or location data.
- Correlation: a pair of events is a candidate when it falls inside a time window and the overlap between them is high enough (CI-042 section 4).
- Score: C = w_s * sensor score + w_k * stage / 7 + w_g * overlap + w_t * trust - penalty * drift. Starting weights are 0.35, 0.25, 0.25 and 0.15, taken from the blueprint defaults and tunable.
- Stages (from the blueprint's 7-stage model, assessment only): stages 1 and 2 are logged, and stage 3 or higher builds an escalation card.
- Escalation: a card is built when C is at least 0.55, the stage is 3 or higher, or the event is tagged space or kinetic. Domain-tagged events always escalate, as in the blueprint.
- Human gate: every card goes to the steward, who can approve, hold or stand down. Nothing in the game acts on a card without that choice.
- Sensor trust: a feed whose trust score falls below 0.4 is flagged for a trust purge, which the steward authorizes.
- Hard limits: the building has no attack, target or command action. Its only suggestion is 'watch more'. This is a test target (section 14).
- Not carried over: the STRATCOM and commander ladder, classified tiers, KineticEscalationNFT minting and any real feed.

### 8.2 Weapon Lab (game rules)

Staffing rule: only simulation agents (violet, labeled 'simulation') work in the Weapon Lab. Registry figures (CRX-xxx) never design, test or certify items. They document business roles, and putting them in a weapons workshop would misstate what they are.

Wings (each is a part of the building, with its own slots):

- Design Bench: combines two item modules into a new item. Costs Codex cash and takes ticks. The queue is limited by lab slots.
- Test Arena: variants face identical abstract tasks, three scenario types, seeded and deterministic.
- Red Team Range: a simulation agent tries abstract disruption moves against the item's Shield stat. Results are numbers only.
- Review Desk: the steward's certification screen.
- Armory: stores certified items. Each house has an arsenal cap set by the steward.
- Recycler: scraps items for a partial refund. It is a money sink.
- Blueprint Library: the lab's record of past designs and their results, in the style of the Memory Library.

Item classes (fictional, abstract):

| Class | Leaning | Notes |
|---|---|---|
| Drone | Speed | Counters Robots. |
| Robot | Shield | Counters AI Swords. |
| AI Sword | Strike | High Upkeep. Counters Drones. |
| Weapon | Balanced | No counter bonus. |
| Sentry | Shield | Defense only. Never attacks. |

The counter triangle (Drone beats Robot beats AI Sword beats Drone) stops one class from dominating. The bonus multiplier is tunable.

Item card, shown in violet:

- A fictional name drawn from an in-world word list.
- Four stats (Strike, Shield, Speed, Upkeep, each 1 to 10) as bars.
- Lineage (parents, designer, generation up to 5), tournament record and a status chip: Draft, Tested, Certified or Recalled.
- Durability. War rounds wear it down, and repair costs Codex cash.

Process:

1. Design: two modules combine inside the tier's stat budget. A defect chance applies to a first build and shows up at test time.
2. Test: the Test Arena scores a win rate across the three scenarios, minus an upkeep penalty.
3. Reject: any stat budget breach, poison signal, missing test record or gate-touching attempt rejects the item before ranking.
4. Certify: the steward reviews the card and certifies or refuses. Only certified items can enter war or the market.
5. Trade: certified items can be sold to other houses inside a price band (tunable). Compliance referees can block a sale. The band stops price manipulation.
6. Recall: the steward can recall an item at any time. A recalled item can't be used until re-tested.

Lab incidents: a rare simulated 'containment fault' freezes the lab for a few ticks. The steward must clear it, so lab upkeep and attention have a cost.

Steward tools: certify, recall, inspect (an audit that reveals a house's arsenal and checks it against its cap), set arsenal caps and freeze the lab.

Evolution and limits:

- An item may mutate one stat per generation. Lineage depth is capped at 5 and each parent has at most 4 variants (the CI-070 caps).
- Authority fields (certification, caps, gates) never evolve.
- Items hold only the four stats, a class, a fictional name and a status. They carry no ranges, warhead or guidance classes, materials or real equipment names.
- Lab levels unlock higher tiers of items and more slots.
- No NFT minting. Certification adds a line to the in-game ledger.

Not carried over from CI-070: weapon release authority levels, the design-to-fielding loop, the ToolSmith code-writing agent, differentiable physics, cost models and any real kill-chain content.

## 9. The steward

- Pick any agent to open its panel: role, authority ceiling, holdings, asks, votes and recent log.
- Interact: talk to it (section 10), approve or refuse its proposals, and set policy (market fees, war permission, allowed items, arsenal caps).
- Intervene: freeze trade, war or the lab, certify or recall items, or send a proposal back.
- Goals: keep the city stable for a number of seasons, keep any house from monopolizing, and clear the approval queue.

## 10. Generative AI (owner option C)

This changes the rule 'the public page makes no AI calls'. It needs a backend that does not exist yet, so nothing here is built.

- Scope: dialogue, lore, item descriptions, price chatter, season recaps and steward Q&A. Never prices, scores, votes, deaths or war results.
- Architecture: the page calls a server endpoint. API keys stay on the server and never reach the page. The page still saves nothing in the browser.
- Grounding: give the model only the facts it needs (registry role, authority ceiling, current simulation state) and check outputs against a database of verified facts.
- Guardrails, layered: persona and scope limits, input checks, output validation, then a pre-written in-character fallback.
- Hard rejects: invented agents, businesses, customers or real money; any claim that an agent is running, deployed or earning; real-world weapon detail; any output that reads like real weapon design, even in an in-world voice (real weapon types, ranges, materials, guidance or warhead descriptions, or build steps). Weapon Lab descriptions are generated from the four stats and a fictional name only. A real-weapon vocabulary filter runs on both the prompt and the output, and a failure falls back to pre-written text.
- Cost and abuse: rate limits, a daily budget cap, caching and a kill switch. If the server is down or the budget is spent, the game falls back to pre-written text.
- Labels: generated text is marked 'AI-generated simulation' and looks different from pre-written text.
- Testing: human red-team playtests before launch.

## 11. Tuning

All numbers live in one config with allowed ranges. Address parameters can override them, and the steward can adjust a few by slider. The values below are starting guesses, not tested.

| Setting | Starting guess |
|---|---|
| Starting Codex cash | 100 |
| Season length | 100 ticks |
| Seasons a king must stay ahead | 3 |
| No-confidence threshold | 60% of agents, normalized per house |
| War rounds | 3 |
| Wars per season | 2 |
| Market fee | 5% |
| Protection period after restart | 1 season |
| Hoarding bleed above supply | 2% per season |
| Mesh time window | 3 ticks |
| Mesh escalation threshold | 0.55 |
| Mesh escalation stage | 3 |
| Mesh weights (sensor, stage, overlap, trust) | 0.35, 0.25, 0.25, 0.15 |
| Sensor trust purge threshold | 0.4 |
| Item stat budget per tier | 12 at tier 1, rising by 4 per tier |
| Item lineage depth cap | 5 |
| Variants per parent | 4 |
| Delegation default | 2 wars, 1 season, restrictive |
| Defect chance on first build | 10% |
| Scrap refund | 30% of build cost |
| Counter multiplier | 1.25 |
| Durability loss per war round | 1 point of 10 |
| Lab slots at level 1 | 2 |
| Build time | 5 ticks |
| Market price band | plus or minus 30% of reference price |
| Arsenal cap per house | 6 items |
| Containment fault chance per season | 5% |

## 12. Architecture (v1 city)

- Game kernel: a pure-logic module (docs/world/game/kernel.js, tuning.js) with no DOM, WebGL, network or storage, tested in Node and separate from rendering. It is given the registry data and produces houses, items, market, votes and war events. The same seed gives the same game (tested).
- Rendering: the houses are drawn inside the classic city through window.CityAPI (docs/city-api.js). docs/world/game/city3d.js registers a per-frame hook and draws violet blocks and violet DOM label chips. It never changes the game state.
- Frame hook: the classic city.js has no frame hook, so docs/world/game/v1api.js wraps fetch when the address has ?game=on, and inserts one statement after the camera line in the text of city.js before it runs. The file on disk is not changed. If the camera line is not found exactly once, or the patched text does not parse, city.js runs unchanged and a warning is logged (window.__v1api.why). Everything is skipped without ?game=on.
- Registry data: panel.js fetches docs/crx-agents.json (its only request) and hands it to the kernel, so the kernel keeps its no-network rule.
- Page loading: index.html loads v1api.js and city-api.js only for game mode, and panel.js loads city3d.js. Nothing changes for visitors without ?game=on.
- Dependencies and risks: the game depends on classic city.js, city-api.js and the camera line anchor. A change to city.js can silently disable the 3D drawing (the text panel still works). The kernel does not use the registry walkers, the engine buildings or window.__crx yet.
- Not used: the v2 renderer (docs/world/boot.js, camera.js, renderer.js, shaders.js and others). It is no longer loaded and is scheduled for deletion. docs/world/primitives.js is still used by city3d.js and its test.
- Still missing on the base: click-select of houses and camera presets.

## 13. Build plan (v1 city)

Steps 1 to 3 are the original plan, updated. Status words: done, partly, not started.

1. Base: use the classic v1 city and remove v2 from the page. Done (merged 2026-12-07). The look-parity fix in the old plan is no longer needed.
2. Kernel and harness, no drawing. Done for the kernel and its tests; the balance harness has had only first runs and the values are untuned.
3. Vertical slice: houses, leaders, buildings, one season and one small war, played end to end, exit test: you watch a house win the crown and read why. Partly: the pieces exist; the played season in a real browser has not been verified.
4. Integrate with the v1 city, one step per pull request with a screenshot from you: declutter labels and add a fly-to button; anchor each house to a v1 district; click-select; connect the registry walkers (cosmetic tint first, then seeded score input); show Appendix A buildings by tier on the existing canon buildings, keeping their evidence labels; hash-chained season journal and approval flow like the governed-agent demo; a separate read-only real-status panel from claims.csv. Not started.
5. Widen: more verbs, buildings and tiers, each its own pull request. Not started.
6. Generative layer: backend, guardrails and red-team tests, behind a fallback to pre-written text. Not started, and it needs owner approval before any work.

The engine rule change for Codex cash (section 5) is a separate reviewed pull request and is not part of any step above.

## 14. Testing

- Tests run locally with Node (not in CI): node --test "tools/world_game/*.test.js" for the game, and node --test "tools/city_engine/*.test.js" for the engine. On Windows with Node 21 or newer, use the quoted glob; the bare directory form fails.
- Node harness: thousands of seasons across many seeds. Check that no house wins too often, the king rotates sensibly and cash supply stays bounded.
- Rule tests: no agent state holds a banned key, no real currency symbol, no unlabeled simulation object, no figure targets CRX-081, every pipeline ends at CRX-080.
- Space-Kinetic Mesh: it exposes no attack, target or command action, and every escalation card reaches the steward before anything changes.
- Weapon Lab: item objects hold no fields beyond the four stats, class, name, lineage and status. Registry figures never appear as lab staff. No item can be used in war without a certification line in the ledger. A sale outside the price band fails.
- A banned-vocabulary test runs on all item and building text, and on generated text.
- A delegation lapses on its expiry tick and stops working the moment it is revoked.
- Guardrail tests: red-team prompts for invented agents, revenue claims and weapon detail.
- Browser checks: screenshots on desktop and mobile. Nothing counts as verified until you have seen it.

## 15. Not verified

A played season in a real browser, the console check of the frame hook, the real city.js after city-upgrade.js patches it, and the labels at mobile sizes have not been verified. The L0 to L5 definitions are unread. The end of the CI-070 v2 blueprint was truncated in my read. House names, leader titles and compliance-referee ids need checking against crx-agents.json. Pacing, tuning values and mobile performance are untested. The mesh values 0.55 and stage 3 come from a blueprint written for a different purpose and may need heavy retuning. CI modules known by name only may not match their names. The registry ledger ends at CI-053, so any catalog row sourced from a higher CI number is provisional.

## 16. Open decisions and later list

Open: the exact tuning values, the number of seasons a king must stay ahead, which unread CI modules become buildings, whether the steward delegation (war permission with an expiry) is in or out, the stat budget curve, and whether items can be traded between houses or only used by the house that built them.

Later: houses beyond the seven groups, a walk camera, an opt-in local model (option B), sound, and persistent seasons across visits (blocked by 'saves nothing').

## Appendix A. Building catalog

Every building is simulated: violet, labeled 'simulation'. District is a proposal. Tier is the proposed unlock order (1 earliest). Slot cost is set in tuning (starting guess: 1 slot at tiers 1 and 2, 2 at tiers 3 and 4, 3 at tiers 5 and 6). Source status: Read (blueprint read), Named (named in a blueprint I read), Generic (no source), Concept (not canon).

| Building | Tier | District | Source | Status | Game role |
|---|---|---|---|---|---|
| Research hall | 1 | Research | CI modules in general | Generic | Houses start here and earn their first Codex cash. |
| Training hall | 1 | Research | CI modules in general | Generic | Agents raise capability slowly through practice. |
| Workshop Yard | 1 | Commercial | v1 agent layer | Read | Registry chains finish concept items here. |
| Marketplace | 1 | Commercial | CI-043 Sovereign Bazaar | Named | Sets asks, shows prices, takes the market fee. |
| Power plant | 1 | Infrastructure | none | Generic | Supplies power. Compute upkeep depends on it. |
| Registry office | 2 | Infrastructure | AX-03 REGISTRY-SYNC | Named | Records new buildings and agents. |
| Sovereign database | 2 | Infrastructure | CI-021 SOVEREIGN-DB | Named | Stores facts. Memory buildings depend on it. |
| Cooling works | 2 | Infrastructure | none | Generic | Lowers upkeep of big compute buildings. |
| Control room | 2 | Infrastructure | CI-022 dashboard | Named | Shows the steward the city's health panels. |
| Meter house | 2 | Infrastructure | AX-05 COST-METER | Named | Tracks compute budgets and money sinks. |
| Archive vault | 2 | Infrastructure | Shard Vault (CI-002, CI-013) | Named | Cold storage for season records and retired agents. |
| Data center | 3 | Infrastructure | CI-021 and CI-029 | Named | Raises the house's compute quota. |
| GPU dispatch hall | 3 | Infrastructure | CI-029 GPU-DISPATCH | Named | Allocates compute quota. A war target. |
| Cryptography works | 3 | War Lab | PQC Spine (CI-001, CI-006) | Named | Raises defense against spoofing and flooding. |
| Mesh relay tower | 3 | Web | CI-035 FEDERATED-MESH-V2 | Named | Extends the range of trade and signals. |
| Memory Library | 3 | Research | CI-058 COALA-MEMORY-MESH | Read | Agents recall past work, which lifts capability. |
| Swarm Forge | 3 | Research | CI-035-SPAWN | Read | Spawns descendant agents, depth cap 5, at most 4 children. |
| Environment Forge | 3 | Research | CI-068 | Read | Agents propose test environments. |
| Gateway Hall | 3 | Web | CI-059 A2A-GATEWAY | Read | Lets houses use each other's systems. |
| Firewall wall | 3 | War Lab | CI-059 genetic ML firewall | Read | Defense against floods and spoofing. |
| Poison gate | 3 | War Lab | CI-028 MODEL-POISON-DEF | Named | Defense against poison attempts. Gates promotions. |
| Checkpoint vault | 4 | Research | CI-038 MODEL-CHECKPOINT | Named | Saves progress so a restart costs less. |
| Training fabric | 4 | Research | CI-067 | Name only | Trains agents faster, costs upkeep. |
| Fine-tune foundry | 4 | Research | CI-035 evolution engine | Named | Improves a lineage's fitness. |
| Certification academy | 4 | Research | CI-039 CERT-CHAIN | Named | Skills are earned, never self-declared. |
| Disinformation screen | 4 | War Lab | CI-034 DISINFO-DETECT | Named | Screens generated text and narrative attacks. |
| Chaos yard | 4 | War Lab | AX-04 CHAOS-FORGE | Named | Stress-tests defenses and lifts resilience. |
| OSINT bureau | 4 | War Lab | CI-019, CI-040 | Named | Reveals rivals' asks and defenses. |
| Threat-hunt tower | 4 | War Lab | CI-041 THREAT-HUNT | Named | Spots incoming war moves early. |
| Observatory | 4 | Infrastructure | AX-02 OBS-MESH | Named | Feeds the season recap and the steward's panels. |
| Federation Exchange | 5 | Web | CI-036 CROSS-MESH-FED | Read | Houses agree on a shared state each epoch. |
| Tournament Arena | 5 | War Lab | CI-061 | Read | Variants compete on equal tasks. |
| Guard Post | 5 | War Lab | CI-052 | Read | Review post for any physical-world proposal. Always asks a human. |
| Proof hall | 5 | Research | AX-01 LEAN-VERIFY | Named | Verifies that gates can't be bypassed. |
| Lockdown lattice | 5 | War Lab | CI-011 playbook | Named | The steward's freeze point for trade and war. |
| Space-Kinetic Mesh | 5 | War Lab | CI-042 | Read | Orbital watch station. Fuses fictional signals, warns, never acts (section 8.1). |
| Doctrine Hall | 6 | Research | CI-051 DOCTRINE-VAULT | Read | Governance decisions need human ratification here. |
| Weapon Lab | 6 | War Lab | CI-070 | Read (v2 partly) | Houses make abstract items. Steward certifies (section 8.2). |
| Human Approval Gateway | 6 | Commercial | CRX-080 | Read | The player's gate. No agent may approve here. |
| Isolated checkout gate | 6 | Commercial | CRX-081 | Read | A closed barrier that agents can't reach. |
| Quantum lab (concept) | 6 | Research | none | Concept | Late-game research building, labeled 'concept, not canon'. |

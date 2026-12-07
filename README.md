# CodexImmortal

### Accountable AI systems: consulting, workflows, local models, products and agent-facing services

![stage](https://img.shields.io/badge/stage-early%20prototype-orange) ![demo](https://img.shields.io/badge/demo-8%20tests%20(local)-green) ![traction](https://img.shields.io/badge/traction-not%20yet%20documented-lightgrey) ![planned%20raise](https://img.shields.io/badge/planned%20raise-%24500K%20to%20%241.5M-yellow)

> **Founder:** Caleb Fedor Byker | **Web:** [codeximmortal.com](https://codeximmortal.com) | **Updated:** 2026-11-30

> **Important notice.** This repository is informational. It is not an offer to sell or a solicitation to buy securities, and it is not investment advice. Statements about the future are intentions, not forecasts or guarantees. Early-stage investments are high risk and can lose their full value. Revenue, customers and traction are listed as **unknown** until evidence is supplied. Any offering would be made only through proper legal documents and to eligible investors.

---

## In brief
**Thesis.** Organizations want AI they can control and audit. CodexImmortal builds and sells accountable AI in four ways, all sharing one standard: a named human stays responsible, and every action leaves a tamper-evident record.

| What we sell | Who buys | How we get paid | Status |
|---|---|---|---|
| **AI consulting and workflow development** | Small and mid-sized teams, regulated or risk-sensitive | Paid diagnostic, fixed-scope pilot, then managed operation | Offers listed|
| **Local and private AI** | Teams that cannot send data to hosted AI | Implementation services, offline tooling, later model development | Tooling built; no model trained or benchmarked |
| **Agentic AI products** | Operators and small businesses | Fixed-scope modules and subscriptions | Partially built |
| **Agent-to-agent services** | Other AI agents and their operators, through discovery and checkout protocols such as MCP | Per-purchase or metered sales to agents | Public repo built; no agent sale documented |

Defense-adjacent research prototypes support the credibility of the platform. They are summarized in the data room and are not a revenue line today.

**Why agent-to-agent.** If software agents become buyers, a seller with discovery, attestation and approval controls already built could sell to them at low delivery cost. This is a strategic bet, not a demonstrated market. Our first test is one documented agent purchase with an invoice. `[FOUNDER TO CONFIRM: MCP status]`

**Evidence today.** A runnable governed-agent demo (8 tests, run locally), nine public repositories (plus nine private, summarized in the ecosystem map), and offers listed at codeximmortal.com. 

**The ask.** $500,000 to $1,500,000 over 12 to 36 months, instrument to be set with counsel. First goals: public CI run (M1), real ML-DSA signatures (M2), independent review (M3), first signed pilot (M4).

**What would change our mind.** If hours per delivered workflow do not fall across builds, or no agent purchase occurs by `[date]`, we reset and report it.

---

## What CodexImmortal does
CodexImmortal builds AI systems that organizations can audit and trust, and sells them in four ways. It also builds defense-adjacent research prototypes, which are not a revenue line today. The common thread is that every system keeps a human accountable and leaves a tamper-evident record.

| Line | What we do | Evidence level today |
|---|---|---|
| Consulting and workflow development (lead) | AI readiness consulting, and design and build of governed agent workflows for client teams | offers listed |
| Local model development | Small, offline-first models and evaluation tools for teams that cannot use hosted AI | built (tooling); no trained or benchmarked model |
| Customer products | Fixed-scope modules and operations software | partially built; no sales documented |
| Agent-facing products | Services offered to other agents through discovery and checkout protocols (MCP) | built (public repo)|
| Defense prototypes | Research prototypes for defense-adjacent security problems | built (code exists, untested) for many War Lab modules; see the [module registry](docs/modules.md) |

We are one founder, so we lead with consulting and workflow development and treat the other lines as sequenced options, each with its own evidence gate. `[FOUNDER TO CONFIRM: lead line]`

## At a glance
| | |
|---|---|
| **Stage** | prototype; built components are moving into hardening |
| **Team** | Single founder |
| **Traction** | Not yet documented |
| **Offers listed for sale** | Yes, at [codeximmortal.com](https://codeximmortal.com). 
| **Planned raise** | $500,000 (low) to $1,500,000 (high); $750,000 base case. Instrument and legal route to be set with counsel. See [Funding](#funding-and-unit-economics) |
| **Non-dilutive options** | Federal and state grant programs being evaluated; eligibility unconfirmed. See [grants strategy](docs/grants-and-funding.md) |

## Try the city
The repository's GitHub Pages site is an interactive 3D map of the ecosystem: [calebfbyker-lab.github.io/codeximmortal-investor-hub](https://calebfbyker-lab.github.io/codeximmortal-investor-hub/). Every building carries an evidence label, and the walking figures replay registry entries; they are not observed agent activity.

Adding `?game=on` to the address opens a **simulation** preview of a game with seven houses, drawn in violet in the city. Codex cash in the game is a simulation score, not money, and nothing in it is a claim about real revenue or running agents. The preview is unfinished. The design is in [GAME-DESIGN.md](docs/GAME-DESIGN.md) and the code notes are in [docs/world/game/README.md](docs/world/game/README.md). Its tests run locally with `node --test "tools/world_game/*.test.js"` (Node 21 or later needs the quoted glob); they are not yet part of CI.

## The proof: run it in 30 seconds
A governed-agent demo you can run yourself (Python 3.10+, no dependencies, synthetic data only):

```bash
cd demo
PYTHONPATH=. python -m codeximmortal_demo.demo        # restricted action stays PENDING_HUMAN
PYTHONPATH=. python -m codeximmortal_demo.demo A1     # a human approves action A1
PYTHONPATH=. python -m unittest discover -s tests -v  # 8 tests
```
Four agents (Sentinel, Strategist, Executor, Archivist) detect planted anomalies, propose actions, hold restricted actions for human approval, and record a hash-chained journal that exposes tampering. See the [sample output](demo/sample_report.md).

**Limits, stated up front:** fixed rules, no trained model, no measured detection accuracy, placeholder HMAC signature in this demo (ML-DSA integration is milestone M2), simulated execution, tests run locally (CI publication is M1), no independent review (M3).

Every claim is labeled by evidence level and listed in [claims.csv](claims.csv). Agent-readable index: [llms.txt](llms.txt).

| Evidence level | Meaning |
|---|---|
| specified | Written design only |
| built | Code exists |
| tested | Tests pass, as described |
| deployed | Running in a real environment |
| revenue-generating | Collected payment, margin reported |

## Evidence by business line

### 1. Consulting and workflow development (lead)
- **What it is:** AI readiness consulting (diagnostics and audits) and governed agent workflows for regulated and small-to-mid teams, where every irreversible step needs a named human approval and leaves a tamper-evident record.
- **What exists:** the governed-agent demo above, the offers listed below, and the commercial tooling in [codeximmortal-commerceos](https://github.com/calebfbyker-lab/codeximmortal-commerceos).
- **What does not exist yet:** no client workflow has been delivered. Price, margin and timeline for custom builds are `[unknown]`.
- **Next proof gate:** a signed pilot, a working workflow in a client's environment and a documented outcome.

### 2. Local model development
- **What it is:** small, offline-first models, evaluation harnesses and governed agents that run on hardware the customer controls, with no hosted model API.
- **What exists:** [codex-local-llm](https://github.com/calebfbyker-lab/codex-local-llm) (tokenizer, evaluation harness, permission broker, governed agents; v0.0.1 research preview) and [codeximmortal-model-lab](https://github.com/calebfbyker-lab/codeximmortal-model-lab) (automated training loop that keeps a candidate only on strictly lower validation loss; AST-gated repair tool).
- **What does not exist yet:** no model has been trained and benchmarked, no weights are released and no capability claim is made.
- **How the two repos relate:** Model Lab is where the training loop is researched; Codex Local is the packaged offline tooling. `[FOUNDER TO CONFIRM how the two relate]`
- **Next proof gate:** a pilot model with measured results on a stated baseline.

### 3. Customer products
- **What it is:** fixed-scope modules and operations software for small businesses and operators.
- **What exists:** CodexRevenueOS (a private repository, summarized in the [ecosystem map](docs/ecosystem-repos.md)) and [codeximmortal-commerceos](https://github.com/calebfbyker-lab/codeximmortal-commerceos), a commercial automation foundation with an owner-only admin API, a versioned policy simulator and live financial execution disabled.
- **What does not exist yet:** no sale or collected payment is documented.
- **Next proof gate:** first collected payment with contribution margin reported.

### 4. Agent-facing products
- **What it is:** products and services offered to other agents and their operators through discovery and checkout protocols, so agents can find and buy them on task markets.
- **What exists:** [codeximmortal-mcp](https://github.com/calebfbyker-lab/codeximmortal-mcp), an MCP server and agent-discovery surface with catalog tools, attestation verification and checkout integration, and a priced agent data service listed on the site (Codex Web-to-JSON).
- **What does not exist yet:** no agent purchase is documented, and production readiness has not been verified. `[FOUNDER TO CONFIRM: status]`
- **Next proof gate:** a completed, documented agent purchase with an invoice.

### 5. Defense prototypes
- **What it is:** research prototypes for defense-adjacent problems. "Defense-relevant" does not mean certified, accredited or endorsed, and no government contract or authorization is claimed.
- **What exists:** a built ML-DSA signer using liboqs in [codeximmortalmaster](https://github.com/calebfbyker-lab/codeximmortalmaster) (tests and CI evidence pending), plus reference packages for an insider trust graph, doctrine vault, threat hunt and OSINT triage, a PQC retrofit toolkit and a self-heal fabric. Most are labeled built, unverified, and some use placeholder signatures. A separate public research prototype, [CodexImmortal-ImmortalOS](https://github.com/calebfbyker-lab/CodexImmortal-ImmortalOS), is an abstract, synthetic-data simulation framework with policy guardrails, human approval gates and tamper-evident audit seals.
- **What is only specified:** the ICS kill-switch guard (placeholder spec) and the War Lab modules for which no code has been found. See the [module registry](docs/modules.md) for the full list. The agent-to-agent gateway has a code file and is labeled built.
- **Handling:** prototypes use synthetic data only and stay human-approved and simulated until reviewed. Export-control, classification and contracting rules are checked with counsel before any defense engagement. `[TO BE CONFIRMED WITH COUNSEL]`
- **Next proof gate:** an independent review with written findings. See [Agentic War Lab: defense](docs/war-lab-defense.md).

## What is for sale today
These offers are listed at [codeximmortal.com](https://codeximmortal.com). Figures come from the site's published text, checked on 2026-11-29; confirm current prices on the site. They are list prices. **No sale, customer or collected revenue is documented in this repository.** Descriptions are the seller's own catalog descriptions, not independent verification of delivery.

| Offer | List price | What is included (per published text) |
|---|---|---|
| Agent Readiness Diagnostic | $495 one time | 90-minute working session, workflow inventory, prioritized 30-day plan |
| Private AI Ops Pilot | $2,500 one time | One governed workflow, three agent roles, runbook and handover |
| RevenueOS Program | $750 per month or $7,500 per year | Two live workflows, monthly optimization cycle, quarterly review |
| Managed Agent Operations | $500 per month | Monitoring and tuning, incident response, monthly operations report |
| RevenueOS ladder | Readiness audit from $2,950; managed operations from $1,500 per month | Published on the RevenueOS pricing section |
| Delivered modules | 11 modules, $49 to $449 one time | Fixed-scope build blocks, such as an MCP integration kit, an agent evaluation lab and a security hardening package |
| Codex Web-to-JSON | $10 once for 50 extractions, prepaid | Structured software-pricing data for procurement, comparison and monitoring workflows |

## Public repositories
These repositories are public and can be inspected directly. Evidence levels are self-assessed.

| Repository | What it shows | Evidence level | Limitation |
|---|---|---|---|
| [codeximmortal-investor-hub](https://github.com/calebfbyker-lab/codeximmortal-investor-hub) | This data room and governed-agent demo | tested (8 tests, local) | CI run not yet published |
| [codeximmortalmaster](https://github.com/calebfbyker-lab/codeximmortalmaster) | PQC signing, agent mesh, sharded storage | built | Tests and CI evidence pending |
| [codex-local-llm](https://github.com/calebfbyker-lab/codex-local-llm) | Offline-first model tooling and governed agents | built (tooling) | No model trained; LICENSE file still to be added |
| [codeximmortal-model-lab](https://github.com/calebfbyker-lab/codeximmortal-model-lab) | Training-loop research (formerly SAM) | built (research scaffold) | Synthetic fixtures only; no capability claim; license to be decided |
| [codeximmortal-commerceos](https://github.com/calebfbyker-lab/codeximmortal-commerceos) | Commercial automation with policy simulator | built (development stage) | Live financial execution disabled; no sales documented; LICENSE file still to be added |
| [codeximmortal-mcp](https://github.com/calebfbyker-lab/codeximmortal-mcp) | Agent discovery and checkout surface | built | Production readiness not verified; LICENSE file still to be added |
| [codeximmortalagent](https://github.com/calebfbyker-lab/codeximmortalagent) | Capability registries and FastAPI interfaces | built | Not independently verified |
| [codeximmortal-homelab-starter](https://github.com/calebfbyker-lab/codeximmortal-homelab-starter) | Read-only network guides, checker and agents | tested (unit tests, local) | Not run on a production network |
| [CodexImmortal-ImmortalOS](https://github.com/calebfbyker-lab/CodexImmortal-ImmortalOS) | Abstract, synthetic-data simulation framework with policy guardrails and human approval gates | built (research prototype) | Synthetic data only; no scientific or biological claims; not independently verified; LICENSE file still to be added |

Nine other repositories are private (War Lab platform, revenue operations including CodexRevenueOS, commerce experiments, kernel substrate and unrelated projects) and are described at summary level in the [ecosystem map](docs/ecosystem-repos.md). Access can be provided to qualified investors under NDA as part of the data room.

## Milestones and Phase 1 status
| Milestone | Evidence | Status (2026-11-30) |
|---|---|---|
| M1 Verified demo in CI | Public green run | Not yet evidenced; no public run linked |
| M2 Real ML-DSA signatures | Tests | Built in [codeximmortalmaster](https://github.com/calebfbyker-lab/codeximmortalmaster) (liboqs signer); tests and CI evidence pending; the demo here still uses a placeholder |
| M3 Independent review | Written findings | Not started |
| M4 First pilot | Signed agreement | Not yet evidenced |
| M5 First revenue | Collected payment | Not yet evidenced |
| M6 Repeatable product | Packaged offering with retention data | Not yet evidenced |

**Founder target for Phase 1:** about 3 months for M1 and M2, with M3 depending on reviewer availability. This is a target, not a commitment, and it is not evidence. Phase 1 is complete only when the proof-gate artifacts are public. Milestones are goals; slips are reported.

## Why this could be worth funding, and how to test it
This section gives investors a way to judge the case. It is not a forecast, and no return is promised.

**The thesis, stated as a hypothesis.** Governed automation lowers the delivery cost per customer over time. If true, each delivered workflow should need fewer founder hours than the one before, and contribution margin per customer should improve as volume grows.

**How we will test it**
- **Measure:** net founder hours per delivered workflow, meaning manual work removed minus supervision, maintenance and rework.
- **Baseline:** hours for the first delivered workflow.
- **Success metrics:** collected revenue, contribution margin per customer, and hours per customer falling across successive builds.
- **Stop condition:** if hours per customer do not fall after a stated number of builds, the plan is reset and reported.
- **Review:** quarterly, in the traction tracker below.

**Evidence gates over 36 months** (targets, not commitments; the first is a founder target)
| By | Evidence a reader could check |
|---|---|
| Month 3 | M1 public CI run; M2 ML-DSA tests |
| Month 6 | M3 independent review report |
| Month 12 | First signed pilot and first collected payment (M4, M5) |
| Month 24 | Repeat customers; contribution margin and hours per customer reported |
| Month 36 | A packaged product with retention data (M6) |

If a gate is missed, we report it and change the plan or stop spending. Later funding would depend on earlier gates.

## How value is built over time (intent, not a forecast)
Investor return depends on the company's value growing and on a future exit or other liquidity event. We do not project it.

| Phase | What funding buys | Revenue line it could open | Proof gate (evidence required) |
|---|---|---|---|
| 1. Prove (0-6 mo) | Verified demo in CI, real ML-DSA signatures, independent review (M1-M3) | None expected yet | Public CI run; reviewer's written findings |
| 2. First pilots (6-18 mo) | Pilot delivery, security hardening, compliance mapping | Paid pilots and workflow builds; PQC-readiness assessments | Signed pilot, documented outcome, first collected payment (M4-M5) |
| 3. Productize (18 mo-3 yr) | Packaged product, documentation, support process | Subscriptions or licenses; integration partners | Repeat customers, retention, contribution margin (M6) |
| 4. Local AI (parallel, when funded) | Codex Local deployment, then model development on customer-approved data | Local AI implementation services; offline-model deployments | A paying deployment; evaluation results against a stated baseline |
| 5. Agent markets and platform (3+ yr) | Agent-facing products, partner ecosystem | Agent-market sales; platform and partner revenue | Documented agent purchases; multiple independent customers |

**Revenue lines in plain terms:** services (pilots, workflow builds, local AI implementation) bring cash earlier but scale with people. Products (modules, subscriptions) scale better and take longer to prove. Model development comes only after Codex Local is deployed, and only with data the customer has authorized.

**Value drivers investors can track:** collected revenue and contribution margin, not bookings; repeat customers and retention; share of revenue from products versus custom services; and the evidence level of each module (see [claims.csv](claims.csv)).

### How a return could arise
Investor return before dilution and preferences = exit equity value / post-money valuation at entry. The table below is arithmetic to show scale, **not a projection**. It uses a hypothetical post-money valuation of $10 million. The real valuation is `[TBD]`, and it will be set with counsel. Revenue multiples vary widely, and the two shown are hypothetical.

| Target multiple | Exit value needed | Annual revenue needed at a hypothetical 5x revenue multiple | At a hypothetical 8x |
|---|---|---|---|
| 3x | $30 million | $6.0 million | $3.75 million |
| 10x | $100 million | $20.0 million | $12.5 million |

Documented revenue today is `[unknown]`. No liquidity event is assured within any time frame, and early-stage investments can lose their full value. Possible paths are acquisition, a later round with secondary sales, or revenue-based distributions if the instrument allows. None is promised. Other inputs not yet known: instrument `[TBD with counsel]`, future dilution `[TBD]`, exit path `[TBD]`.

### What would have to be true (arithmetic, not a forecast)
An illustrative company value of $50 million to $100 million would require roughly $6.25 million to $20 million in annual revenue at hypothetical 5x to 8x revenue multiples. That is roughly 125 to 2,200 customers, depending on average contract value (about $50,000 at the low end, about $9,000 at the high end). Documented revenue today is `[unknown]`. No valuation, return or timeline is promised or implied. The milestone gates above are how we test whether this range is reachable.

| Average contract value | $6.25M revenue | $10M | $12.5M | $20M |
|---|---|---|---|---|
| $9,000 per year | 694 | 1,111 | 1,389 | 2,222 |
| $25,000 | 250 | 400 | 500 | 800 |
| $50,000 | 125 | 200 | 250 | 400 |

## Funding and unit economics
**Planned raise:** $500,000 (low) to $1,500,000 (high), base case $750,000 | **Instrument and legal route:** `[TO BE DETERMINED WITH COUNSEL]` | Whether the raise is tranched is also `[TO BE DETERMINED WITH COUNSEL]`.

Founder salary is set at $150,000 per year and held at 30% of the raise in every scenario. In every scenario planned spend works out to about $41,700 per month, so a larger raise buys a longer runway, not faster spending. Budgets are planning assumptions, not quotes. See the [hiring plan](docs/hiring-plan.md) and the [grants strategy](docs/grants-and-funding.md).

| Category | Share | Low | Base | Mid | High |
|---|---|---|---|---|---|
| Raise | | $500,000 | $750,000 | $1,000,000 | $1,500,000 |
| Runway | | 12 months | 18 months | 24 months | 36 months |
| Founder salary ($150K per year) | 30% | $150,000 | $225,000 | $300,000 | $450,000 |
| Contract engineering | 28% | $140,000 | $210,000 | $280,000 | $420,000 |
| Security and verification | 10% | $50,000 | $75,000 | $100,000 | $150,000 |
| Legal and compliance | 8% | $40,000 | $60,000 | $80,000 | $120,000 |
| Compute and infrastructure | 6% | $30,000 | $45,000 | $60,000 | $90,000 |
| Go-to-market | 6% | $30,000 | $45,000 | $60,000 | $90,000 |
| Reserve | 12% | $60,000 | $90,000 | $120,000 | $180,000 |

Milestone coverage by scenario is a goal, not a commitment.

| Milestone | Low | Base | Mid | High |
|---|---|---|---|---|
| M1 to M3 (CI demo, ML-DSA, independent review) | Yes | Yes | Yes | Yes |
| M4 First pilot | Stretch | Yes | Yes | Yes |
| M5 First revenue | No | Stretch | Yes | Yes |
| M6 Repeatable product | No | No | Stretch | Target |

### Unit economics (list prices only)
| Line | Pilot / service | Subscription | Local AI deployment |
|---|---|---|---|
| List price | $2,500 one time (Private AI Ops Pilot) | $750 per month (RevenueOS Program) | `[unknown]` |
| Delivery cost | `[unknown]` | `[unknown]` | `[unknown]` |
| Contribution margin | `[unknown]` | `[unknown]` | `[unknown]` |
| Sales cycle | `[unknown]` | `[unknown]` | `[unknown]` |
| Founder hours per customer | `[unknown]` | `[unknown]` | `[unknown]` |

List prices are not collected revenue. Other entries stay unknown until a pilot produces data.

### What must be true to cover planned spending
The table shows how many sales per month at list price would equal about $41,700 in gross revenue. It is arithmetic, not a forecast, and it ignores delivery costs, so real margin would require more.

| Offer (list price) | Sales or subscribers per month to equal about $41,700 gross |
|---|---|
| Agent Readiness Diagnostic ($495) | about 84 |
| Private AI Ops Pilot ($2,500) | about 17 |
| RevenueOS Program ($750 per month) | about 56 active subscribers |
| Managed Agent Operations ($500 per month) | about 83 active subscribers |

Current documented volume for every row is `[unknown]`.

### Traction tracker (updated quarterly)
| Quarter | Collected revenue | Paying customers | Founder hours per customer | Contribution margin | Cash and runway | Milestones met |
|---|---|---|---|---|---|---|
| 2026 Q4 | `[unknown]` | `[unknown]` | `[unknown]` | `[unknown]` | `[unknown]` | none evidenced |
| 2027 Q1 | `[to be reported]` | `[to be reported]` | `[to be reported]` | `[to be reported]` | `[to be reported]` | `[to be reported]` |

### What moves investor outcomes
| Driver | Downside case | Base case | Upside case |
|---|---|---|---|
| Pilots converted to paid | 0 | `[TBD]` | `[TBD]` |
| Product share of revenue | low | `[TBD]` | high |
| Hours per customer over successive builds | flat or rising | `[TBD]` | falling |
| Later-round dilution | high | `[TBD]` | low |
| Exit path | none | `[TBD]` | `[TBD]` |

The downside case includes total loss of invested capital.

## Risks and unknowns
- A single-founder team limits how much can be built; scope is deliberately narrow.
- Many War Lab modules exist as code but are untested and not independently reviewed; several reference packages use placeholder signatures; some modules remain specifications.
- No model has been trained and benchmarked; no capability claims are made.
- The thesis that governed automation lowers delivery cost per customer is untested; no delivered workflow exists yet.
- Government pilots and sales cycles can exceed the planned runways.
- A larger raise increases dilution and investor expectations for traction.
- Non-dilutive funding (for example SBIR awards) may offset part of the budget, but eligibility has not been confirmed.
- Legal and corporate status is not documented in this repository: legal entity and registration, cap table, IP assignment documentation, insurance coverage, a financial model with confirmed costs, securities counsel review and a target investor profile. Status of each is `[FOUNDER TO CONFIRM]`, and a diligence dossier will be supplied under NDA only for items that exist.
- Competition: `[TBD: named alternatives from research; no claims of superiority without evidence]`

See [Risks and unknowns](docs/risks-and-unknowns.md) for the full list.

## Reporting to investors
- Quarterly update: milestones met or missed, collected revenue, contribution margin, hours per customer, cash and runway, and the updated claims register.
- Failures and slipped dates are reported plainly.
- Legal terms (information rights, instrument, governance) are set with counsel, not in this README.

## Data room
| Topic | Page |
|---|---|
| Why it matters | [Value proposition](docs/value.md) |
| Enterprise and defense story | [Pitch outline](docs/enterprise-defense-pitch.md) |
| Defense research | [Agentic War Lab: defense](docs/war-lab-defense.md) |
| Commercial application | [Agentic War Lab: enterprise](docs/war-lab-enterprise.md) |
| Local AI | [Codex Local](docs/local-model.md) |
| Simulation prototype | [ImmortalOS V42](docs/immortalos-v42.md) |
| All repositories | [Ecosystem map](docs/ecosystem-repos.md) |
| Module maturity | [Module registry](docs/modules.md) |
| What is built | [Prototypes](docs/prototypes.md) |
| Offers | [Products](docs/products.md) |
| Plan | [Roadmap](docs/roadmap.md) |
| Team plan | [Hiring plan](docs/hiring-plan.md) |
| Non-dilutive funding | [Government grants strategy](docs/grants-and-funding.md) |
| City and game design (simulation) | [Game design](docs/GAME-DESIGN.md) |
| City engine notes | [City engine](docs/city-engine.md) |

## Contact
Caleb Fedor Byker | [codeximmortal.com](https://codeximmortal.com) | [github.com/calebfbyker-lab](https://github.com/calebfbyker-lab)

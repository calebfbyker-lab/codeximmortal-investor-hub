# CodexImmortal

### Governed multi-agent AI: agents propose, humans approve, everything is auditable

![stage](https://img.shields.io/badge/stage-early%20prototype-orange) ![demo](https://img.shields.io/badge/demo-8%20tests%20(local)-green) ![traction](https://img.shields.io/badge/traction-not%20yet%20documented-lightgrey) ![planned%20raise](https://img.shields.io/badge/planned%20raise-%24500K%20to%20%241M-yellow)

> **Founder:** Caleb Fedor Byker | **Web:** [codeximmortal.com](https://codeximmortal.com) | **Updated:** 2026-11-29

> **Important notice.** This repository is informational. It is not an offer to sell or a solicitation to buy securities, and it is not investment advice. Statements about the future are intentions, not forecasts or guarantees. Early-stage investments are high risk and can lose their full value. Revenue, customers and traction are listed as **unknown** until evidence is supplied. No government endorsement, certification or contract is claimed. Any offering would be made only through proper legal documents and to eligible investors.

---

## The proof: run it in 60 seconds
A governed-agent demo you can run yourself (Python 3.10+, no dependencies, synthetic data only):

```bash
cd demo
PYTHONPATH=. python -m codeximmortal_demo.demo        # restricted action stays PENDING_HUMAN
PYTHONPATH=. python -m codeximmortal_demo.demo A1     # a human approves action A1
PYTHONPATH=. python -m unittest discover -s tests -v  # 8 tests
```
Four agents (Sentinel, Strategist, Executor, Archivist) detect planted anomalies, propose actions, hold restricted actions for human approval, and record a hash-chained journal that exposes tampering. See the [sample output](demo/sample_report.md).

**Limits, stated up front:** fixed rules, no trained model, no measured detection accuracy, placeholder HMAC signature (ML-DSA is milestone M2), simulated execution, tests run locally (CI publication is M1), no independent review (M3).

## Verify every claim
All claims are in [claims.csv](claims.csv), each with an evidence level, file path and limitation. Agent-readable index: [llms.txt](llms.txt).

| Evidence level | Meaning |
|---|---|
| specified | Written design only |
| built | Code exists |
| tested | Tests pass, as described |
| deployed | Running in a real environment |
| revenue-generating | Collected payment, margin reported |

## At a glance
| | |
|---|---|
| **What we build** | Agent systems with tenant isolation, exact-action approvals, kill switches, fail-closed behavior and tamper-evident audit trails |
| **Who it is for** | Regulated enterprises and defense-adjacent teams that need AI they can audit |
| **Tracks** | Commercial governance tooling (lead) and Agentic War Lab (defense research) |
| **Stage** | Early prototype; most modules are written specifications |
| **Team** | Single founder |
| **Traction** | Not yet documented |
| **Planned raise** | $500,000 (low) to $1,000,000 (high); $750,000 base case. See [Funding](#funding). Instrument to be set with counsel |
| **Non-dilutive options** | Federal and state grant programs being evaluated; eligibility unconfirmed. See [grants strategy](docs/grants-and-funding.md) |

## What each milestone would change
| Milestone | Evidence | Why it matters to a reader |
|---|---|---|
| M1 Verified demo in CI | Public green run | Reproducible proof |
| M2 Real ML-DSA signatures | Tests | Removes the main technical gap |
| M3 Independent review | Written findings | Third-party validation |
| M4 First pilot | Signed agreement | Demand signal |
| M5 First revenue | Collected payment | Business evidence |

Milestones are goals, not commitments. Slips are reported.

## How value is built over time (intent, not a forecast)
Investor return depends on the company's value growing and on a future exit or other liquidity event. We do not project it. This section shows what funding builds, which revenue line each phase could open, and the evidence that would show it is working. Early-stage investments are high risk and can lose their full value.

| Phase | What funding buys | Revenue line it could open | Proof gate (evidence required) | What a reader can check |
|---|---|---|---|---|
| 1. Prove (0-6 mo) | Verified demo in CI, real ML-DSA signatures, independent review (M1-M3) | None expected yet | Public CI run; reviewer's written findings | Demo, tests, review report |
| 2. First pilots (6-18 mo) | Pilot delivery, security hardening, compliance mapping | Paid pilots: governance and audit tooling; PQC-readiness assessments | Signed pilot, documented outcome, first collected payment (M4-M5) | Pilot agreement, invoice, outcome report |
| 2-3. Governed workflows (6 mo-3 yr) | Workflow templates, approval and audit components, delivery playbook | Paid workflow builds: client processes redesigned with human approval gates, audit logs and kill switches | Signed build, working workflow in the client's environment, documented outcome | Client agreement, acceptance record, outcome report |
| 3. Productize (18 mo-3 yr) | Packaged product, documentation, support process | Subscriptions or licenses for the governance and audit product; integration partners | Repeat customers, retention, contribution margin (M6) | Margin and retention reported |
| 4. Local AI (parallel, when funded) | Codex Local deployment, then model development on customer-approved data | Local AI implementation services; offline-model deployments for regulated teams | A paying deployment; evaluation results against a stated baseline | Eval report, customer reference |
| 5. Platform (3+ yr) | Partner ecosystem, governed agent marketplace | Platform and partner revenue | Multiple independent customers using the platform | Public metrics |

**Revenue lines in plain terms**
- **Services:** pilots, governed workflow builds, PQC-readiness assessments, local AI implementation. These can bring in cash earlier but scale with people.
- **Products:** governance and audit tooling sold as a license or subscription. This scales better and takes longer to prove.
- **Model development:** only after Codex Local is deployed, and only with data the customer has authorized. No model is trained today.

**Value drivers investors can track**
1. Collected revenue and contribution margin, not bookings.
2. Repeat customers and retention.
3. Share of revenue from products versus custom services.
4. Evidence level of each module, from specified to revenue-generating (see [claims.csv](claims.csv)).

**How a return could arise:** investor return = (ownership % after later dilution x company equity value at exit or other liquidity event) / amount invested. Inputs not yet known: entry valuation `[TBD]`, instrument `[TBD with counsel]`, future dilution `[TBD]`, exit path `[TBD]`.

**Stop and reset rules:** if a proof gate is missed, we report it, change the plan or stop spending. Later-phase funding would depend on earlier gates.

### Governed workflow development (service offer)
We design and build agent workflows for regulated teams where every irreversible step needs a named human approval and leaves a tamper-evident record.
- **Deliverables:** a mapped workflow, approval gates, audit trail, rollback and kill-switch behavior, and a test suite.
- **Who it fits:** security, compliance and operations teams that cannot adopt agents without audit controls.
- **Evidence today:** the governed-agent demo shows the pattern on synthetic data. No client workflow has been delivered. Price, margin and timeline are `[unknown]`.
- **Why it matters for returns:** it can bring in cash earlier than a packaged product, and each build produces reusable templates. It scales with people, so founder hours per build are tracked.

### Funding released against milestones
| Tranche | Released when | Funds | Use |
|---|---|---|---|
| T1 | Close | `[TBD]`% of raise | M1-M3: CI demo, ML-DSA signatures, independent review |
| T2 | M3 complete | `[TBD]`% | Pilot delivery, compliance mapping, go-to-market |
| T3 | M4 and M5 complete | `[TBD]`% | Productization, support, hiring plan |

Whether the raise is tranched is `[TO BE DETERMINED WITH COUNSEL]`. If a gate is missed, the plan is reset and reported.

### Unit economics (to be filled from real pilots)
| Line | Pilot / service | Subscription | Local AI deployment |
|---|---|---|---|
| Price | `[unknown]` | `[unknown]` | `[unknown]` |
| Delivery cost | `[unknown]` | `[unknown]` | `[unknown]` |
| Contribution margin | `[unknown]` | `[unknown]` | `[unknown]` |
| Sales cycle | `[unknown]` | `[unknown]` | `[unknown]` |
| Founder hours per customer | `[unknown]` | `[unknown]` | `[unknown]` |

Entries stay unknown until a pilot produces data.

### What moves investor outcomes
| Driver | Downside case | Base case | Upside case |
|---|---|---|---|
| Pilots converted to paid | 0 | `[TBD]` | `[TBD]` |
| Product share of revenue | low | `[TBD]` | high |
| Later-round dilution | high | `[TBD]` | low |
| Exit path | none | `[TBD]` | `[TBD]` |

The downside case includes total loss of invested capital.

### Who buys, and why us
- **Buyers:** regulated enterprises and defense-adjacent teams that must audit AI agents.
- **Entry offer:** a paid pilot (PQC-readiness assessment, governance and audit tooling, or a governed workflow build).
- **Why we could win:** governance built in (approvals, kill switches, tamper-evident logs), local and offline deployment, and an evidence-labeled record.
- **Competition:** `[TBD: named alternatives from research; no claims of superiority without evidence]`

### Reporting to investors
- Quarterly update: milestones met or missed, collected revenue, contribution margin, cash and runway, and the updated claims register.
- Failures and slipped dates are reported plainly.
- Legal terms (information rights, instrument, governance) are set with counsel, not in this README.

### How investors could be repaid (none assured)
Possible paths are acquisition by a larger security or AI vendor, a later funding round with secondary sales, or revenue-based distributions if the instrument allows. None is promised and each depends on facts not yet known.

## Defense-relevant prototype portfolio
"Defense-relevant" means built for defense-adjacent problems. It does not mean certified, accredited or endorsed. No government contract or authorization is claimed.

| Prototype | What it addresses | Evidence level | Open gap before a pilot |
|---|---|---|---|
| Governed-agent demo (Sentinel, Strategist, Executor, Archivist) | Auditable agent decisions with human approval | tested (8 tests, local) | CI publication, ML-DSA signatures |
| Insider trust graph (CI-045) | Insider-risk signals | built (reference package) | Placeholder signatures; no published tests |
| Doctrine vault (CI-051) | Tamper-evident record of approved doctrine | built (reference package) | Placeholder signatures |
| Threat-hunt and OSINT agents | Detection and open-source intelligence triage | built (reference packages) | Not independently verified |
| PQC retrofit toolkit | Post-quantum readiness and migration planning | built (early, unverified) | Real ML-DSA/ML-KEM integration and review |
| Self-heal fabric (CI-033) | Resilience and recovery | built (reference package, unverified) | Tests and review |
| A2A gateway (CI-059), ICS kill-switch guard (CI-052) | Agent-to-agent control, safe shutdown | specified | Implementation and tests |
| Remaining War Lab modules | Broader research | specified | Mostly design documents |

### How defense-relevant work is handled
- Prototypes are shown on synthetic data only. No real systems or sensitive data are touched.
- Anything that could affect a real system stays human-approved and simulated until reviewed.
- Export-control, classification and contracting rules are checked with counsel before any defense engagement. `[TO BE CONFIRMED WITH COUNSEL]`

## The idea in 30 seconds
Organizations want AI agents but cannot easily audit what agents decided or limit what they may do. CodexImmortal designs agents with governance built in: tenant isolation, exact-action approvals, kill switches, fail-closed behavior, and tamper-evident audit trails. Agents may analyze and recommend. They never authorize themselves.

## Explore the data room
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
| Honest gaps | [Risks and unknowns](docs/risks-and-unknowns.md) |

## Ecosystem overview
```text
                    CodexImmortal
        ------------------------------------
        |                                  |
  Agentic War Lab                   Commercial products
  (defense research)                (revenue and tooling)
   - PQC spine                       - CodexRevenueOS
   - Shard vault                     - MCP agent commerce
   - MN-NET agent mesh               - Codex Local (offline model)
   - Attestation vault               - ImmortalOS V42 (simulation)
   - Playbooks                       - Homelab security tooling
        |                                  |
        ------ shared principle: ---------
        agents propose, humans approve, everything is auditable
```

## What is real today
| Area | Evidence level |
|---|---|
| CodexRevenueOS public catalog slice | Merged to main (order store, catalog API, Pages preview); verification items still open |
| Reference packages (insider trust graph, doctrine vault, threat hunt, OSINT agent) | Packaged; not independently verified; some use placeholder signatures |
| Codex Local | Engineering foundation with unit tests; no model trained yet |
| ImmortalOS V42 | Simulation prototype with a heuristic simulator |
| 50+ War Lab modules | Mostly written specifications |

See [Risks and unknowns](docs/risks-and-unknowns.md) for the full list of gaps.

## Long-term vision
CodexImmortal aims to become a trusted layer for governed autonomous work: infrastructure that lets organizations adopt agents while keeping humans accountable. The path below describes intent, not a forecast.

| Horizon | Goal | Proof point we would seek |
|---|---|---|
| **Now to 6 months** | Prove one thing end to end | One runnable demo (detect, hunt, record), real post-quantum signatures replacing placeholders, first independent review |
| **6 to 18 months** | First paying customers | Paid pilots for PQC readiness or governance and audit tooling; documented outcomes |
| **18 months to 3 years** | Repeatable product | A packaged governance and audit product, integration partners, compliance mapping by qualified assessors |
| **3 to 7 years** | Category position | Recognized reference design for auditable agent systems in regulated and defense-adjacent sectors |
| **Beyond** | Platform | An ecosystem of governed agents and tools, including offline local models, that organizations can run on their own infrastructure |

**Principles that do not change:** humans approve irreversible actions; no agent grants itself authority; claims are backed by evidence; failures are reported plainly.

## Funding
**Planned raise:** $500,000 (low) to $1,000,000 (high), base case $750,000  |  **Instrument:** `[TO BE DETERMINED WITH COUNSEL]`

Founder salary is set at $150,000 per year and held at 30% of the raise in every scenario, so a larger raise buys a longer runway and more engineering, security and market work. Budgets are planning assumptions, not quotes, and will be revised as real costs are confirmed. See the [hiring plan](docs/hiring-plan.md) for how the engineering line is used, and the [grants strategy](docs/grants-and-funding.md) for possible non-dilutive funding.

### Scenarios
| Category | Share | **Low** | **Base** | **High** |
|---|---|---|---|---|
| Runway | | 12 months | 18 months | 24 months |
| Founder salary ($150K per year) | 30% | $150,000 | $225,000 | $300,000 |
| Contract engineering | 28% | $140,000 | $210,000 | $280,000 |
| Security and verification | 10% | $50,000 | $75,000 | $100,000 |
| Legal and compliance | 8% | $40,000 | $60,000 | $80,000 |
| Compute and infrastructure | 6% | $30,000 | $45,000 | $60,000 |
| Go-to-market | 6% | $30,000 | $45,000 | $60,000 |
| Reserve | 12% | $60,000 | $90,000 | $120,000 |
| **Total** | **100%** | **$500,000** | **$750,000** | **$1,000,000** |

Any payroll taxes and benefits on the founder salary are to be confirmed with an accountant.

### What each scenario is meant to deliver
| Milestone | Evidence | Low | Base | High |
|---|---|---|---|---|
| M1: Verified demo | Recorded end-to-end run with tests passing in CI | Yes | Yes | Yes |
| M2: Real signatures | ML-DSA signing replaces placeholder signatures, with tests | Yes | Yes | Yes |
| M3: Independent review | Written findings from an outside security reviewer | Yes | Yes | Yes |
| M4: First pilot | Signed pilot agreement and documented outcome | Stretch | Yes | Yes |
| M5: First revenue | Collected payment, with contribution margin reported | No | Stretch | Yes |
| M6: Repeatable product | Packaged governance and audit offering with documentation | No | No | Target |

Milestone coverage is a goal, not a commitment. If a milestone slips, we report it.

### Risks specific to this plan
- A single-founder team limits how much can be built; scope is deliberately narrow.
- Government pilots and sales cycles can exceed these runways.
- A larger raise increases dilution and investor expectations for traction.
- Non-dilutive funding (for example SBIR awards) may offset part of the budget, but eligibility has not been confirmed.

### Not yet in place (needed before raising)
Legal entity and cap table; IP assignment documentation; financial model with confirmed costs; securities counsel review; clear target investor profile.

## How we report
Every claim is labeled by evidence: **specified**, **built**, **tested**, **deployed**, or **revenue-generating**. Unknowns stay marked unknown. Failures and reversals are reported.

## Contact
Caleb Fedor Byker | [codeximmortal.com](https://codeximmortal.com) | [github.com/calebfbyker-lab](https://github.com/calebfbyker-lab)

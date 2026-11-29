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

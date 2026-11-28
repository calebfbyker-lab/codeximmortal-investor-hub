# CodexImmortal

### Governed multi-agent AI infrastructure for defense, enterprise, and regulated industries

![stage](https://img.shields.io/badge/stage-early%20prototype-orange) ![traction](https://img.shields.io/badge/traction-not%20yet%20documented-lightgrey) ![focus](https://img.shields.io/badge/focus-governed%20AI-blue) ![planned%20raise](https://img.shields.io/badge/planned%20raise-%24500K%20to%20%241M-yellow)

> **Founder:** Caleb Fedor Byker | **Web:** [codeximmortal.com](https://codeximmortal.com) | **Updated:** 2026-11-28

> **Important notice.** This repository is informational. It is not an offer to sell or a solicitation to buy securities, and it is not investment advice. Statements about the future are intentions, not forecasts or guarantees. Revenue, customers and traction are listed as **unknown** until evidence is supplied. No government endorsement, certification or contract is claimed. Any offering would be made only through proper legal documents and to eligible investors.

---

## At a glance
| | |
|---|---|
| **What we build** | Agent systems that propose and verify work while humans approve every irreversible action, with auditable records |
| **Who it is for** | Defense contractors, regulated enterprises, and teams that need AI they can audit |
| **Tracks** | Agentic War Lab (defense research) and commercial products |
| **Stage** | Early prototype; most modules are written specifications |
| **Team** | Single founder |
| **Traction** | Not yet documented |
| **Planned raise** | $500,000 (low) to $1,000,000 (high); $750,000 base case. See [Funding](#funding). Instrument to be set with counsel |
| **Non-dilutive options** | Federal and state grant programs being evaluated; eligibility unconfirmed. See [grants strategy](docs/grants-and-funding.md) |

## The idea in one minute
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

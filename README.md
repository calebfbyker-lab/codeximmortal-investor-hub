# CodexImmortal

### Governed multi-agent AI infrastructure for defense, enterprise, and regulated industries

![stage](https://img.shields.io/badge/stage-early%20prototype-orange) ![traction](https://img.shields.io/badge/traction-not%20yet%20documented-lightgrey) ![focus](https://img.shields.io/badge/focus-governed%20AI-blue) ![funding](https://img.shields.io/badge/funding-pre--seed%20planning-yellow)

> **Founder:** Caleb Fedor Byker | **Web:** [codeximmortal.com](https://codeximmortal.com) | **Updated:** 2026-11-27

> **Important notice.** This repository is informational. It is not an offer to sell or a solicitation to buy securities, and it is not investment advice. Statements about the future are intentions, not forecasts or guarantees. Revenue, customers and traction are listed as **unknown** until evidence is supplied. No government endorsement, certification or contract is claimed.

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
| **Funding status** | Planning. Amount to be set by the founder (see [Funding](#funding)) |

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
**Target raise:** `[TO BE SET BY FOUNDER]`  |  **Instrument:** `[TO BE DETERMINED WITH COUNSEL]`  |  **Runway target:** `[e.g. 18 months]`

We will not publish a dollar figure until it is built from real costs and a stated runway. The structure below shows how the ask will be sized and spent.

### How the ask is sized
1. Choose a runway (for example 12 to 18 months).
2. Add the founder's compensation, contractors and hires needed to hit the milestones below.
3. Add compute, security audits, legal and compliance costs.
4. Add a contingency reserve.
5. Subtract any revenue or non-dilutive funding expected in the period.

### Planned use of funds (proposed allocation, to be finalized)
| Category | Proposed share | What it buys |
|---|---|---|
| Engineering | 35 to 45% | Contract engineers to harden reference modules, build the demo, add tests |
| Security and verification | 15 to 20% | Independent security review, real post-quantum signing, penetration testing |
| Compliance and legal | 10 to 15% | Securities counsel, entity and IP work, compliance mapping |
| Go-to-market | 10 to 15% | Pilot outreach, demos, documentation, pilot customer support |
| Compute and infrastructure | 5 to 10% | Training and evaluation hardware or cloud, hosting |
| Reserve | 10% | Contingency |

Percentages are proposals for discussion and will change once costs are quoted.

### Milestones that would release or justify funding
| Milestone | Evidence |
|---|---|
| M1: Verified demo | Recorded end-to-end run with tests passing in CI |
| M2: Real signatures | ML-DSA signing replaces placeholder signatures, with tests |
| M3: Independent review | Written findings from an outside security reviewer |
| M4: First pilot | Signed pilot agreement and documented outcome |
| M5: First revenue | Collected payment, with contribution margin reported |

### Not yet in place (needed before raising)
Legal entity and cap table; IP assignment documentation; financial model with real costs; securities counsel review; clear target investor profile.

## How we report
Every claim is labeled by evidence: **specified**, **built**, **tested**, **deployed**, or **revenue-generating**. Unknowns stay marked unknown. Failures and reversals are reported.

## Contact
Caleb Fedor Byker | [codeximmortal.com](https://codeximmortal.com) | [github.com/calebfbyker-lab](https://github.com/calebfbyker-lab)

# Hiring plan

This plan matches the three funding scenarios in the [README](../README.md#funding). Rates and hours are planning assumptions, not quotes.

## Principles
1. **Founder first.** The founder is the only full-time team member in the low and base cases (salary $150,000 per year).
2. **Contract before hire.** Engineering capacity comes from contractors and fractional specialists until a milestone proves the need for permanent staff.
3. **Gate every hire.** No hire is made until the milestone it supports is funded, the legal entity and payroll are in place, and success criteria are written down.
4. **Independent verification is bought, not built.** Security review is done by an outside firm so findings are credible to buyers.
5. **Humans approve irreversible actions.** The same rule the products follow applies to company decisions: spending, contracts and releases need explicit founder approval.

## Engineering capacity by scenario
Assumed blended contractor rate: $100 per hour. Hours match the contract engineering line in each scenario.

| Workstream | Low (12 mo) | Base (18 mo) | High (24 mo) |
|---|---|---|---|
| Post-quantum and applied cryptography | 350 h | 500 h | 600 h |
| Backend, DevOps, testing and CI | 700 h | 1,000 h | 1,200 h |
| Application security and hardening | 200 h | 300 h | 400 h |
| Documentation, demo packaging, QA | 150 h | 300 h | 600 h |
| **Total hours** | **1,400** | **2,100** | **2,800** |
| **Budget at $100 per hour** | **$140,000** | **$210,000** | **$280,000** |

## Roles
| Role | Engagement | Purpose | Milestone | Scenarios |
|---|---|---|---|---|
| Applied cryptography engineer | Contract | Replace placeholder signatures with real ML-DSA signing, add tests | M2 | All |
| Backend, DevOps and test engineer | Contract | CI pipeline, test coverage, packaged end-to-end demo | M1 | All |
| Application security engineer | Part-time contract | Pre-audit hardening and remediation of review findings | M3 | All (more hours in Base and High) |
| Independent security reviewer | Outside firm (security budget line) | Written findings that buyers can rely on | M3 | All |
| Securities and corporate counsel | Fractional | Entity, cap table, IP assignment, offering documents | Before raising | All |
| Government contracting advisor | Fractional | SAM.gov registration, grant strategy, proposal review | Grant filings and M4 | Base and High (Low if grant-funded) |
| Proposal and grant writer | Consultant | Draft and edit federal proposals; check state-funded proposal help first | Grant filings | Base and High |
| Senior engineer | Full-time hire | Own the demo and pilot delivery after M3 | M4 and later | High only, from about month 9 |
| Customer and pilot lead | Full-time hire | Run pilots and customer success | M4 and later | High only, after a signed pilot |

## Timeline (base case)
| Months | Focus | Team |
|---|---|---|
| 0 to 2 | Legal entity, IP assignment, counsel, SAM.gov registration, hire the first two contractors | Founder, counsel, 2 contractors |
| 2 to 6 | Verified demo (M1) and real signatures (M2) | Founder, crypto engineer, backend engineer |
| 5 to 9 | Hardening and independent review (M3) | Founder, appsec contractor, outside reviewer |
| 8 to 14 | First pilot (M4) | Founder, government contracting advisor, part-time engineering |
| 12 to 18 | First revenue (M5) and next-step planning | Founder, as needed |

## Hiring gates
| Gate | Trigger |
|---|---|
| First contractor | Entity formed, IP assignment signed, funds received or grant awarded |
| Security engagement | Demo passes CI with tests; scope agreed with the outside reviewer |
| First full-time hire (High only) | M3 findings delivered and at least one pilot in active discussion |
| Pilot lead (High only) | Signed pilot agreement |

## Risks
- A single founder is a concentration risk. Key-person coverage (documentation, backup access to accounts, an advisor with context) should be in place by month 6.
- Contractor cryptography work needs strict review. Use established libraries rather than custom cryptography.
- Security clearances, if a customer requires them, add months and cost not included in this plan.
- Grant-funded work can have its own staffing and reporting rules; check each award's terms before assigning contractors.

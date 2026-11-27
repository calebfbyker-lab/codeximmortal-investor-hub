# Agentic War Lab: enterprise application

The War Lab's governance patterns are intended to carry into commercial settings. The commercial repos are deliberately separate from War Lab data, credentials and control planes.

## Patterns that transfer
| War Lab pattern | Enterprise use |
|---|---|
| Human gate on irreversible actions | Approval before any external write, send, payment or publish |
| Signed, hashed audit trail | Evidence-bound decisions and receipts for compliance review |
| Tenant isolation and least privilege | Multi-tenant agent platforms |
| Insider-trust and anomaly scoring | Internal-threat monitoring (design stage) |
| PQC migration planning | Crypto inventory and migration roadmaps |
| Agent memory mesh and A2A gateway | Persistent agent knowledge and agent-to-agent interoperability |
| Kill switch and fail-closed controls | Operational safety for automated workflows |

## Where it shows up in code
- **CodexRevenueOS**: human-gated revenue operations and contract operations. Shipped slice: order store, public offer catalog API, Pages preview. Later payment, contract and wallet stages are roadmap items.
- **codeximmortal-mcp**: agent discovery and an MCP service with catalog tools, planned standalone services (pricing snapshot, pricing compare, document extract) and Stripe integration. These services are not live; release gates still apply.
- **commerceos**: owner-only admin API, dashboard and policy simulator. Live financial execution is disabled.
- **codeximmortal-homelab / homelab-starter**: defensive network hardening guides and a read-only reachability checker.

## Honest boundaries
Commercial products are **not** described as NFT-attested, post-quantum secured, BFT-governed or defense-certified unless specific evidence exists. Shared branding does not make a commercial feature a War Lab module.

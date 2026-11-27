# Prototypes and shipped work

Source: CodexRevenueOS roadmap, updated 2026-10-01.

## Merged to main
- PR #27: durable order store, replay-safe gateway, SQLite/PostgreSQL CI gates, sandbox auth, Stripe verifier.
- PR #28: public site preview with Pages CI validation.
- PR #29, #31, #32: public offer catalog API (read-only, field allowlist).
- PR #33: Pages-to-API integration with static fallback and 7 frontend tests.

## Not merged
- Branch feat/growthops-foundation holds Product Foundry P1-P6, task_market, growthops and other packages. It has never had a PR and its history has diverged from main.

## Open verification
- Green Actions run on current main, live Pages check, and frontend test execution still need confirmation.

Reference packages exist for several CI modules (e.g. CI-038, CI-041, CI-045). Test results for them are not published here.

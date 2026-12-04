# City growth: the simulated Civic Quarter

The city can grow a small violet **Civic Quarter** (cafes, restaurants, a grocery, a market, a school, a clinic). Every building there is a **concept illustration** with the evidence label `simulation`. None of it exists, nothing is sold, and the registry entries named in each building's panel are roles, not running agents.

## Pieces

| Piece | File | What it does |
|---|---|---|
| Data | `docs/city-growth.json` | One entry per building: id, kind, seed, parent, epoch, status, inputs named, text. |
| Renderer layer | `docs/city-growth.js` | Checks the data, adds a district row and six building shapes to `city.js` at load, adds the provenance panel and a replay bar. Falls back to the unchanged city if anything fails. |
| Offline tool | `tools/city_growth/growth_tool.py` | `validate` the file, `merge` policy-filtered proposals as status `proposed`, `test`. Standard library only. |

## Rules (checked in the browser and offline)

- Kinds: cafe, restaurant, grocery, market, school, clinic.
- Evidence label `simulation` only. The disclaimer sentence is added by `city-growth.js`, not by the data.
- At most 12 buildings, generation depth at most 5, at most 4 children per parent (the CI-053 and CI-061 limits reused as growth rules).
- A child must name a parent from an earlier epoch.
- Forbidden capabilities are rejected: brokerage, contract_execution, custody, customer_messaging, e_signature, email_send, exchange_order, live_connector, money_movement, payment, production_deploy, refund, trade_execution, wallet (the CI-068 list).
- Status `approved` is drawn. Status `proposed` is drawn only with `?growth=preview`. `rejected` and `retired` are never drawn.

## Address options

- `?growth=preview` shows proposals that are not yet approved.
- `?epoch=N` shows entries from epoch N or earlier (replay by reload).
- `?growth=off` turns the layer off.

## Proposing buildings offline

1. Generate candidates anywhere that is not this page (a local model, a sandbox job, or by hand). Use the candidate shape at the top of `growth_tool.py`, with a `score` from whatever tournament you ran and `synthetic_data_only: true`.
2. Run `python tools/city_growth/growth_tool.py merge candidates.json --top 4 --write`. Candidates that break a rule are listed and dropped. The rest are added as `proposed`.
3. Open a pull request. A person reviews it and changes a status to `approved` only after reading the entry.

The public page never calls an AI model. The tool does not run CI-068 Environment Forge or the CI-061 tournament; it only enforces the rules on their output.

## Known limits

- The starter entries are hand-written examples. No agent generated them.
- The renderer's shadow table holds 56 boxes and the existing 38 buildings already use most of it, so the new buildings may draw without shadows.
- The layout of the new district and the six shapes have not been checked in a real browser yet.
- The replay links reload the page with `?epoch=N`; they do not animate.

# City Tool Protocol (CTP) v0.1

Status: **design plus validator. No agent implements this yet.** The only tested code here is the validator and its 17 unit tests (run by the author, not in CI).

CTP is a thin profile on JSON-RPC 2.0 / MCP tool calls and A2A task states. It defines three things:

- `schemas/tool.schema.json`: a tool descriptor (MCP fields plus an `x-city` block with risk, gate, scopes, evidence).
- `schemas/grant.schema.json`: a time-bounded capability grant that the founder signs.
- `schemas/event.schema.json`: a hash-chained build event. A building appears in the city only when an event with evidence exists.

## Rules the validator enforces

- Agents never get merge, push-to-main, sign, publish, spend or mail tools. They are rejected in descriptors and grants.
- Tools that propose changes must carry a human gate.
- A `completed` event needs a PR URL on github.com, a 40-hex commit SHA and a file list.
- `built`, `tested` and `verified` events need a signature field. **Signature values are not verified here** (no ML-DSA check yet).
- `tested` needs a test output hash and a kind. `verified` needs an independent test run and a named verifier. A self-run is never `verified`.
- The hash chain, sequence numbers and duplicate completed tasks are checked.
- A content scan blocks common secret patterns. Put any extra terms that must never be published in `ctp/denylist.local.txt` (git-ignored, one literal per line).

## Use

```
pip install jsonschema
python ctp/validate.py events docs/city-events.json
python ctp/validate.py grant  ctp/examples/grant.example.json
python ctp/validate.py tool   ctp/examples/tool.repo.propose_change.json
python -m unittest discover -s ctp/tests -v
```

`docs/city-events.json` is the real ledger. It is empty on purpose. `ctp/examples/` holds fictional data and is not evidence of any build.

## Not done

- The city does not read `docs/city-events.json` yet.
- No signing tool, no ML-DSA verification, no gateway, no agent.

# CodeximmortAL game MCP server (simulation)

A read-only MCP server on the 2026-07-28 specification (stateless Streamable HTTP, no sessions). Zero dependencies. Simulation only: nothing here is real agents, customers, revenue or security, and there is no payment code.

## Run

```sh
node tools/mcp_server/server.js          # PORT defaults to 10000
node --test "tools/mcp_server/*.test.js"
```

Environment: `PORT`, `ALLOWED_ORIGINS` (comma list; browser origins are refused unless listed), `MCP_AUTH_TOKEN` (optional bearer token), `RATE_PER_MIN` (default 30).

## Tools

| Tool | What it does |
|---|---|
| `game_parameters` | Lists every tuning and steward-policy number with default, min, max |
| `game_run` | Runs a seeded game with the automatic steward; returns houses, crown, stats, rule-check problems and a replay digest |
| `game_verify_replay` | Re-runs a game and compares its digest with an expected one |

Same seed, seasons, policy and tuning always give the same digest. Each call is capped at 5000 simulated ticks.

## Try it

```sh
curl -s http://localhost:10000/mcp \
  -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \
  -H 'mcp-protocol-version: 2026-07-28' -H 'mcp-method: tools/call' -H 'mcp-name: game_run' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"game_run","arguments":{"seed":3,"seasons":4},"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}}}}'
```

Every request needs the `MCP-Protocol-Version`, `Mcp-Method` and (for `tools/call`) `Mcp-Name` headers, matching the body. `GET /healthz` returns `ok`.

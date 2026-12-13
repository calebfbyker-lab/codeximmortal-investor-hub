# Ecosystem graph v1

Status: generated and tested in Node (9 new tests in tools/world_game/ecosystem-graph.test.js; 65 total in this
branch's sandbox suite). The graph is generated from the repo's own files; nothing has touched the network.
Invariants kept: the graph is a proposal artifact — the generator writes a file for a human to review and commit,
it never commits or pushes; every node keeps its honest evidence label and its "what is NOT yet true" text;
gateway observations are untrusted display data, never simulation inputs, never canon.

## What it is
docs/ecosystem-graph.json is the machine-readable version of the ecosystem: 37 city nodes (districts, evidence
levels, what/why/not text), 5 agent roles, and the 18-repository snapshot (9 public, 9 private) cross-linked to
the nodes they match. One schema ("codeximmortal-ecosystem-graph", version 1), validated by
tools/agents/graph/schema.js.

Sources of truth, in order:
1. docs/graph-data.js — the city's nodes, districts, evidence levels, roles (unchanged; the city still renders from it).
2. docs/ecosystem-repos.md — the repository snapshot with business lines and evidence notes (unchanged).
3. .codex-observations/repo-snapshot.json — optional. The network gateway observer's output, embedded under
   "observations" with trust:"untrusted" when present. Live public numbers for display, nothing more.

## Why
Today the city, the game, the agents and the knowledge base each hold their own partial picture of the ecosystem.
This file is the one versioned object they can all consume: the city renders it, sim errands can reference it,
agents read it and propose edits to it, and codeximmortal-mcp can expose it as tools. Phase 1 keeps graph-data.js
as the city's runtime source; switching the city to fetch this JSON is a later, separately reviewed change.

## Regenerate
node tools/agents/graph/build-graph.js
Options: --out <path>, --observations <dir|none>. Default output is docs/ecosystem-graph.json; observations are
auto-detected from .codex-observations/. The build is deterministic apart from generatedAt (tests rebuild it and
fail on drift). Review the diff and commit it yourself.

## Matching rules
Each repository matches the node with the same name. The hub itself is matched to the "Investor hub docs" node
(wb-hub) via an alias. domionnexus is the only unmatched repository: it is outside investor scope, and it keeps an
unmatchedReason instead of being dropped, so the cross-check can see it. A repo-type node that is missing from
the snapshot fails validation, and a snapshot repo with no node surfaces in the diff — drift becomes visible
instead of silent.

## Next
- A loader that lets the city read this JSON at runtime (small, separately reviewed).
- A fixed orgRepos gateway operation so repository counts and visibility come from live public data.
- Sim errands (city-errands part 2) reading venue facts from this graph.
- codeximmortal-mcp exposing the graph as catalog tools.

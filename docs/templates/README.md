# Registry gap templates

These files are templates, not data. Nothing in the city reads them, and none of their FILL fields has an answer in this repository. They exist so a human can close each gap from the real source instead of letting an agent guess.

| Gap | Template | What a human must supply |
|---|---|---|
| CRX-063 to CRX-074 are missing from `docs/crx-agents.json` | `crx-063-074.profiles.template.json` | Name, group and authority ceiling of each agent, from the Resource X registry |
| MN-NET agents are not listed | `mn-net.profiles.template.json` | First decide whether they may appear in this public repo; then ceilings, kinds and districts |
| Repo boundaries are unset | `city-map-config.template.json` | A boundary for each repo (war-lab, commercial or shared-public) |
| `docs/city-agents.json` is missing | none yet | Profiles that pass `docs/schemas/city-agent-profile.schema.json` |

## How to use
1. Run `python agents/registry_gaps.py` for the current gap report. It is read-only.
2. Run `python agents/build_city_map.py --init-config` to write a real `docs/city-map-config.json`, then set each boundary yourself.
3. Fill a template only from the source named in its `_source` field. Leave anything unknown as it is.
4. Open a pull request. A human reviews and merges it.

An unfilled slot fails the schema on purpose. Do not replace a FILL field with a plausible value.

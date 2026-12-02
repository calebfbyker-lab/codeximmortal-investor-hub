# City map rules (draft)

Status: draft for human review. Nothing in the city reads these files yet. Replays are illustrations, not observed activity.

## Boundary
Every tool card carries a boundary: war-lab, commercial or shared-public. A Resource X agent (side commercial) may carry only commercial and shared-public cards. A War Lab agent (side war-lab) may carry only war-lab and shared-public cards. An assignment that fails this check is never written. The Resource X registry requires that War Lab data, logs, credentials and artifacts are not moved into the commercial system, and that only sanitized generic patterns are reused.

## Districts and buildings
1. One repository maps to one district. The district name comes from a mapping file a human approves.
2. One top-level directory maps to one building. Files in the repo root go into a building called Root files.
3. At most 12 tool cards per building. Larger directories are grouped by file type and the grouping is stated.
4. A card inherits its repository boundary. A human may mark specific sanitized patterns shared-public in the mapping file.
5. Private repositories appear as locked buildings with a human-approved description. They carry no tool cards and list no files.
6. Agents start in the district their registry role maps to. The role-to-district mapping is data a human approves.
7. Agents at ceilings L0 to L2 carry only inspect and reference cards. Cards with a payments-adjacent, crypto-keys, restricted-domain or protected-file risk class are blocked for every agent.
8. The city shows no revenue, profit or customer figures. Revenue counts as verified only after an independent settlement source confirms it, and no such record exists in this repository.
9. Building ids are a hash of repository name and directory path.
10. docs/city-map.json is produced by a generator and changed only through a reviewed pull request. It is never edited by hand.

## Always blocked
Protected files (agents/rules.json, runner.py, agent.py, PROTECTED.sha256, schemas and validators under agents/, .github/) are never assigned. A card with a secret scan status other than clean is dropped. A purpose line comes from a file header or repository description and is never written by an agent. If none exists it reads: no description in source.

## Maturity
Default is unknown unless a document or the registry ledger names a level.

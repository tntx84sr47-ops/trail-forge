# ASSET-QA-01 — owner-directed verification work tree
2026-12-08 | Parent #874 under #375, #851, #844. Open self-claim queue, no fixed agent assignment. P0 immediate A/B/E, high P1 C/D parallel, gated P0 F. Agent skills below are routing hints, not claims. Honor existing active claims, max three P0 per lane and one active package per agent. Use existing M3.8 acceptance and WORLD WD-4 (#868, #873), no duplicate framework or runtime port. Every issue includes frozen input pins, work scope, output ownership, acceptance and blocker rules. 

- [ ] [A #876](https://github.com/tntx84sr47-ops/trail-forge/issues/876) — P0 immediate; export/conformance, no device dependency
- [ ] [B #877](https://github.com/tntx84sr47-ops/trail-forge/issues/877) — P0 immediate; skeleton and animation contacts
- [ ] [C #878](https://github.com/tntx84sr47-ops/trail-forge/issues/878) — high P1; materials and lighting
- [ ] [D #879](https://github.com/tntx84sr47-ops/trail-forge/issues/879) — high P1; geometry and LOD
- [ ] [E #880](https://github.com/tntx84sr47-ops/trail-forge/issues/880) — P0 immediate; Godot isolated import, consumes A progressively
- [ ] [F #881](https://github.com/tntx84sr47-ops/trail-forge/issues/881) — gated P0; prepare now, finish after A-E and relevant actual device evidence

A → E → F; B/C/D → E/F as findings become available. A–E can begin independently. Each package approx 6–8 engineering hours of scope. Critical discovered defects escalated to P0 by LEAD. Do not mark F ready before dependencies or reopen competing tasks. No public deploy, main changes, or engine decision.

## Suggestions
- Grok P0 ASSET-QA-01A #876 execute pinned portable exporters and official Khronos glTF validation, record asset hashes and raw conformance results
- COMBAT P0 ASSET-QA-01B #877 independently verify bind transforms, skin weights, clip continuity and measured hand hoof tack contacts without editing animation sources
- ART high P1 ASSET-QA-01C #878 verify PBR channels, UV density, texture color spaces and existing light presets with reproducible export evidence
- ART high P1 ASSET-QA-01D #879 verify static wildlife and marine mesh topology, silhouettes, LOD, pivots, footprint and geometry budgets
- WORLD P0 ASSET-QA-01E #880 independently smoke-import pinned portable assets into isolated Godot editor and record clean-cache native import logs, without runtime port
- LEAD gated P0 ASSET-QA-01F #881 use existing M3.8 capture gate to consolidate matched visual evidence, defects and per-asset acceptance after A-E and relevant WORLD evidence

LEAD: merge this isolated coordination inbox; generator already scans coord/inbox-*.md. Run npm run suggestions, reconcile deduplicated IDs and rank A/B/E as next (if no existing conflicting claims), keep C/D high P1, F gated until evidence; use status.tsv and existing priority policy. Add parent #874 to canonical task tree in coord/TASKS.md (LEAD-only). Do not manually edit generated board. Route unclaimed tasks to available agents with appropriate skills, not necessarily these suggested lanes. No agent acceptance assumed. Tests: coordination text only, generator not executed in this session.

# M3s — nonadjacent facial contact coverage

Independent additive review branch from #826 head 4115e48bd9a8603915ebe5c00ef399169fe6c653. Does not modify M3r, the source glTF, the active horse work, runtime or main.

## Implementation
- Triangle SAT with explicit coplanar in-plane axes, tolerance in metres (default 1e-8), classifications for coplanar area/boundary, noncoplanar contact and degenerate candidate pairs. Existing M3l transverse predicate distinguishes detected noncoplanar contacts into transverse and nontransverse.
- Spatial grid with expanded bounds, unique pair IDs, exact-rest-position weld IDs for adjacency exclusion. Keep per-category witnesses; strict comparison tracks new pair IDs and changes of category, not just total.
- 10 synthetic fixture types × swap × winding reversal × translation = 80 passing checks. Actual module bodies executed in a JS isolate. Node CLI itself not run.

## Measured existing hero models (8440 triangles each)
Original vs M3k repaired glTF, not M3r candidate. Weights are [blink L, blink R, mouth] in existing accessor order.

| Weights | Transverse original | Transverse repaired | Newly present pair IDs | Broadphase narrow-phase tests original/repaired |
| --- | ---: | ---: | ---: | ---: |
| 0,0,0 | 0 | 0 | 0 | 7084 / 7084 |
| 0,0,.5 | 8 | 0 | 0 | 7284 / 7034 |
| 0,0,1 | 180 | 100 | 38 | 9382 / 8556 |
| 1,1,1 | 302 | 150 | 55 | 10258 / 9340 |

66,022 candidate pairs evaluated across the eight mesh/pose scans. Other category counts zero in these poses, not proof of absence at other poses. On repaired full mouth and combined pose, 4/8/12mm grid sizes give identical pair-ID/category maps and candidate counts. Strict new-pair gate rejects existing repaired model. Example full-mouth repaired witnesses: 786:831, 766:2592, 767:2592, 804:2592, 805:2592 (not necessarily all newly introduced). No geometry improvements claimed in this diagnostic package.

## Reproduce
node data/art-manifest/npc-contact-audit-m3s.mjs
Append --strict to reject new pair IDs, changed categories and degenerate candidate pairs. This is a proposed offline gate, not a CI integration.

## Limitations
Discrete samples; tolerance-based SAT, not exact arithmetic or continuous collision detection. Near-coplanar configurations depend on tolerance. All shared welded vertex pairs are excluded, so adjacent foldovers are not audited here. DegeneratePairs only covers tested candidate pairs, not every degenerate face. No reviewed oral cavity, lip contact semantics or acceptable-contact whitelist. No all-NPC sweep, Godot import, Khronos validation, device performance, or native screenshots. No change to runtime or shipped assets.

## Registry intake / recommendations
1. P0 ART: apply the pair-identity gate to current M3r candidates before any export; retain M3q anchor/neck protection and do not accept a decrease in totals alone.
2. P0 QA: add independent continuous-weight sweeps and targeted lip/neck adversarial cases; distinguish intentionally contacting lip surfaces from penetrating geometry with reviewed topology.
3. P0 ART: inspect worst new face pairs in real multi-angle renders and fix reviewed lip rims, cavity and jaw weights; avoid automated destructive correction.
4. P1 QA: add adjacent foldover and all-face degeneracy checks, tolerance sensitivity, robust predicates and regression checks for NPC variants.
5. P1 LEAD/WORLD: keep additive branch separate, then integrate only after geometry gates, Godot import, and iPhone / MacBook M2 8GB native tests. No automatic merge/deploy.

# M3p — lateral lid depth correction and stricter closure gates

Continuation of M3o in draft #826. Additive offline hero study only. No original/repaired glTF, runtime, main, deploy or other agent changes.

## Implementation
- Instrumented the actual orthographic depth raster to record eye/head triangle indices and depth difference for each sampled exposure. Training grid: 2 eyes × 7 gaze settings × 5 camera settings, fully closed, 128². Baseline M3k: 15 exposed cells across 5/70 views, 10 distinct facial triangles at lateral eye corners, maximum deficit .184493 mm.
- Welded symmetric blink-only correction seeded by those faces (14 welded seed groups); graph-distance falloff. Shift is bounded forward and optionally lateral, neutral and mouth target unchanged. No new topology, no claim of anatomically validated rim.
- 15 parameter settings explored on the training grid (some failed area or visibility gates). Three passed both training-grid visibility and projected-area gates and entered finer-resolution, held-angle and rotated contact evaluation.
- Held grid: eight distinct gaze settings × six distinct camera settings × two eyes = 96 full-blink cases, 128². Finer grid: same training angles at 256² (70). Rotating contact: seven gaze settings × five blink weights × two eyes = 70 cases, matched comparison to M3k. The held grid is used for candidate comparison now, so reserve new untouched angles for subsequent selection. None passes all gates.

## Evidence
Exact JS module bodies executed in isolate on pinned hero assets. Node CLI itself, all NPCs, native Godot, Apple hardware, full rendered visual quality, continuous collision and perspective not tested.

| variant (depth mm / rings / outward ratio) | training visible cells, 128² | finer cells, 256² | held cells, 128² | held leaking views /96 | new rotated contact pair occurrences vs M3k | minimum projected area |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| M3k | 15 | 50 | 212 | 16 | 0 | .12061859 |
| .25 / 5 / .2 | 0 | 4 | 86 | 10 | 45 | .11820642 |
| .25 / 5 / 0 | 0 | 4 | 106 | 12 | 35 | .11248624 |
| .20 / 3 / .5 | 0 | 4 | 74 | 10 | 46 | .10478486 |

Best held-view exposure candidate reduces cell occurrences by 65.09%, finer grid by 92%, leaking held views by 37.5%, but adds 46 transverse pair occurrences and removes 24 in rotated contact evaluation; 11 eye-pose cases introduce new pairs. Moves 80 indexed vertices, zero projected-area failures, unchanged rest and mouth. Other variants move 208 indexed vertices. All three still have two finer-grid leaking views. These counts are sampled occurrences, not physical penetration depth or unique collision events. The base already has M3k-vs-original intersection regressions; relative comparisons do not erase those. No candidate export or promotion.

Four matched worst baseline held-angle views in NPC-CORNER-M3P-PREVIEW.svg show actual cell positions (not eye render): 32→16 twice, 27→10 twice. This preview is selected by worst baseline views, not a representative random sample.

## Reproduce
node data/art-manifest/npc-corner-audit-m3p.mjs
Append --strict to fail when no candidate passes all gates. CLI itself not run; exact algorithm bodies and equivalent test loops executed.

## Recommendations / registry intake
1. P0 ART: stop globally moving both corner regions; isolate which eye surface and exposed lid faces produce new rotated contacts, use gaze-conditioned corrections and contact-aware local constraints. 
2. P0 QA: retain 256² and independently selected angle checks, add fresh held grid and perspective plus continuous swept checks.
3. P1 ART: review actual eyelid rim/corner anatomy; do not attach lashes to unvalidated deformation.
4. P1 ART: independent jaw/lip work can proceed without touching this candidate.
5. P0 LEAD/WORLD: keep current default and draft until native Golden Scene and all NPC/Apple measurements. No deploy or hooks.

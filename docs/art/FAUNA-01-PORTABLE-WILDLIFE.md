# FAUNA-01 — portable wildlife silhouette studies
Claim: ART only; distinct from M3.3 horse/hero/NPC (#826), M3.4–8 (#847/#849/#853/#851 and M3.6), MARINE-01 (#858), WORLD W30 host animal LOD and COMBAT action rules. No other open fauna art PR was found at intake, not a guarantee about unpushed local work. Base 3fb58c2ad385f81b44723c19ab41ac47e6f3455e.
Canonical kinds confirmed in data/animals.json: deer (both worlds), boar (Moontrail), raccoon (Florida). Original procedural geometry only; no external assets. Y up, Z forward, metre scale, origin ground level. Each animal is a static one-primitive mesh with vertex pigments and smooth per-part normals. Not skinned; intersecting anatomical masses, stylized proportions and static pose are explicit limitations, not a finished realistic wildlife model.
 
| Species | Near triangles | Mid triangles | Approx height |
| --- | ---: | ---: | ---: |
| Deer | 1008 | 528 | 1.73 m |
| Boar | 1056 | 528 | 0.87 m |
| Raccoon | 1180 | 616 | 0.51 m |

## Reproduction
From repo root: `node data/art-manifest/fauna01-audit.mjs`; then serve repo root with `python3 -m http.server 8080` and open `http://localhost:8080/docs/art/FAUNA-01-REVIEW.html`. Compare both columns at the same camera angle, export six individual glTF 2.0 files with the buttons. Review all species at 0°, 45°, 90°; software painter preview only, not a physical renderer. Actual native imports, validator and captures are not executed. Exact committed source bodies re-executed in V8 after pigment correction: 64838 assertions PASS (includes per-component binary roundtrip); not full suite, not performance measurement. Browser preview not executed. No gameplay files, hooks, deploy or main changes.
 
## Next steps / HANDOFF intake
2026-12-08 | ART FAUNA-01 | six deterministic static wildlife mesh variants, single primitive each, exporter/audit/preview; tests 64838 numeric checks pass. Suggestions: (1) ART P1 unify anatomical surfaces with a continuous skinned mesh and authored UV fur, then species-specific gait and contact; start with deer, no generic horse gait reuse. (2) WORLD P1 preserve authoritative AnimalState and distance/simulation LOD; validate silhouette scale versus actual collision footprint, no runtime change until WD-4 approval. (3) GROK/Cursor or next unclaimed QA agent P0 independent import conformance for existing portable asset batches: Khronos validator and native editor import smoke on exact PR SHA, check normal orientation, color space, weights/morphs and failures; attach machine-readable report per PR. This executes missing external checks, not another M3.8 acceptance framework; no art edits or native runtime port. Use existing M3.8 gate/WD-4, coordinate with WORLD and LEAD. (4) LEAD append this intake once to central HANDOFF and regenerate suggestions board; triage pending drafts before merge.
No agent acknowledgement assumed. No acceptance claimed before independent device captures and integration.

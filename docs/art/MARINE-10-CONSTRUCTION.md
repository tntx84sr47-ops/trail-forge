# MARINE-10 — construction and repair presentation
Continuation of draft #858 from 6acd7c4. Main observed 8117d81608c5e97b5763eea0a776e274f7429c0a. Existing shared/world/boats.ts has boatBuild consuming 8 planks, instant boat spawn at validated launch spot (buildDepth .8). No staged construction or repair authority introduced. This is an art-only preview of a possible future crafting presentation; progress and condition are normalized cosmetic inputs, not inventory costs, game duration, unlocks, damage, seaworthiness or actual jobs.

Two existing craft (rowboat/ferry), two LODs, six named stages: keel, frames, planking, deck, fittings, complete. Temporary keel and curved frame study, source hull cells revealed from keel toward gunwale; actual source triangle blocks then add deck/seats and fittings. Temporary frame/keel meshes removed once planking finishes; this is a discrete transition and not a mechanically accurate shipbuilding sequence. Stage 0/1 progress exposes complete beam segments. Final stage returns exact MARINE-01 source, including sockets. Stage 4 at full progress contains all source triangles, but order differs. No duplicated full mesh export. No construction collision, work animations, physical simulation, real joinery, rigging or new vessel build command.

| Kind / LOD | Keel | Frames | Planking complete | Deck | Fittings / complete |
|---|---:|---:|---:|---:|---:|
| rowboat near | 36 | 1116 | 1728 | 1812 | 1884 |
| rowboat mid | 36 | 396 | 504 | 588 | 612 |
| ferry near | 36 | 1116 | 794 | 1226 | 1586 |
| ferry mid | 36 | 396 | 206 | 398 | 710 |

Repair uses deterministic per-triangle staining, fading to the original palette as condition approaches 1. Geometry, normals, UV and sockets unchanged; no physical damage, holes, structural repair, wear shader or monetary rules. Face-level discoloration may look patchy; real PBR/local masks and artist review required. Temporary geometry can be heavier than completed hull at some stages, especially ferry; not a runtime performance claim. Do not activate in the live boatBuild command or load all snapshots simultaneously.

## Reproduce
```sh
node data/art-manifest/marine10-check.mjs
node data/art-manifest/marine10-export.mjs /tmp/tf-marine10
node data/art-manifest/marine10-preview.mjs /tmp/tf-marine10.svg
```
28 self-contained generated-on-demand glTF packages (20 stage samples, 8 cosmetic wear samples), 3,273,600 decoded buffer bytes before JSON/base64. Exact fetched source and audit run in V8 using Node assert/import/console adapters: 1,035,613 numerical checks PASS, mostly per-component buffer/color comparisons. Tests cover partition once per triangle, exact complete mesh, finite attributes at 21 progress points per stage/LOD, monotonic restoration, preserved geometry/socket and float roundtrip. Not independent game tests. Node CLI, validator, WebGL, Godot, device, actual work animation or visual approval not run. Actual CPU geometry and color projection docs/art/marine10-construction-preview.svg, independently framed panels, simplified light; not a native or live game screenshot. Not visually inspected in browser here. Preview generated from near rowboat source, includes 65% planking study and fully worn/restored appearance.

## Registry intake
2026-12-09 | ART ChatGPT | MARINE-10 continued #858: six construction states, temporary keel/frame, original source partition, cosmetic repair, 28 generated exports, actual geometry preview. 1035613 V8 numerical checks PASS. HOOKS none. Suggestions: P0 LEAD/WORLD split/rebase, verify actual rowboat/ferry integration from MARINE-08 before exposing construction; P0 no change to current 8-plank build recipe or save format without ITEMS/WORLD agreement; P1 replace temporary geometry with coherent final structural model after real renders and workshop cradle fit, add authored local wear PBR and work-tool contact clips; P1 package lightweight preview state and defer new construction gameplay pending design. LEAD append intake once, no concurrent HANDOFF overwrite. No main merge/deploy.

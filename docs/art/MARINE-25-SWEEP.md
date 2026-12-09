# MARINE-25 — moving collar and full-craft oar envelope review
Continues #899 from b9f28512c16e258d0b28a14e94c1a58fb371d01e. Initially mergeable true, draft, not merged. No main, runtime integration, authoritative slots, original oar animation or deployment changed.

## Candidate and conservative test
Optional marine25Bearing appends 84 triangles to existing 96-triangle mid oar, a split 300-degree collar with 10 arc subdivisions, outer radius .044m, inner .034m, half width .024m, same local pivot. Source oar vertices/socket object preserved. Explicit bearing-iron tag. The collar is aligned with the oar local frame, so it would move with the existing oar transform if integrated. It is NOT a complete hinged bearing or load-bearing connection to the MARINE-24 static socket; deliberately not injected into view/lab because it fails full-craft review. Polygon inner bore radius >.029m in this source. No hand contact.

marine25Envelope checks the entire MARINE-24 candidate body, all tagged source triangles, against circumscribed radial zones of the existing mid oar (shaft, handle, blade and optional collar). Per-triangle bounding sphere broad phase, exact clipping to axial slabs, minimum projected triangle-axis distance in slab minus radial envelope. Collar slab padded .001m each side; containment test covers clipped vertices. Conservative radial envelope can reject nonintersecting actual meshes; intersection of envelope is NOT proof of actual triangle-to-triangle collision. Checks discrete states, not continuous swept volume, no solid containment guarantee or crew/water/other oar collision. Reported clearance capped at +.01m. Full-motion offline review requires both LODs and both sides to pass every sampled phase, reports first failure and rejected tags; no runtime hook.

## Results
Exact fetched sources and regression test executed in V8 with Node assert/import adapters; 4461 assertions PASS (including deliberately retained rejection cases). 1464 matched pose/LOD/side/effort samples: 2 vessel types x 2 LODs x 2 sides x 3 efforts (0/.5/1) x 61 phases; each tested with and without collar, 2928 envelope evaluations in matrix. Separate review gate rejects complete full-effort motion in both craft. 
| Craft | LOD | Shaft only accepted | With collar accepted | Total |
|---|---|---:|---:|---:|
| rowboat | near | 348 | 132 | 366 |
| rowboat | mid | 348 | 132 | 366 |
| ferry | near | 217 | 217 | 366 |
| ferry | mid | 217 | 217 | 366 |
Total shaft-only 1130/1464; collar 698/1464. All 4 cases have rejected phases. Rowboat shaft-only possible contact with seat (18 samples), hull/rim (6 each), each LOD; collar hull/rim 230 each, seat 18. Ferry shaft/collar possible contact with deck 82, hull 78, rail 61 each LOD. Counts overlap. Earlier MARINE-24 socket-only positives are not contradicted; broader test finds other body parts. At full effort, right side, 61 phases: rowboat shaft 53, collar 44; ferry shaft and collar 17. docs/art/marine25-sweep-diagnostic.svg generated from actual audit, not a game render. 
Exploratory direction grid on both LODs (right oar, shaft only; y = -.75,-.55,-.35,-.15,0,.15,.3,.45,.6; z = -.5,-.35,-.2,0,.2,.35,.5; x positive normalized): some negative-Y orientations clear, none with y>=0 on tested grid. No alternative complete compact motion validated; do not substitute a permanently submerged stroke or claim impossible everywhere from this finite grid. Pivot/rail/seat geometry and a proper rotating open bearing need joint redesign. Do not move authoritative slots without WORLD agreement.

## Next
P0 exact transformed triangle/triangle narrow phase for conservative rejects; validate whole hull, both oars, actual insertion and clearance at dense phases. P0 WORLD/ART review pivot height, ferry rail interruption and rowboat rim/seat around shaft, coordinate canonical seats and animation. P0 actual browser build/render gate remains open; hardware/character and full physical device tests unavailable. Optional collar remains unintegrated, no FPS/visual improvement claim. Run node data/art-manifest/marine25-check.mjs (CLI not run here). LEAD append once; no merge/deploy.

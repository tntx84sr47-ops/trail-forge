# MARINE-24 — forged hardware candidate and socket-only clearance
Continues #899 from 2f4518171b8b7b93bd4d4613a55cdbf11ad26ca4. Initially mergeable true, draft, not merged. No main, runtime hook, deployment, gameplay, or authoritative socket changes.

## Candidate
Optional marine24Hardware replaces only legacy rowlock and cleat triangles, leaving original hull, deck, rails, ribs and slots byte-equivalent. Chamfered metal mounting shoe and turned low-profile swivel socket; no actual moving U-shaped bearing insert yet. The shaft deliberately clears the static socket rather than physically resting on it. Four ferry cleats each have separate chamfered timber pad, tapered forged pedestal and horn with reduced radial segments in mid LOD. Explicit -iron tags replace fragile alternating-box material classification for new hardware; old default unchanged. No new texture maps/material groups. No load-bearing engineering or historical authenticity claim. Full cleat/rope, socket/hull mount, rail and oar sweep collision, hand grasp and horse/cart fit still unverified. Cleat max height .476m vs old .4725m; no claim exact fitting bounds.

## Evidence
Exact fetched source and test executed in V8 with Node import/assert adapters. 52,064 assertions PASS; 9,640 sampled socket/shaft positions (two craft x two LODs x two sides x five efforts x 241 phases). Exact triangle distance projected orthogonal to infinite shaft axis, conservative for local socket within straight shaft segment; subtract .029m shaft radius. Smallest measured clearance 5.167mm rowboat, 1.674mm ferry, both LODs. Positive at sampled states ONLY; margin is small, no continuous sweep guarantee, no actual shaft mesh/rig motion/body collision or dynamic bearing support test. Maximum axial reach .1021m within straight shaft. No clearance claims against deck/rails/crew. 
| Mesh | Before tris | After tris | Before indexed bytes (smooth PBR) | After |
|---|---:|---:|---:|---:|
| rowboat near | 1884 | 1972 | 175592 | 186616 |
| rowboat mid | 612 | 700 | 57816 | 68584 |
| ferry near | 1610 | 2306 | 166588 | 259468 |
| ferry mid | 734 | 1078 | 86068 | 131524 |
| oar mid | 96 | 96 | 17088 | 17088 |
| Total | 4936 | 6152 | 503152 | 663280 |

+1216 tris and 160128 bytes vs smooth MARINE-23 (+31.8% bytes), still 168000 bytes below unsmoothed MARINE-20 (831280). Maximum nominal groups unchanged nine incl oar; no FPS or measured GPU claim. Ferry near hardware cost significant; review before enabling. Actual matched close-up polygon projection docs/art/marine24-hardware-preview.svg from old/new source triangles (approximate painter order, diffuse shade, pivot marker, no PBR/real screenshot or browser inspection). Optional independent checkbox in DEV marine20 lab, PBR modes only, defaults unchecked; diagnostics record hardware state. JS lab body parsed in V8 after import removal. No actual browser/Node CLI/build/shader/CI/native/Apple results. Run node data/art-manifest/marine24-check.mjs on checkout.

## Next
P0 complete pivoting bearing insert synchronized with oar transform; test full swept mesh vs rail, body and socket; use full-scale contact/clearance and real screenshots rather than assuming small static margin is enough. P0 actual MARINE-21 gate on accessible Three.js/WebGL checkout; inspect both material and geometric improvements. P0 reduce mid fitting cost further if measured performance fails. P1 deck joinery and silhouette refinement after visual review. Keep occupant guard. LEAD append once; no merge/deploy.

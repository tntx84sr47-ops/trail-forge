# M3.8 tranche 29 — M1d water/terrain LOD risk and bounded review fallback
Parent #929 at 445e1870823e726574fe0f24397e07dde057f9fa. WORLD #906 merge 939c391d9763337245ef592cca4b5871f2644520, world.gd blob 944aa8190461e4a8ff09756ba145f922684d343e. QA E/F #880/#881 have no returned native candidate result at inspection. No engine changes.

## Actual finding
The previous staging mesh is clipped to the source 2m terrain. WORLD's live _chunk_mesh uses 50-cell chunks with steps 1/5/25 (2/10/50m). The coarse triangles can bridge narrow channels and hide water. Reconstructed the exact diagonal and Float32 height samples from pinned M1d, then tested each LOD independently at unique Float32 water vertices and triangle centroids (30,009 total samples per level; 90,027 clearance evaluations). Positive clearance is water mesh Y minus terrain triangle Y, including the existing .03m review bias. Not a live camera LOD simulation or continuous triangle-intersection proof.

| Surface | Samples | Step 1 hidden | Step 5 hidden | Step 25 hidden |
|---|---:|---:|---:|---:|
| Lake | 14,542 | 0 | 647 | 1,733 |
| Rivers | 15,467 | 0 | 11,342 | 15,049 |

At step 1, minimum sampled clearance ~.07999m. At step 25, worst river clearance -4.38853m; 97.30% sampled river positions below coarse terrain. These percentages are sample counts, NOT hidden surface area or observed native screenshot coverage. At actual export ford (248.34,-43.78), terrain triangles 3.21143 / 3.26787 / 5.21342m at steps 1/5/25. Do not confuse ford with bench camera position. Eight canonical summary assertions passed; seven review-plan assertions passed in V8.

## Reversible conservative review option
For water-only matched frames, use existing WORLD --nolod option identically on baseline/static/dynamic/restored runs if WORLD approves the diagnostic cost. Alternatively the supplied risk-chunk plan identifies 14 of 25 chunks with sampled clearance below .03m at either coarse tier; pin these to step 1 only in an approved isolated review. Do not replace collision or raise water. The all-medium hypothetical cost increases from 5,000 to 72,200 triangles (+67,200); all-far from 200 to 70,088 (+69,888). This is NOT a good default mobile solution. Pinning may create mismatched LOD boundaries; no production use or exact seam guarantee. The plan is a machine-readable proposal, no host hook installed.

## Production direction
WORLD/PERF should reuse existing M3.8 adaptive seam-tile terrain work, refine only protected water corridors and shorelines, ensure edge continuity, and measure actual camera-dependent cost. Preserve source heights, collision, hydrology, and wet/dry classification. Compare matched images at near/far, ford, lake edge and confluences with the same terrain policy for baseline/candidate. Do not hide regression by changing terrain only in candidate. QA F record visible defects and actual backend. No additional independent QA framework. 

## Blockers and intake
Native Godot/Metal unavailable on ART side; no actual candidate frame or live LOD measurement. Canonical clearance calculations performed in V8 with import adapters. No WD-4 approval, main/runtime edits or deploy. LEAD append intake once; WORLD owns all terrain runtime changes. 

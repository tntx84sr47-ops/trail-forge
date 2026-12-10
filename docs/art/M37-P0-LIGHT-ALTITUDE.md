# REAL-1 P0 — altitude-independent directional lighting
Main 59eb985af04fd587bddc0b81c94599f779f648b7; sky.ts f7eb27bf9d1c2ac9dc6b7b913d1ebda2e77248cf. Existing sun/moon X/Z are relative to player, Y is absolute world height, so elevation changes alter light direction and may put the light below the player. This defect transfers directly to the owner's proposed rocky/elevated realistic route. No new lighting system, terrain/route or QA-D ownership.

## Independent LEAD-only candidate (not applied)
Two expressions in existing sky.update:
```diff
-      sun.position.set(cameraPos.x + sx, Math.max(8, sy), cameraPos.z + sz);
+      sun.position.set(cameraPos.x + sx, cameraPos.y + Math.max(8, sy), cameraPos.z + sz);
-      sun.position.y += (moonY - sun.position.y) * nightK;
+      sun.position.y += (cameraPos.y + moonY - sun.position.y) * nightK;
```
Preserve original orbit at world Y=0; translate vertically with the existing target exactly as X/Z already do. Changes light/visible disc/shaft positions relative to original at nonzero height. No new resources or passes. This is separate from #1028, #1029, #1033; do not amend their pinned commits. Artistic direction, twilight rate and actual caster workload still require review.

## Actual Three CPU evidence
Pinned Golden metadata d28b8cad21229e87efb2e105cddf26d620e64cb3 and height grid 3cb0be5ad53dcec208b1960348be7dab486a920e, decoded 63001 little-endian uint16 to Float32 heights. Actual grid range -0.65001136 to 26.49779510m; highest exported vertex (-82,26.49779510,-278). Pinned upstream Three r187 core 0ee9b6d588348c3177b91d6093cfe8b167778db8, real DirectionalLight and Vector3, exact existing pose block and two replacements, only sunMesh holder/scale stub and TS number annotations removed from smooth helper. Every minute over day for five positions: 7200 old/new pose states. Direction compared with same time at origin, old maximum angular deviation and below-horizontal state counts:
| Position | Y | Old max deviation | Old below-horizontal /1440 | Candidate below-horizontal |
|---|---:|---:|---:|---:|
| Camp |10.74|16.3543°|0|0|
| River |5|6.1457°|0|0|
| Market |5.68|7.0507°|0|0|
| Highest exported vertex |26.4978|74.7581°|46|0|
| Synthetic mountain (not an existing location) |150|151.6729°|834|0|
Candidate cross-product direction difference <=9.90e-16 across sampled positions; minimum candidate elevation 5.48907°. Original minimum at highest vertex -12.793°; at synthetic 150m -85.006°. This measures light vector relative to horizontal, not actual local terrain occlusion or visible sky. No claim highest vertex is playable.

Second actual Three CPU replay combines two Y replacements, exact #1029 uniform assignment and exact #1033 four-line depth hook: 7200/7200 target centers and 43200/43200 six ±10m points inside shadow frustum; direction alignment cross product <=2.791e-16, min elevation5.48907°, max far241.5m, near min.5m, max depth89.5m. Not combined full sky shader or game execution. Previously measured shadow occupancy is for uncorrected altitude pose; cannot reuse as combined cost acceptance.
 
## Owner handoff
LEAD review independent altitude patch before final combined shadow/glint acceptance, especially new elevated landscape; #1028/#1029/#1033 remain open DRAFT/unmerged/mergeable at inspection. No fourth PR or runtime change this cycle, no full build, WebGL, Godot, Apple or visual acceptance. No competing sky/terrain/benchmark system, no main/CI/deploy. Keep P1/P2 parked and native P0 blocked until actual host. Better: consistent relative coordinates, simpler: two existing expressions, faster: same private route at valley/elevated view, dawn/day/dusk/night and actual shadow cost, not new test framework.

## Selective integration delivery — draft #1041
Current base 2ee77438a1297afbc0b66291e5c954e6ae73aebf, sky.ts original blob f7eb27bf9d1c2ac9dc6b7b913d1ebda2e77248cf unchanged. Applied exact two prior expressions in isolated review/m37-p0-light-altitude-20261209, head 6b36e265b98eeb303da4979b2882abf6041754b7, blob 122090d5ad8e6c4caee9621d925ac98261cfecac. Git compare and fetched file confirm one commit, one file, +2/-2, exact expected source. Draft PR https://github.com/tntx84sr47-ops/trail-forge/pull/1041 open and unmerged. #1028/#1029/#1033 checked open draft unchanged; no forced updates, no combined branch or integration into main. Prior actual Three CPU evidence retained, not rerun; no new rendering, build, typecheck, hardware or native evidence.
LEAD now has four independent exact candidates; recommend acceptance on one pinned private realistic route, valley/elevated, day/dusk/night, with QA-D/PERF cost checks for restored shadows. Do not treat altitude fix as cost-neutral, and do not activate shadow correction without approval. P0-2 blocked on actual Godot runner; optional work remains PARKED. No main/CI/merge/deploy/dispatch. No more proxy testing absent actual integration evidence; preserve these review refs and resume at first concrete failure.

# MARINE-26 — actual triangle contacts and lifted pivot design study
Continues #899 from 70d4d2670317f6bcbbaa5e8d3d9eba0b03ea6abc. Initially mergeable true, draft/not merged. No main, authority, runtime, original body/socket/animation changes or deployment.

## Narrow phase
marine26Exact transforms actual mid oar (96 tris) or oar+collar (180 tris) using shortest-arc quaternion equivalent to renderer's setFromUnitVectors(-Y,direction); body is MARINE-24 actual candidate near/mid. AABB broad phase followed by triangle separating-axis checks including in-plane edge normals for coplanar triangles; 1e-9m tolerance, nondegenerate source triangles. Detects discrete surface contact, including touching, not exact solid containment, continuous motion or physical forces. No crew, other oar, water or world collisions. 5 known fixtures in both orders and direction rotation checks. Not a production collision system.

| Craft | LOD | Shaft envelope clear | Shaft triangle clear | Collar envelope clear | Collar triangle clear |
|---|---|---:|---:|---:|---:|
| rowboat | near | 348 | 350 | 132 | 257 |
| rowboat | mid | 348 | 350 | 132 | 257 |
| ferry | near | 217 | 278 | 217 | 278 |
| ferry | mid | 217 | 278 | 217 | 278 |

366 sampled states each row/variant. Total 2928 baseline checks: 1256/1464 shaft clear, 1070/1464 collar clear; 2,388,901 candidate triangle pairs tested after AABB. No sampled envelope false negatives. Actual contact with rowboat seats/rim/hull and ferry deck/hull. No exact rail contact at baseline samples despite envelope warnings; don't remove rails unnecessarily. Not proof of all continuous phases.

## Lift search and result
Coarse search with shaft-only at lifts 0/.06/.12/.18/.24m (372 states each per kind); rowboat clear 356/364/372/372/372, ferry 284/372/372/372/280. Ferry .24m introduced actual rail contacts. Dense collar comparison 2420 states per kind per tested lift .06/.12/.18; rowboat .06 gave 2380/2420, .12 and .18 all clear, ferry all three lifts clear. Select smallest tested passing candidate: +.12m rowboat, +.06m ferry. This is not global minimum. marine26LiftedBody copies original sockets and raises both oar pivots and static socket geometry; marine26LiftedPose moves pivot/grip/blade together, preserves direction, 1.4m blade-tip lever and recomputes immersion. **Raised sockets are not attached to hull by supporting risers**; clearance result is conditional on this missing geometry. No actual bearing load connection. Hand target rises same amount, not yet tested on hero/NPC; support/clearance and animation review required. Full effort blade tip min/max Y rowboat -.249937/.709490m, ferry -.309937/.649490m (original -.369937/.589490m); changed water immersion, not validated propulsion. No permanent gameplay or authoritative pivot edit.

Final test marine26-check.mjs executed in V8 using exact fetched modules and Node import/assert adapters: 20,394 assertions PASS. Selected lifted collar candidates 4840/4840 discrete states without body triangle surface contact: two craft x two LODs x two sides x five efforts x 121 phases. 1210 each craft/LOD. No supporting riser, containment, continuous sweep, skinned arm/hand, full real-time collision or visual approval. Actual calculated phase comparison docs/art/marine26-lift-diagnostic.svg (full effort right oar, 61 samples); rowboat 46->61, ferry 17->61 both LODs. Not a game render. Node CLI, actual WebGL, CI, Apple not run. 

## Next
P0 construct structurally connected static mount/riser around shaft, redo exact and conservative sweeps, continuous interpolation margins; retain narrow phase only as offline tool. P0 coordinate WORLD/ART actual pivot proposal and hand IK/seat height, repeat contact checks from MARINE-11, immersion and water feedback; no authority change until approved. P0 actual MARINE-21 render gate. P1 deck/silhouette refinement after this blocker. LEAD append once. No merge/deploy.

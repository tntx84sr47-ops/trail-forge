# M3.6 — portable equipment / armor, tranche 1
Status: implemented source + numerical checks on six torso variants; NOT visual acceptance, native import, or completed M3.6.
Base: main d7905ad0617fdc2ca425c73530a8fb3f30667db1 at branch creation. Dependency: art/hero-portable-gltf-20261208, data/art-manifest/hero-portable-complete-body.gltf, blob c343cb865887a248614cc2e1e235a1938fbd779b. This dependency is not assumed merged. Do not duplicate previous web equipment branches or introduce new gameplay item IDs.
## Deliverable
- m36-portable-equipment.mjs: builds a new skinned torso mesh on the existing 44-joint skin. Fits vertices to actual clothed garment via radial triangle intersection and barycentric weight interpolation. Quilted padded sections, belt, lamellar and composite fields; PBR material factors for textile/leather/iron; distinct close and mid tessellation. Original hero, skeleton, rest transforms, inverse bind matrices and all 4 animation clips remain unchanged. No engine-specific code.
- m36-portable-check.mjs: reproducible generation and final encoded accessor checks; optional export. From repo root after checking out the portable hero dependency:
  node data/art-manifest/m36-portable-check.mjs data/art-manifest/hero-portable-complete-body.gltf /tmp/m36-equipment
  Output six full-body glTF previews (one per combination), NOT six concurrent meshes for a single actor. Production importer should extract the M36_Equipment_* node, bind to the shared rig and retain exactly one active variant. Do not load all preview bodies into production.
- m36-portable-audit.json: measurements from actually executing the generator and binary assertions on the fetched dependency. The CLI filesystem path has not been run; the functions inside it were executed independently. No native validator or render.
## Geometry budgets (added mesh only)
| family | near triangles | mid triangles | materials |
| --- | ---: | ---: | ---: |
| Quilt | 3360 | 768 | 2 |
| Lamellar | 5712 | 1504 | 3 |
| Composite | 4092 | 1104 | 3 |
Total hero with existing body/head/eyes/hair, draw calls and actual frame cost must be measured by WORLD. Mid reduces equipment triangles by 73–77%. Not a performance claim.
## Quality and remaining work
Torso pilot only. The fit clearance is 7 mm minimum at sampled radial vertices, not a proof of collision-free triangles or animated poses. Panels are open surfaces, no true thickness, shoulder harness, buckles, rivets, textured weave, stitched normal maps or damage states. Add art-authored edge thickness and proper layering, belt closure, shoulder coverage, and normal/roughness texture atlas after close render review. Do not call this chainmail (not implemented). Complete helmet/head/hair fit, articulated arms/gloves, leg armor/boots, bag and held/stowed equipment using the same skeleton and existing item catalog. Fit teenage hero and all supported age/body variants independently; do not scale adult armor blindly. Verify actual grip with COMBAT timeline. All stats, recipe, tier, repair and item authority stay with ITEMS/LEAD. Three names are visual-only, not confirmed tier mappings.
## Acceptance gate
1. LEAD reviews #818/#826 and pins portable rig. Import generated files in Godot with WORLD, inspect single skeleton, no duplicate joints, scale and front orientation. Confirm correct L/R and rest transform; verify materials in Metal and web preview, no renderer fallback.
2. Capture identical camera/light/pose for base and all armor variants, front/back/side/close-up, 956x440, 844x390 and MacBook M2. Look for open panel edges, underarm gaps, unnatural silhouettes, clipping and plate overlap. Record issues rather than grading from triangle counts.
3. Inspect idle, walk, run, grip; next include crouch, mount, slopes, gathering and M2 action interruption. Check belt/torso/arm intersections across full animation cycle; use per-pose mesh intersection tests before asserting clearance.
4. Bind equip/remove to actual equipped slots with LEAD/ITEMS, no changes to gameplay from ART. Compare device p95/memory with no armor and 1/5/10 armored actors; keep only active LOD and avoid repeated rebuilds. Define distant proxy after actual screen coverage review.
5. M3.6 cannot close until remaining slots and art materials are integrated and accepted in Golden Scene. M3.7 light and M3.8 visual acceptance are downstream.
## Suggestions (registry)
1) P0 LEAD/WORLD: lock the portable rig dependency and test one shared skin in Godot before scaling assets.
2) P0 ART: replace open plate surfaces with authored thickness and shoulder attachments; establish texture atlas with real roughness/normal detail, then expand to five equipment slots.
3) P0 ART/COMBAT: build pose sweep intersection QA against hero and held/stowed tools; animation and combat authority unchanged.
4) P1 WORLD: identical-camera near/mid visual comparisons and real iPhone/M2 frame-time tests, not polygon-count-based quality claims.
5) P1 ITEMS/ART: map only approved catalog IDs and age-appropriate garment variants; no new stats or balance changes.

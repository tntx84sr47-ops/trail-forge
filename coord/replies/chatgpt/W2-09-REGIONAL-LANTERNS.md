# W2-09 GOLDEN-WORLD — regional lantern intake
Parent #375, #1077, #1081, #181. Claim #375 comment 7576815536.
Baseline 04ff9e60164ead1e5c5951844a7e3ddae24e721e.
ART candidate d7604e023f4f4519331a6c2d4c5b1e4981ed52e2, file blob 47428220e2d5e98324268a3cf31c91ec453146e7.
Only new ART file and this handoff. No main changes. Existing W1 retains route/access/warehouse review proposals; WORLD retains geometry/placement; LEAD owns live dispatch.

## LEAD hook (proposed, NOT applied)
At existing client/src/render/world2/lantern-art-live.ts baseline blob 30f6ecd1acf1f046bc66b6fd52041656b787e316:
- Import createLakeArtLantern, createForestArtLantern, createMeadowArtLantern from ../gfx/regional-lantern-view.
- At existing creation dispatch, retain ridge and lighthouse branches; route lake/forest/meadow to matching factory, keep existing createLantern fallback.
- Do not modify LANTERN_MODEL, quest flags, BUILD_M/DROP_M, save state, light quality policy, collisions or native model.
- Existing base createLantern keeps original crystal material, state/update/radius/disposal. New shell uses two merged standard-material batches and reuses emissive crystal material on a cylindrical glass proxy. Original instanced meshes hidden, original geometry disposed by existing owner; replacement glass and shell disposed by wrapper. Runtime shell triangle guard 2000 and original fallback on merge failure. This is a design limit, not measured draw calls or renderer evidence.
- Lake uses a mooring post and copper cage; forest a split trunk/root hanger; meadow a dry-stone post with forged cage. The glass is an opaque emissive material proxy, not physically transmissive glass. No textures, GPU shadow claims or visual quality approval.

## Real acceptance (blocked until private host)
W2-01/LEAD: authorize one disposable checkout with pinned full candidate and existing test dependencies, no public deploy, synthetic save. Extend existing tests/e2e/lead-lantern-art.spec.ts rather than create a second harness. Existing test checks only lake, cold/lit counter and screenshots; it cannot prove three new factories. Verify actual shell exists and fallback was not silently triggered. Capture each site (lake/forest/meadow), on/off and fixed normal cam plus __tf.camAt, actual ground placement, same clock/quality/resolution (956x440) and matching camera. Capture walk at distance and close-up; compare with current baseline and ridge. Record actual renderer stats, no new point-light policy, budget <=3 visible mesh draws per lamp before extra passes and <=2k triangles, correct emissive progression/quest state, no collision changes. Include beyond DROP_M/re-entry and flag persistence across save/load in existing acceptance. Verify no NaNs, errors, fallback or leaks. Include lower quality (glow only) and High/Ultra existing light integration. Use existing E2E helper; run project tsc and existing lantern/dungeon/Golden route tests on the same pinned candidate. Phone/Mac/Godot not claimed.
Actual route remains camp -> forest -> lake/ford -> market -> stable, plus dungeon approach; WORLD and existing W1 must supply accepted geometry and path proof. No second geographic layout or duplicate NPC economy. Agent04 performance receipt and QA-F real frames required.

## Receipt and next
Commits 2dd400ed95ff2eedd10f151574599c110e04119c (author three factories) and d7604e023f4f4519331a6c2d4c5b1e4981ed52e2 (source placement refinements). Source fetched from GitHub; no TypeScript build, Three runtime, E2E, renderer, native or phone test executed in this chat. No integration or merge/deploy. Possible fallback masks failed mesh merge unless inspected in real test; no art visual signoff. Next: LEAD applies only hook and runs actual acceptance, then W2-09 reviews matched screenshots/route with QA-F. Rollback is reverting the new dispatch import/branch, existing factory and quest flags remain authoritative.
Suggestions #363: prioritize night readability at walking distance, avoid increasing scene draw budget; after actual capture, improve material wear with per-vertex color rather than new textures if required. Do not add another proxy report in lieu of actual host execution.

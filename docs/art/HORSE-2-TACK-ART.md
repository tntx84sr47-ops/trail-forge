# REPLY HORSE-2 — equipment art, stage 1

Base: 572c84ff7a8678b19126779566abc0655b285067 (main, 2026-12-08).
Files: client/src/render/gfx/horse-tack-art.ts, client/src/labs/horse-tack.ts, this brief.
HOOKS: LEAD to add the following three lines in client/src/entry.ts before its final main fallback:
```ts
} else if (new URLSearchParams(location.search).get('horsetacklab') === '1') {
  const { mountHorseTackLab } = await import('./labs/horse-tack');
  mountHorseTackLab();
```
Tests: verifyHorseTackArt() implemented in the lab. TypeScript, Vitest, browser and physical-device tests NOT run in this connector-only session.

## Deliverable

Procedural fitted mesh art for all 23 IDs in data/horse-gear.json, not 23 unrelated models.
Each slot derives its silhouette and palette from Work / Trail / Parade. The absent Parade saddlebag is deliberately not invented. Legacy item IDs are resolved through the canonical catalogue; wrong-slot and unknown IDs disappear rather than changing gameplay.

- Saddle: curved seat, pommel, raised cantle, leather skirts and hardware; work / trail have a horn, parade has a lower profile.
- Stirrups: leather suspension, shaped foot loop and tread, differentiated wood/iron/brass palette.
- Shoes: open curved metal rims fitted to the four animated hoof anchors; trail has studs.
- Bridle: muzzle and crown bands, cheek straps and bit rings on the animated head.
- Blanket: curved drape with a contrasting hem, extended festival cloth.
- Bags: two shaped canvas or leather bags, flap, strap, buckle and a rear roll.
- Barding: side panels and curved drape, with trail plates.
- Head: plume / champron / festival crest on the moving head.

Art is original, not a copy of BDO/RDR2 assets. Those games are the target for visual readability, believable construction and personalisation.

## Rendering contract

Procedural rig coordinates were read from createHorseMesh in client/src/actors/fauna.ts (+X forward, Y up, body at y≈1.3, head parent local origin at 1.12/2.05/0, four leg pivots). The new tack is grouped into body, head, and four foot anchors. Build only on an equipped-id change; no per-frame mesh allocation after the key matches. All six anchors share one opaque vertex-color material. No textures, external downloads or new gameplay effects. Design budget: at most 2,400 additional triangles for every legal mix, at most six added draw meshes per equipped horse (shadow draws are additional). The lab computes actual counts and verifies attribute sizes, finite vertices/normals and canonical coverage. It verifies the upper bound on arbitrary combinations by summing the worst item in each slot.

## Lab acceptance

The isolated route is now wired in this PR: ?horsetacklab=1. Bare / Work / Trail / Parade, Rotate, Pose controls.
At 956×440 take side, front-quarter, rear-quarter shots of each set; capture daylight readability and head/leg motion. Inspect straps against the horse body, saddle and blanket overlap, hoof placement and no floating gear. Report window.__tfHorseTackLab including verification.failures, triangles, calls. Target: zero check failures; measure phone frame time separately in the actual world. No automatic claim that a passing geometry check makes the art AAA.

## Production integration (WORLD + ITEMS + LEAD review)

Current main correction (2026-12-08): fauna.ts requests the GLB at short distances, but glb-fauna.ts deliberately excludes horse from MODELS, so the procedural horse is the active path at all distances. Do not re-enable the untextured Horse.glb without silhouette review, authored local attachment transforms/bones and a separate deformation validation. Do not attach this stage's procedural coordinates to the GLB without that fit pass.

When a canonical explicit worn-slot selection is available, map it to TackLook and call setHorseTackArt only on the appropriate procedural rig. Existing fixed tack meshes must be hidden for new-art mode before batching, otherwise they double up. Wild horses and foals must have no tack. Do not infer equipment from tamed status alone. Existing legacy pack/blanket records remain untouched, and broken items stay visible; a future wear tint may represent condition without changing stats. Maintain baseline appearance if the new renderer is disabled. Verify with WORLD's batchRig and max five horses around a stable; reduce distant gear to body-only / hide tiny details as necessary before enabling the feature on phones.

## Suggestions

1. Stage 2: actual Horse.glb anatomy and rig inspection; attach stirrups and reins to the correct animated nodes, fit a saddle to different body builds, introduce separate leather/metal roughness only where the close-up budget permits.
2. Stage 3: three mane lengths, braided mane, tail styles, brush-responsive dirt, wetness and grade/condition visual variation; preserve horse identity and accessibility.
3. Stage 4: integrate the stable equipment preview, individual slot inspection and a neutral comparison camera; no need to purchase gear just to see how it looks.
4. Stage 5: verify physical device with five horses, sun shadows, stable props, rider and vegetation; preserve the global frame-time and draw-call cap. Add a distance tier rather than sacrificing the nearby horse silhouette.

## Follow-up: anatomy, finish and movement (owner 2026-12-08)

Base remains 572c84ff; latest main inspected at 4e5e2e82. Candidate files: horse-anatomy.ts, horse-finish.ts, horse-motion.ts, labs/horse-life-art.ts. HOOKS: two small isolated route branches in entry.ts (horsetacklab and horselifelab); neither starts production/network/autosave. HANDOFF is append-only, preserve concurrent lines from main on rebase.

`?horselifelab=1`: compare three adult proportions and a foal, eight coats, four hair styles, four markings, mud/brush, rain/dry, five speed states, turning, orbit, slow motion. The lab includes geometry/hoof sole/colour coverage and finite gait checks, plus real Horse.glb metadata inspection at runtime. Check `window.__tfHorseLifeArtLab` or Copy report. No claim that GLB fit or animation tracks were inspected in this session: its binary was not accessible through connector. The existing procedural rig remains untouched; tack and new rig are separate previews until attachment transforms are calibrated. The new rig is not yet batched; report actual draw calls before considering live integration. Stance targets are local-plane approximations, not world terrain IK or a guarantee against sliding. No animation or gameplay hook to main, no save edits.

Tests: authored in lab, not run. Container cannot resolve GitHub and has no installed Three.js repository dependencies. LEAD: run client tsc, open both labs at 956x440, verify logs and all presets, measure real iPhone and M2; use screenshots and a five-horse stable scene before acceptance. Run `npm run suggestions` after merging the three HANDOFF lines into current main. Do not mark the three blocks done in the board before QA/merge.

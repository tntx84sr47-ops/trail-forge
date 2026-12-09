# ART-09p — matched hero portrait evidence
Continuation of ART-09n/o, stacked on art/hero-eyelid-finish-20261209. No M3 Godot, equipment, animation or gameplay owner files changed.

## What changed
Skin A/B mode freezes locomotion, body, facial clock and garment sync. Both halves render the same candidate scene with the same camera, pose, light and equal viewport widths. Left uses the existing fallback material; right uses the authored UV atlas preset (including its existing vertex-colour, normal-strength and roughness adjustments). This measures the whole preset, NOT isolated albedo. Restores atlas with try/finally. Loading/failed atlas cannot be exported as evidence. Export adds embedded labels, visual age, camera yaw and surface setting from the completed frame. Enter/exit restores previous atlas, mode and pause state. No new textures or mesh assets.

## Validation
12 static source-contract checks passed (freeze four update paths, same scene/restore, ready gate, equal viewport, save gate, post-render metadata, PNG labels, restore state, stale camera gate). These are not TypeScript, browser, GPU or device tests. No actual before/after screenshot captured. No production activation. Existing PR #888 remains independent; review this stacked branch after it.

## Acceptance checklist / HANDOFF for LEAD and QA
- P0: compile client, open existing hero vertical lab, select Skin A/B; wait for ready. Save front, 30°, 60°, profile at matched adult age 25, then repeat at visual ages 14 and 42. Verify actual age in PNG.
- P0: inspect atlas orientation, eyelid/lip/ear alignment, neck and hands seam, brow duplication, harsh lighting, alpha/occlusion issues. Capture same view with Surface old/new separately. No promotion without actual captures.
- P1: source compatible authored roughness and normal maps; verify licensing, UV correspondence and tangent orientation. Do not generate generic noise as a substitute.
- P1: match neck and hands to the selected authored complexion while preserving customization; obtain independent adolescent/older skin variants rather than assigning adult skin to all ages.
- P1: compare 1024 and 2048 with device memory, CPU/GPU frame time and real appearance; share evidence and provenance with M3 owner before native port. No second native pipeline.
- P1: add a separate matched light rig for outdoor overcast, golden hour and hard side light; do not change the baseline before comparison.
- Keep this handoff in the central register at LEAD integration; central coord/HANDOFF.md was not modified here (large shared file, concurrent authors).

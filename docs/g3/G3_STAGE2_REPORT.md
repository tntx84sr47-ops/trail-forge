# G3 Stage 2 — building material and placement code (integration candidate)
Base main: eb3b36a57934bfe5742e4fde8537bf6f19b1df4f. Stage 1 assets required. No shared, UI, FX, server, net, sky or main changes.

## Files
- `client/src/render/models.ts`: retains existing GLB and rock API; cached painted maps, height bump mapping, dominant-axis box projection, stable UID hash, vertex AO approximation, edge wear, north-facing moss tint.
- `client/src/world/builds.ts`: textured procedural construction shapes, foundation/frame stages, native scaffolds, cached ghost geometry and snap grid, placement/stage bounce, bounded dust batch, close-only shadows, cached ward ring. Preserves `BuildView`, `ghost`, `setGhost` and `sync` contracts.
- `scripts/height-to-normal.mjs`: dependency-free Node grayscale PNG decoder and periodic central-difference tangent-space RGB normal generator. `node scripts/height-to-normal.mjs` (or pass directory and strength). Outputs are optional; runtime uses height bump maps, no normal PNGs are bundled, to preserve disk budget.

## Verification actually performed
- `node --check scripts/height-to-normal.mjs`: PASS.
- Render all 9 height maps: PASS; RGB 1024x1024, unit-normal quantization error at most 0.00541.
- Flat-height normal and periodic derivative assertions: PASS.
- TypeScript `transpileModule(..., reportDiagnostics:true)`: syntax/transpile PASS for both TS files (NOT project typecheck).
- `git ls-remote https://github.com/tntx84sr47-ops/trail-forge.git HEAD`: fatal: Could not resolve host: github.com. GitHub connector reads current files, but no checkout/dependencies in container. Full tsc, vitest, browser GPU run and phone screenshots NOT run. No claim of green tests or performance improvement.

## Limits
Box UV, not blended triplanar. Vertex AO and edge tint are approximations; north moss is tint, not a separate decal mesh. Construction meshes are visual only and preserve definition bounds; collision and stage ownership remain in existing simulation. Native full buildings and village details in stage 3. Existing budget caps retained, but per-frame 150 calls / <=10% change not measured. Stage 1 trim/decal images not yet integrated. No screenshot claimed.

## Review update
Verified original builds/models/village/signpost blobs unchanged against the previous base. Added distinct bounded geometries for cabin, tent, furnace, campfire, cart and ward cabinet; ghost uses same geometry. Visual-only ghost edge raycast disabled. No common assets/loader.ts exists on this base.

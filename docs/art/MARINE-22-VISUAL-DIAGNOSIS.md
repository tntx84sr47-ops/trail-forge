# MARINE-22 — independent visual diagnosis (not game acceptance)
Continues #899 from 65976125079adf5d16c9d80f50f5908b3773f02b. At start GitHub reported mergeable true, draft/not merged; PR/push workflow runs and combined statuses empty. Actual Three.js lab remains unexecuted: local isolated environment cannot resolve github.com, no Three.js dependency installed. Chromium starts, but file navigation was blocked and an in-memory self-authored local HTML test explicitly returned no WebGL2 context. Do not report shader compilation, production build or device PASS.

## Actual rendered evidence
Independent CPU triangle rasterizer with depth buffer, backface culling, approximate diffuse/specular, texture sampling and local wetness mask. Local transcription of source mesh generator verified by FNV-1a over concatenated little-endian Float32 positions/normals/colors against pinned repository arrays: rowboat c9da79cd (1884 triangles), ferry b1eb4375 (1610 triangles). Source exact pin above; no oars, water, characters, full Three lighting, PBR BRDF, GPU or production scene. Maps downsampled from pinned actual source data: oak 16px, iron albedo 16px and normal/ORM 8px. This necessarily underrepresents full source texture detail. Material and wet mask formula reproduced locally; no claim of exact shader equivalence.
24 actual CPU PNGs (800x440): 2 hulls x 3 views x 4 variants, same fitted camera per comparison, full visible hull, no crop; 2 contact sheets inspected. Images delivered to user as local attachments, not committed to GitHub. 
Side-view changed pixel count and mean absolute RGB byte change on visible model:
| Hull | flat->oak pixels / mean | oak->iron pixels / mean | dry->wet pixels / mean |
|---|---|---|---|
| Rowboat | 102338 / 2.698 | 1222 / .448 | 56897 / 2.021 |
| Ferry | 77953 / 3.242 | 579 / .349 | 30433 / 1.349 |
Pixel differences confirm diagnostic variants change pixels, NOT visual quality or actual game shading. No performance claim.

## Artistic review: NOT APPROVED for final quality
1. Both hulls appear distinctly low-poly with abrupt shading bands and angular silhouette; need smooth hull normals (preserve deliberate plank boundaries and inner/outer separation) and assess silhouette refinement separately. New tangents must remain orthogonal to smoothed normals. Keep LOD and sockets stable, demonstrate matched actual comparison.
2. Rowlocks and ferry cleats remain blocky primitives; model recognizable forged fittings rather than just recolor boxes. Preserve oar pivot and passenger/animal/cart envelopes.
3. Deck and timber lack convincing edges, joinery and grain at diagnostic resolution. Full 128/64 source maps + real environment reflection/lighting must be examined before judging M3.4 texture quality. Avoid adding indiscriminate polygons or texture copies.
4. Wetness visible but subtle; real shader and water context required. Do not make waterline uniformly black. 
P0 LEAD/WORLD run actual MARINE-21 browser gate and existing build checks on accessible checkout; ART improve hull/fittings with matched renders and budget checks, full texture resolution and real shader. P0 occupant fit remains. No production hookup, merge, or deploy. No source geometry change in this tranche.

2026-12-09 | ART ChatGPT | MARINE-22 #899: 24 independent CPU captures, source hull Float32 fingerprints match, visible material differences but artistic gate not approved; actual WebGL unavailable, no CI/device evidence. HOOKS none. LEAD append once.

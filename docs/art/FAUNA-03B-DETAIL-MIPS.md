# FAUNA-03B — detail-prioritized atlas and bounded mip isolation
Base A pin 83a3d496685bf9bf91fe4aa25fe4665cc93added, PR #886. Additive only; existing A/FAUNA-02 files unchanged. Optional candidate, not native integration.

## Implementation
Connected charts retain source positions, weights, joints, normals, triangle order and A render vertex counts. Face regions receive up to 1.35x chart density weight, teeth 2x; boar mid tuned separately (1.65/1.5) after five trials. These weights are relative to a newly packed global scale, not guaranteed gains vs A. Rectangular max-rect free-space packing aligned to 8 pixels, 8-pixel gutters on both near and mid, unchanged 1024²/512² dimensions. CPU mip levels 0–3 generated with linear-light base color averaging, renormalized tangent normals and linear ORM averaging. Mixed owner mask checks all mip texels; whole-triangle UV bounding rectangle plus bilinear footprint verified to lie entirely inside its chart at each level. This proves isolation for the tested box-reduced atlas and ordinary bilinear/trilinear within 0–3, NOT arbitrary anisotropic filters, deeper mips, GPU importer regeneration or texture compression. Portable glTF still LINEAR without mip filtering; separate review manifest requires explicit maxLOD=3, no production consumer written. Bounded chain adds 32.8125% texels vs level 0 if loaded, estimated only; do not claim memory savings.

## Measured comparison against A
Seven interior samples per triangle, RGB absolute error in 8-bit sRGB code values against same procedural source field. Default summer/dark/silver seed variants only. 
| Species/tier | Face MAE A → B | Full surface MAE A → B | Subpixel faces A → B |
|---|---:|---:|---:|
| Deer near | .464 → .340 | .332 → .291 | 0 → 0 |
| Deer mid | 1.626 → 1.408 | .920 → .894 | 3 → 5 |
| Boar near | .557 → .460 | .841 → .847 | 13 → 5 |
| Boar mid | 1.224 → 1.146 | 1.868 → 2.135 | 21 → 22 |
| Raccoon near | .276 → .229 | .266 → .263 | 0 → 0 |
| Raccoon mid | .775 → .741 | .691 → .910 | 1 → 6 |
All six facial mean errors improve; three full-surface errors worsen. Boar mid max facial error is essentially unchanged (30.552 → 30.576); constant ivory dental color error unchanged by design. Small-face undersampling remains; no claim of uniform image-quality improvement. Actual normal direction fidelity and native visual review still pending. 
Exact fetched-source V8 audits: 196,336 assertions, 49,112 interior surface sample points (147,336 RGB-channel comparisons), 28,064 whole-triangle/level footprint checks, zero failures on final B; zero mixed mip texels for all six atlases at levels 1–3. All six final in-memory glTF/manifest/CPU mip bundles generated with 10/6/7 animation clips, three images and unchanged vertices. Boar mid level 3: mixed texels 1019 → 0, whole-triangle footprint failures 519 → 0; old A measured with same CPU mip generator and conservative footprint algorithm. This includes chart-to-unused mixing, not just chart-to-chart color.
 
[Source atlas mip and ownership comparison](FAUNA-03B-MIP-COMPARISON.svg): actual 64×64 old/new boar mid level 3, not native render. No external validator, Node filesystem/zlib, Godot import, native maxLOD support, FPS, actual hardware memory or appearance checked. 
## Reproduce
`node data/art-manifest/fauna03-detail-cli.mjs audit`
`node data/art-manifest/fauna03-detail-cli.mjs export /tmp/tf-fauna03b`
Export writes model.gltf, mips.json and twelve PNGs per default species/tier directory; CLI not executed here. 
## HANDOFF intake
2026-12-09 | ART FAUNA-03B | Suggestions: (1) P1 FAUNA-03C distant geometry/animation LOD and shared material palette, explicit switch/hysteresis recommendations, not runtime authority; (2) P1 refine mid surface detail, subpixel dental/face sampling and test normal fidelity; (3) P0 existing ASSET-QA delta only after pinned original scope, native compare and enforce bounded mip sampler or retain no-mip; (4) LEAD append intake once, preserve A and B exact pins. No merge/deploy.

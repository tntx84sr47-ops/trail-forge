# HERO-PERF-18 — actual shaded portable-body diagnostic
Previous b94571e1606d7c064478486cfa21b61b5b8bbf89. #1009 / draft #1010. #890 still 57155776cef6825831f523ba825ad0601dbb9cd6 when inspected; no new narrative-integrated receipt. This is a scratch CPU diagnostic on the frozen portable pilot, not a new game renderer, rig, art asset, or web integration. No changes to #935, #937, agent08, native or main.

## Evidence
Pinned input #874 aaa9db6e7baa6ff7ace96b17a123c8bea9778794, hero portable blob c343cb865887a248614cc2e1e235a1938fbd779b. Existing exact CPU LBS and authored B curves. Rendered deformed indexed triangles with original vertex colors, area-weighted recomputed normals, simple directional + ambient Lambert lighting, linear-to-sRGB, barycentric color interpolation and per-pixel z-buffer. Fixed orthographic framing, 140 px/m, 240x320 per panel, same framing and light; yaw 0/60. No texture/PBR/material factor or GPU parity, shadows, actual Three/Godot renderer, browser or game. Mesh bound y .001–1.639781m. 12 panels: bind neutral and five gestures (dawn 3.786667s, resolve 2.755s, greeting 2.041667s, recover 1.85s, prepare 2.405s). 97024 nondegenerate triangle projections, 144201 visible covered pixels total, 0 edge pixels; not frame timing. Generated in JS isolate then regenerated from re-fetched exact committed source, byte-exact SVG match, inspected full-color PNG raster displayed via tool (not stored). SVG is 12-level RGB-step quantized raster runs for compact versioned artifact, not editable art geometry. 
- SVG docs/art/HERO-NARRATIVE-PORTABLE-RASTER.svg, 48e9f9093d5af0d8fa7076c5b8046014592f9b27, blob f810fdb76304eaa5df6493c2ce0ced0c48624e17.
- Repro generator data/art-manifest/hero-narrative-portable-raster.mjs, bfb91dbb18ef8cf13ef6b07a84552b20f96af817, blob 3be498358b83f35c25acc9760876a4157226f45a.
```
node data/art-manifest/hero-narrative-portable-raster.mjs /tmp/hero-perf-input.gltf /tmp/hero-perf-raster.svg
```
Node CLI not run; exact render functions executed and output regenerated in isolate.

## Visual observations
**The portable pilot has no rendered head** (neck/HeadAttachment skeleton only, one skinned body mesh). Not clipping; neutral and all five poses show open neck, no face/hair. Do not present this as a complete hero or compare facial animation. Existing separate web head on #935/#937 is not included in this glTF. Body silhouette is very stylized, sleeves/shoulders inflated, feet boot blocks, trousers bunch. Resolve and greeting have clearly differentiated bent-arm silhouette, recover and prepare lower arms forward; visible jagged thin wrist/finger/sleeve geometry at several poses, including neutral. These are subjective observations of scratch raster and may be affected by simple shading, not an isolated cause or verified current web defect. Existing portable weight investigations did not approve any global reassignment. No new curves or weight fixes. 

## Next action
LEAD/portable owner verify approved head asset attachment and compatible skeleton before native complete-hero proof, #935/08 use actual current integrated model and PERF-17 capture matrix. Do not use headless portable screenshots as final artistic proof. Inspect fingers/sleeves on actual owner rig and return exact failing pose. No new private or public deployment. 
## Per-commit suggestions
48e9f909: prioritize actual shade/silhouette checks over skeleton-only metrics; preserve raw geometry distinction and no head claim.
bfb91dbb: reproduce fixed camera and versioned inputs; actual GPU and current complete model next.
This report: stop extrapolating old pilot to updated hero; ownership remains existing. No further speculative variant expansion.

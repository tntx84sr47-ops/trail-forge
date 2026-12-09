# QA-D D6 — actor and M3.6 delta retest (2026-12-09)

Separate delta pins (do not alter frozen #874 baseline):
- #826 head 0a77ee3fbe23ee78017277e60d904e323d24c93f (same pin verified at intake).
- M3.6 branch head 2aa75874a927c9f940af07f5be181fbda70c2b88.
- Base complete body blob c343cb865887a248614cc2e1e235a1938fbd779b, unchanged.
- M3.6 limb source changed df9b2329f2335495b01fb3e92365c9729df88c03 -> 0e9ddc80040c1298774036ec4b51e8092b8b22bf. Torso source still 43eee7ea15a5a860a0e930ddf777c894825a028e.
Actual independent V8 decode of embedded glTF buffers, generation of exact fetched ES functions (export declarations removed only), independent triangle cross products, vertex normal sum dot, normal lengths, min/max, triangle area >= 1e-10 m² diagnostic; no art test assertion reused. No Node CLI, Godot, native render, motion/skin test or Apple device run. Keep QA-B/C/E/F boundaries.

## Retest D-07: PASS (limited static normal-direction check)
| Slot | Old opposing face-normal witnesses | New | New triangles | Old -> new vertex count |
|---|---:|---:|---:|---:|
| Shoulders | 10 | 0 | 304 | 156 -> 340 |
| Shoulder lames | 9 | 0 | 200 | 104 -> 264 |
| Shoulder trim | 3 | 0 | 104 | 56 -> 168 |
| Shoulder straps (new) | N/A | 0 | 104 | N/A -> 168 |

Total 22 -> 0. For the three existing slots triangles unchanged; vertex count 316 -> 772, payload delta 25,136 -> 56,144 bytes (sum of separately generated binary deltas). Hard-edge separation has memory cost but removes the witnessed shading inconsistency. New straps 12,048 bytes. Welded-at-1µm per-primitive edge census: all four shoulder slots zero boundary, >2-incidence edges or same-direction edge pairs. Does not prove self-intersection-free or actual rendered appearance. Mark D-07 STATIC RETEST PASS, render still pending. Gloves/bracers/greaves/boots also pass static scan. Their open borders may be intentional, not defects by themselves.

## Three additional committed glTF variants
| File | Blob | Triangles | Vertices | Embedded buffer bytes |
|---|---|---:|---:|---:|
| hero-portable-head-repaired.gltf | 1a9d522e457fdaf9ef8c055c6a9a6e040ee94c9f | 8612 | 4531 | 675644 |
| npc-portable-elder-carpenter.gltf | 51abb84ab4788897dc26375445f1bdf86dfa6b42 | 8440 | 4435 | 405440 |
| npc-portable-weaver.gltf | 248878b24f4ffb8736029e4ae829a8ca077ff5e8 | 8440 | 4435 | 405440 |
25,492 triangles decoded; zero nonfinite/degenerate/out-of-range indices/nonpositive face-normal dot; accessor bounds exact; max normal length error <4.3e-8. Static rest geometry only, no morph/animation quality claim. Repaired head same counts as previous, buffer +319,320 bytes (356,324 -> 675,644, +89.6%); entire binary includes other accessors, not equivalent to live GPU geometry. The assembly manifest remains unchanged and references old head; D-14 P1 require explicit repaired-head promotion and measured resource review; don't silently replace it. Old outfit body D-05 unchanged blob, remains open.

## Current shoulder / full kit assembly resource census
Construct six exact source recipes (quilt/lamellar/composite x near/mid), sequentially attach gloves/bracers/greaves/boots/shoulders/lames/trim/straps/rivets/links/buckles, apply original body mask, finish and bounded articulation. Read actual primitive accessors, not author summary. All six generated successfully in V8. This isn't contact/animation acceptance. 
| Kit | Unmasked tris | Masked tris | Vertices after mask | Mesh primitives | Full embedded bytes |
|---|---:|---:|---:|---:|---:|
| Quilt near | 16078 | 14310 | 11507 | 26 | 1035732 |
| Quilt mid | 12990 | 11222 | 9003 | 26 | 846932 |
| Lamellar near | 18750 | 16982 | 13207 | 26 | 1167364 |
| Lamellar mid | 14046 | 12278 | 9727 | 26 | 902500 |
| Composite near | 15330 | 13562 | 10957 | 26 | 993844 |
| Composite mid | 13446 | 11678 | 9327 | 26 | 871700 |
Every mask removes 1768 triangles but no vertices; these are stored accessor counts, not resident memory reduction. Fixed non-torso overlays total 3598 triangles (including 384 rivets, 272 links, 176 buckles); identical near/mid. Each has 14 images/textures in document; finish adds nine 128² maps (589824 RGBA8 base bytes before mips, compression and allocator). No texture appearance review (QA-C). Articulation adds 24568 binary bytes, not runtime measured CPU.
D-15 P1 aggregate budget: lamellar masked body + separate 8440 head, 172 textured eyes, 3994 near/1354 mid hair -> 29,588 near / 22,244 mid visible triangle estimate, ~24.8% reduction; excludes held tools, helmet, shadows and other passes. 26 body primitives remain in both LODs; additional head/eyes/hair five primitives if assembled per contract. No draw-call or FPS claim. Need aggregate actor budget and real renderer counters, rather than judging only torso. Body masks can reduce index rendering, not necessarily vertex allocation.

## Independent decoded equipment geometry, UV and edge retest
For six full unmasked kits, examine all added overlay meshes (not base body), 40,216 triangle samples across six kits; repeated geometry counted as repeated samples. 0 nonfinite or degenerate 3D triangles. Face orientation uses cross vs sum of normals. UV zero area diagnostic threshold 1e-10 in UV²; not a glTF structural error. Edge quantization 1µm per primitive, not cross-material manifold test or proof of solid collision.

| Torso | Face-normal witnesses | Zero-area UV faces | Welded edges with >2 incidence |
|---|---:|---:|---:|
| Quilt near | 0 | 80 | 4 |
| Quilt mid | 0 | 40 | 4 |
| Lamellar near | 247 | 2000 | 4 |
| Lamellar mid | 169 | 680 | 4 |
| Composite near | 128 | 560 | 4 |
| Composite mid | 84 | 280 | 4 |

D-06 retest unchanged (628 normal witnesses total), not resolved by shoulder fix. D-16 P1: new links 8/272 face-normal witnesses per kit (48 repeated samples, not 48 unique defects); new rivets 192/384 zero-area UV faces per kit; rivets use untextured material in current finish, so UV result is a future texturing risk, not current visual failure. Links receive leather normal map in finish. Buckles pass both diagnostics. D-17 P1: torso UV collapse totals 3640 across six variants; review per-material mapping before normal maps, current iron explicitly has no normal map. Welded >2-incidence 4 per torso variant needs source owner review, could be coincident parts. No automatic geometry flipping or topology fix by QA. Static shoulder slots, rivets/links/buckles all zero welded boundary and >2-incidence edges; no same-direction pairs. Open garment rims are not automatically bugs.

Suggestions: LEAD/ART mark D-07 static PASS, keep visual gate; D-06 persists; route D-14/D-15 aggregate LOD and asset resource contract, D-16/D-17 to ART with QA-C coordination for UV/tangent appearance. No new P0 malformed geometry identified in this scoped scan. Hardware and engine tests still blocked.

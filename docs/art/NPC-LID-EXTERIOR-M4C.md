# M4c — first fixed-connectivity exterior eyelid bridge

Independent #910 continuation. M4b 83-edge seam is a simple directed 3D loop but its front-view winding about the chosen eye center is zero (39 positive, 44 negative angular steps); do not blindly connect it to an aperture loop. Fourth growth ring gives an annular removed region. Exclude four jaw-support faces per side and absorb the 444-face enclosed retained island; resulting exterior loop is 39 edges per eye, 1163 faces removed per side. No removed jaw-support face. This is a deliberately overlarge experiment: 2326/8440 original faces removed (27.56%), not an artist-approved aperture.

For each eye, retain only the exterior layer of each M4a shell (175 vertices, 288 triangles per lid). Construct 74-edge perimeter across upper/lower exterior sides, including two corner connections. Orient against retained face edge winding. Use dynamic programming to zipper 39-to-74 edges, minimizing squared edge lengths with a penalty for negative front projected area. 113 connector triangles per eye. Compute once at rest, reuse exact indices at all poses; no retriangulation during animation. Both eyes: 700 additional vertices, 1152 exterior eyelid faces, 226 bridge faces, 7492 total faces and 5135 total vertex records (includes unused original records; not compacted). Inner shell layers deliberately omitted: thickness has not been integrated. Existing face UVs/normals not exported, new UVs/normals not authored.

## Fixed-connectivity checks
| Blink L/R/jaw | Baseline transverse | New mesh transverse | New-patch vs eye pair occurrences (6 eye/gaze comparisons) | Fold-risk edges |
| --- | ---: | ---: | ---: | ---: |
| 0/0/0 | 0 | 0 | 15 | 0 |
| .21/.73/0 | 0 | 0 | 9 | 0 |
| .49/.49/0 | 0 | 0 | 9 | 0 |
| .89/.16/.5 | 7 | 0 | 0 | 0 |
| .96/.96/0 | 36 | 0 | 0 | 0 |
| 1/1/0 | 50 | 0 | 0 | 0 |
| .37/.92/1 | 111 | 100 | 9 | 2 |
| Total | 204 | 100 | 42 | 2 |

All seven poses: 146 boundary edges (46 original + 50 intentional eye aperture edges per eye), no nonmanifold edges, inconsistent winding or degenerate faces. No coplanar/nontransverse pairs reported by M3s scanner. This does not establish continuous safety or prove every remaining self contact is from the jaw; full-open mouth uses M3k baseline jaw, not separate M3r/M3s improvement. New-patch eye pair occurrences are absolute counts, not matched-topology regression IDs. 42 eye/gaze comparisons across seven poses, 42 transverse pair occurrences, strict contact gate fails. Full closure depth proxy at 96² (two eyes, three cameras, neutral gaze): visible eye cells 34/24/39 and 34/20/25; no complete closure. Open aperture is not a closed solid.

Reproduce: node data/art-manifest/npc-lid-exterior-audit-m4c.mjs [--strict]. Numerical module bodies exercised in JS isolate, Node CLI not run. No shaded render, native Godot, actual anatomical review, textures, asset export, device test or deployment. Strict release gate deliberately fails.

## Registry intake
1. P0: localize 42 bridge/eyelid-eye occurrences, constrain transitional geometry without increasing fold risk or removing more face.
2. P0: reduce overly broad 27.56% cut with reviewed exterior seam, maintain jaw and brow/canthi silhouette.
3. P0: integrate inner rim lining and optical closure without nonmanifold joins; validate full eye aperture and actual normal thickness.
4. P0: combine with separately developed jaw candidate, test independent expression/gaze and continuous motion; preserve fixed topology.
5. P1: compact buffers, transfer UVs/normals and skin weights, native Godot and Apple acceptance before promotion.

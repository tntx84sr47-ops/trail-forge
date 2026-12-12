# H16 G1 — independent baseline framing review

CLAIM: H16 | 2026-12-11 | base 34e293b1fd2f7c201d6062f28abe50e18a5b58a6 | docs/hero/qa/ and new tests/e2e/hero-v2-*.spec.ts only | LEAD approval #1380 comment 7639261644 | depends on H10/H15/LEAD executor.

## Actual retained evidence (not a new game run)

LEAD's real Blender and Khronos receipts are accepted as a **technical tool/contract milestone only**. The contract dummy is not human art. The Khronos report has 0 errors, 1 warning (unused object); 688 exported vertices, 496 triangles, 0 embedded animation clips. Existing game joints drive the dummy.

Independently viewed the following original images at the pinned base:

| Frame | Git blob | Framing verdict |
|---|---|---|
| Blender front | f18452bfd53df97f3b8e7cc7c20ea8fe1b993502 | Full test dummy; not character art |
| idle | dc90dfd565f311cb62ec6eccd0136cba4895d064 | Full dummy, near left/bottom edge |
| walk1 | d590b60466e1ddd10c86c008eff4ef703a6230fa | lower edge cuts/touches feet |
| walk2 | 79cb5d2ab935d174a890cfa178d0c30d87d3b391 | lower legs cut |
| walk3 | 2ab14e6573e287f42d4a11bbf48ae0e0d47c18ba | lower legs cut |
| run1 | 33ae96b30a96f5aaed882b5993a7cc1a577c5903 | dummy cut at right edge |
| run2 | 71f1af29cf68b5e982d1947fdb8b5552aea2003e | dummy absent |
| run3 | 96d5da53e773ab73802a7e520f94b187a25310f2 | dummy absent |

![Original run2 evidence, unmodified; dummy outside view](baseline-run2-absent.png)

VQ-15 **P0 visual evidence blocker**, NOT a proven movement/runtime defect. The green LEAD test verifies translation and bone movement; a fixed camera can be left behind. No run image is a valid full-body sprint capture. Preserve the original LEAD test.

## New review regression

`npx playwright test tests/e2e/hero-v2-h16-framing.spec.ts --trace off`

Run on the existing LEAD browser executor with the dev server, no new CI or engine. Eight requested frames (idle, 3 walk, 3 run, stop), receipt under test-results/hero-v2-h16-framing/. Actual posed skinned-vertex projection before/after each screenshot; require nonempty visible model, all counted vertices inside depth and viewport with 12px margin, projected height >=100px, actual animation label matches poser, real keyboard movement. World-side follow camera; explicitly not pixel occlusion, contact or artistic acceptance. Thresholds are proposed framing defaults. Before/after brackets are not atomic frame synchronization. Executor must return originals and receipt, then H16 visually reviews all frames; missing/occluded subject remains HOLD.

Execution status: **not run** in this ChatGPT turn; source/API inspection only. Real Blender tool smoke and existing LEAD e2e are prior results, not new H16 execution. No source/asset/runtime edits, no default or main change, no native/device claim.

Suggestions #363: (1) use the framing gate for later real clothed candidate, (2) add depth/subject-mask and synchronized timestamps through the existing capture owner, (3) keep controlled views and normal gameplay separately, (4) retain the technical dummy as an interface regression, never approve it as art. H10/LEAD retain adapter and rig; H01 owner decision and H02 legal base source remain necessary before real art production.

## G1 real human candidate extension (2026-12-11)

Main `06342635368f21eeda9442bb04366e0d4742ae15` introduces actual `hero-g1-adult-male.glb` (5046fe7cd3d18b9c0b287f7457fefe8bfee4521f, 1,164,476 bytes, 53 joints, 18,044 export vertices). Independent visual review #1380 comment 7640269496: walk2, walk3 and run1 crop the feet/legs; full-frame motion acceptance remains HOLD. Existing framing spec now runs BOTH the original dummy and actual G1 adult, with separate output directories under `test-results/hero-v2-h16-framing/<asset>/`, exact asset/skeleton assertions matching adapter 556f1389, and root matrix update invoking SkinnedMesh.updateMatrixWorld for current bind matrices. Same thresholds and eight requested frames for each, not relaxed. Run against main 06342635 or later combined with this QA branch (the older QA base lacks the G1 GLB). No new test suite, no static rig parity claim for MakeHuman; the existing rest/joint contract tests remain dummy-only pending explicit new contract. Browser execution not available here; no pass or fresh capture claimed. Suggestions #363: run both assets, preserve failing receipts, retain full-body framing separately from gameplay camera, independent review before art acceptance.


## G1.23 — independent father A and fitted eye evidence

Main 8390e05e73a3ef867ece4f1baec9dc28e972edb4 (#1412); personally inspected original seven 956x440 PNGs under docs/hero/game/hero-v2-father-a-*. Father A is an adult review asset, not the selected adolescent starter identity.

| Frame | Exact Git blob prefix | Visual evidence |
|---|---|---|
| idle | 88909dab | subject left, feet nearly touch bottom; axe beside foot |
| walk1 | c4a95bf0 | subject visible, near lower margin; hand appears open by handle, no secure grip proof |
| walk2 | 2cfda47e | axe head cut by bottom; feet near edge; legacy companion visible |
| walk3 | 46cd43c0 | lower limbs cropped; log occludes part of silhouette |
| run1 | 2fcd4c7f | father partially outside bottom/right; feet absent |
| run2 | 1440643d | father absent; companion is not hero |
| run3 | b91e92e3 | father absent |

VQ-15 remains HOLD: zero of three sprint frames can serve as full-body evidence. This is a camera/evidence failure, not proof the avatar stopped moving. No stop frame or motion video in this set. The existing gate now includes hero-g1-father-a (commit 76269fd9), requiring 24 total captures across three assets and unchanged thresholds. Actual predicate replay in V8: 24/24 controlled positive/negative cases, NOT Playwright. Run with latest main and current H10 integrated adapter; return original PNGs, receipts and uncut side/front motion. Do not waive dummy/base cases.

Personally inspected the actual six-panel H05 textured-gaze-review.png (b00bb925f88b1a98fd010b07ca99439a43c2e151, #1405 commit b6f1a6c3): directional gaze and visible full lid closure in the tested front/oblique views are a real improvement over collapsed UV placeholders. White of eye appears gray, reddish-dark irises, upper/lower lid seam raised/irregular especially full closure, eyebrows/lashes absent, flat skin/lips. No claim of actual three-dimensional lid contact, natural blink timing, PBR lighting or game integration; this CPU raster is not the adult father asset. Actual father sheet b61fc592 shows all three stiff helmet-like hair caps with dark scalp-side voids and blurred brows; skin reads waxy and identity differentiation limited. No independent aesthetic acceptance of A/B/C. H01 owns aesthetic identity, owner retains approval. H05/H04/H06 integrate on one pinned starter source; H08 fitted historical clothing and H10/NG06 foot/grip correction before motion review. No new image, runtime, default, merge or deployment.

Suggestions #363: one clothed textured starter, proper light and eye closure across views, actual hand/foot contact and continuous uncut motion, run existing browser package rather than more standalone diagnostics.


## G1.24 — father A export UV/material check and moving model replacement

Actual public father A GLB 213400bab6875dff3e11a3b4f117d18af0497822 (1,789,248 bytes) on main 8390e05e. Independently decoded binary index/POSITION/TEXCOORD_0 accessors; 19,060 exported vertex records, 34,976 indexed triangles, five primitives. All five have finite UV coordinates within [0,1]; zero triangles with UV area <1e-12. In particular H_Eye 2,432 triangles no longer has the old four prototypes' collapsed eye UVs. The two eye spheres deliberately share one baked atlas (build_hero_g1.py bake_eye docstring), not a unique UV-overlap guarantee. Embedded PNG headers confirm two 512x512 textures, eye 50,781 bytes and hair 281,752 bytes; H_Skin/H_Tee/H_Trunks have no baseColor texture, no normal texture on any primitive, opaque hair and eye materials. Vertex tinting in the builder is not a skin PBR bake. No PNG pixel decode, UV island padding/overlap or shader performance proof. This is a genuine export improvement, not approval of the earlier photographed cap/eye appearance or the adolescent H05 fitted eyes. H04/H05/H06/H08 should replace placeholders in the single integrated starter, preserve UV integrity.

G1.24 existing rebuild spec extended by one browser scenario in commit 58b31b9f: while walking, hold the actual father A GLB HTTP response, select the dummy on the same rig, check the old candidate is released/detached, complete the delayed response, verify the exact same dummy UUID and mount count survive, then change active dummy to real father and release. Preserve screenshots and receipt. Targets H10 latest f29a2848 (G1.12), which is not in main's adapter 556f1389. No extra CI, no art/runtime write. Test has NOT been executed here; the HTTP completion and bounded extra frames do not prove parser completion or atomic first rendered frame. Existing rebuild and framing gates retained.

NG06 checkpoint43 reports planar stance errors 148→0 in its actual-geometry CPU harness, but stairs still 534/542 stance errors and 199.241mm max penetration. These are NG06 reported results (not independently replayed by H16), not live game performance. No stair waiver, no gait acceptance. See checkpoint43 receipt and H10 G1.13 exact father barefoot calibration; rerun after real shoes and integration. Suggestions #363: LEAD run existing QA suite on combined adapter/grounding, capture first actual frame and continuous stair/flat gait; no duplicate asset/solver.


## G1.25 — independent H06 fringe and H04 transfer visual review

No new integrated starter or H16 browser receipt at read. Main adapter still 556f1389. Review actual delivered source evidence rather than start another test suite.

### H06 geometry comparison

Actual SVG 8a77c65fc3e9013c2bd9a7d9c40fc6f0ff408e10 at 95a6e5fd (H06 #1413). Independently decoded all four 256x264 panels' exact scanline paths; reproduced the raster of their colored geometry and personally inspected it. Collapsed both highlight and ordinary hair colors into the same mask to avoid counting the gold changed-face marking as a silhouette change. The numeric comparison below is a pixel classification of the published solid-card diagnostic, not 3D intersection or actual alpha-blended appearance.

| View | Old visible hair pixels | New visible hair pixels | Pixels added to hair | Pixels removed from hair | Changed / union hair |
|---|---:|---:|---:|---:|---:|
| Front | 7134 | 7464 | 330 | 0 | 330/7464 = 4.42% |
| Profile | 19518 | 19645 | 129 | 2 | 131/19647 = 0.67% |

Front total head+hair pixels unchanged (26,729), so the visible change is on the forehead rather than an improved outer contour. Profile total occupied pixels rises by 126 (33,919 to 34,045). The frontal fringe now has a low asymmetric scallop; hairline still rises high at temples, temples form narrow dark uniform strips, crown reads as a dense cap, nape forms a broad continuous mass, profile front has a small protruding tip. No true strand separation, varied opacity, shadowing, texture, brow/ear clearance or motion can be inferred from solid geometry. Modest geometric progress, artistic HOLD. H01 locked original ef931508 remains input to first shared assembly; refinement 0d75576e is review-only until explicitly selected. No further tiny central tip iterations requested; H06 prioritize softer irregular temple/forehead transition, actual textured locks and nape, review matched front/profile/3-4 in the assembled starter.

### H04 material-transfer comparison

Personally inspected actual PNG 7c381e65b8326014aa1b1ad73cadc27105981f7f at 128bda44 (#1407). Original vertex tint versus texture transfer appear visually equivalent: broad blurred brows, unnaturally uniform flat cheeks/forehead, lips more colored than adjacent skin but diffuse boundary, empty eye apertures due to deliberate skin-only diagnostic. No visible realism gain from transfer itself. H04 reported 0.44176/255 RMSE in own matched CPU render; H16 did not independently reproduce that metric. Accept transfer as baseline technical equivalence only, NOT skin quality, final eye appearance or PBR acceptance. Real material detail must be assessed with H05 eyes, H06 hair, H08 clothing, same neutral light and gameplay view. Do not substitute adult transfer for locked adolescent starter maps.

H08 #1398 G1.11/G1.12 has editable upper/lower pattern geometry; reported seam and clearance checks do not constitute fitted garment or sole contact evidence. No independent drape verdict without actual clothed pose. H02 source stage and H10 integration still need executor results. H16 requests one shared assembly, not more separate variants or artificial source reports. No new asset/render, browser test execution, runtime/default/main/merge/deploy by H16.

Suggestions #363: preserve locked input, review refined groom with real alpha/texture only after the integrated first pass, use H04 baseline for matched comparison but require actual detail improvement, record full body and close-up on the same candidate.


## G1.28 — corrected assembly pins and actual alpha groom comparison

G1.26 discrepancy CLOSED at source-pin level: actual H01 lock 51347bcc at 2e7a69cae3df2800ca14feb05283d12346dd2372 now references all five H04 companion files at 128bda44. Independently fetched and verified 8/8 changed/added skin and lower-garment paths: prepare 93ebd5eb, apply 95e70ccb, visibility c74e03bf, UV 85450936, instructions f25ef14a; lower pattern 85e32393, receipt c6d869d4, cut sheet 5782d4d3. Recipe ce8db1f7 and three original maps unchanged. Actual Blender visibility remains untested. H01 approves lower cut for first review only, not final clothing/history. H08 G1.14 sewing runner still requires authored panel placement on actual post-rest source; no actual drape receipt.

G1.27 static shoe join positive result (H16 #1393 comment 7642231246): actual upper 96bd1676 / sole 8da185b6, 128 unique ring points per foot against 64-edge sole top convex hull per foot, min margin -0.000000654mm (rounding), zero outside >0.1mm, shared plane Y=-.001m. This is a coplanar static fit, not a sewn or weighted shoe. Sole bottom -.006m requires new contact calibration.

Independently decoded the eight original scanline SVG panels of H06 G1.5 e093612751a1f6cc4c67d4a5847cd01bfac71e80 at d998d89f, reconstructed exact RGB raster, personally viewed the actual original/refined pairs. Hair mask combines five grayscale values, excludes tan skin and background. This measures the supplied nearest-alpha CPU diagnostic, not an independent 3D render or Blender/mip behavior.

| View | Visible hair old/new | Hair gained/lost pixels | Background-to-hair / hair-to-background pixels | 8-connected hair components old/new | Components 1–3 px old/new |
|---|---:|---:|---:|---:|---:|
| Front | 5459 / 5915 | 467 / 11 | 213 / 11 | 8 / 12 | 7 / 11 |
| 3/4 | 10087 / 10494 | 416 / 9 | 259 / 9 | 5 / 13 | 4 / 12 |
| Profile | 15409 / 15745 | 389 / 53 | 389 / 53 | 3 / 13 | 2 / 9 |
| Rear | 17089 / 17291 | 213 / 11 | 213 / 11 | 7 / 10 | 6 / 9 |

Compared to prior solid-card fringe-only review, actual alpha diagnostic shows visibly more irregular frontal hairline, some additional crown separation and projecting strands. Still dense almost black cap in profile/rear, abrupt temple wedge and uniform nape, with small disconnected-looking strands at crown and front. 8-connected pixel components are image-space fragmentation (not disconnected mesh or proof of shimmer); profile main component 15406→15704 pixels, non-main hair pixels 3→41. Check actual mip/AA stability and integrated warm-brown groom before accepting, do not remove natural strand breakup just to optimize a pixel statistic. First assembly retains original locked provisional ef931508; no silent replacement with 9186de29. No integrated Blender or browser receipt at check; no art acceptance or new model. Suggestions #363: execute actual assembly now; retain this comparative evidence for later groom revision; avoid further isolated tip changes or diagnostic loops. No main/runtime/default/merge/deploy.


## G1.29 — concept detail, soft sash and textile evidence

Personally viewed H01 actual compact concept crops 8f5c4ce8 at 7574c1f5, and H08 two actual shaded textile swatches 0a2a78fa / 509686c9 at b88eaea2. The concept depicts layered, irregular brown curls, a broad soft cloth sash with two asymmetric hanging tails, and pale layered ankle wraps above low leather footwear. Do not use the old rigid belt or smooth dark ankle tube as final art. Swatches provide restrained distinct warm dark and pale fabric colors; repeat pattern is subtly visible but neither swatch proves woven fabric on a folded garment, scale under game lighting, or wear. Accept for first internal fitted comparison only, consistent with H01 80ddc0ff. No independent full concept image access claimed.

Actual H08 sash OBJ 163bc692 at 9c0dd0b0 independently parsed: 2231 vertices, 4256 triangles in three distinct groups (long tail 851 records/1624 triangles, short tail 713/1360, knot cover 667/1272). Reconstructed original painter SVG 413c3df6 at same commit, 8512 nondegenerate projected triangles in two views, personally inspected. Both tails visibly asymmetric and folded, plausible direction compared to concept; prominent regular parallel ridges and repeated triangular dark specks read too stiff/ribbed, loop-like knot cover and tail roots need believable overlap/cloth compression. The standalone view omits the sash band and body, so cannot judge knot attachment, silhouette on waist or root intersections. No actual Blender material render or drape. Preserve current geometry as provisional fit input; refine only on assembled tunic with real soft cloth material and restrained fold shading. Not final art.

Early geometry budgeting warning (not an exported asset or approved tier): additive source counts for skin 26756 + lower/tunic 12976 + leather upper 7916 + sole 512 + sash 4256 + original groom 3678 + low eyes 172 = 56266 triangles, excluding sash band, wraps, teeth/lashes and any additional layers. Some counts are from owner receipts and some from independently read assets. This is a subtotal assuming no hidden-surface removal/LOD and not a prediction of final export or a measured performance failure. The sash alone is 4256 triangles, about 12.2% of the existing father A's entire 34976-triangle export; H15 should measure the eventual combined tier and review simplified gameplay sash/footwear if needed, not blindly ship every reference mesh or decimate the master source. No new budget threshold asserted.

Actual shared assembly/render still not received at read. H09 latest G2.12 controlled CPU pose audit reports worsening temporary shell signed nearest-normal distances (tee -10.555mm at isolated arm rotation); not independently replayed, not a new gameplay clip or final garment. Do not polish temporary tee/trunks; first real fitted historical-style neutral assembly remains priority. Suggestions #363: one real clothed build, compare head/sash/ankle closeups and normal game distance; actual LOD measured after export, not separate variant generation. No Blender/game execution or new art/main/runtime/default/merge/deploy.


## G1.30 — independent exported woven wrap UV/normal gate

Actual H08 G1.18 GLBs from 0092b235872acc1387478b0ee84d56db08f5b0f0: left 0cf945e8966bb472d495375b6d30fb88557727d8, right 98a3cd46423237f59a55b2709729c80268c9ae8b. Independently decoded both binary POSITION/NORMAL/TEXCOORD_0/index accessors with header and buffer bounds checks, actual 333560 bytes each.

| Metric | L | R |
|---|---:|---:|
| Vertex records | 7695 | 7695 |
| Triangles | 14360 | 14360 |
| Invalid index / zero geometric area | 0 / 0 | 0 / 0 |
| Minimum 3D triangle area m² | 1.506172e-7 | 1.491172e-7 |
| UV triangle area <1e-12 | 1048 | 1048 |
| UV V range | -11.074224 to 1 | -11.076457 to 1 |
| Max normal length error | 4.04e-8 | 4.09e-8 |
| Geometric face normal dot normalized sum of corner normals <0 | 23 | 28 |
| Min normal dot | -.1450 | -.1909 |

Actual generator rows use same U for inner/outer thickness transitions at each strip edge and same V at each end cap; these are the collapsed parameterizations. Tiling coordinates outside [0,1] are expected for 64mm repeat, not an error by themselves. Zero UV area on 2096/28720 triangles (7.30%) is a concrete texture/tangent handoff defect, particularly for the requested normal map. Unit normals are not sufficient: the negative face/average-corner normal dot samples flag edge/cap smoothing for review, not proof of reversed winding or a rendered artifact. No tangents or texture bindings in these review GLBs; no skin, only constant brown preview material. H08/H04: retain actual continuous strip/master; give thickness edges and end caps noncollapsed physical UVs or an explicit suitable untextured material, verify actual tangent generation and intentional edge normals on gameplay LOD before binding pale weave normal. Do not normalize away physical repeat or apply double tint. H15: these are explicitly dense static review assets, NOT runtime. Additive G1.29 subtotal plus wrap pair is 84986 triangles (before band and other missing components); wraps are 33.8% of that illustrative sum. No final export count or performance test. H08 reported smallest layer gaps ~5.4um and shoe gap ~52um (not independently reproduced), require actual flex on fitted ankle and cuff; no blanket collision approval. Actual integrated assembly still absent at read; no new Blender/game/asset/runtime/default/main/merge/deploy. Suggestions #363: fix the actual export issue within H08 ownership, use simplified visible wrap layers for eventual gameplay review, retain one high-detail master and prioritize integrated assembly.


## G1.31 — independent physical-repeat UV preflight for sewn clothing and sleeve overlay

G1.30 wrap defect remains OPEN at read: H08 original G1.18 two review GLBs still the reported assets, no corrected export receipt found. Do not extend that defect to all clothing.

Read actual pinned tunic pattern c95849bed37d38feffa618059965972346326d44 at bf6df80d and lower pattern 85e32393324d1a6ed3fbcd8b81cc3536c216c783 at 8bd267cf. Existing H08 sew_starter.py at f3f052ea assigns per-corner UV from flat pattern coordinates divided by .064 metres, including after seam weld. Independently recomputed that mapping and Float32 quantization over every source triangle; no physical garment or cloth simulation was run.

| Pattern | Triangles | UV area <1e-12 | Minimum absolute UV area | Maximum flat-edge length error from Float32 UV |
|---|---:|---:|---:|---:|
| Tunic | 7696 | 0 | .0072588834 | .00008215mm |
| Lower | 5280 | 0 | .0025033019 | .00011789mm |

Lower signed UV area is negative on all 1320 L_back and all 1320 R_front triangles, positive on all L_front/R_back; this is consistent with mirrored chart orientation, NOT a degenerate-UV or winding failure. Retain per-corner chart boundaries through weld and verify tangent handedness on actual export; do not force all UV triangles positive. Both patterns deliberately use coordinates outside [0,1] for 64mm physical repeat. Tunic UV range U1.25–18.28125, V.625–15; lower U1.5625–23.234375, V.703125–13.046875. Do not clamp, normalize or apply a second scale. Fitted cloth may stretch, which this flat-coordinate precision check cannot measure.

Actual H08 G1.19 nominal cuff OBJ fcbab107798a528560b2b89a35240ba699515591 at 591826b1: independently parsed 350 position/350 UV records, 288 triangles per side, 576 total. Zero geometric triangles below 1e-12m², minimum area 6.584139e-6m², zero collapsed UV triangles below 1e-12, minimum UV area .0012172200. U0–3.739300 V0–.296875 deliberately repeats. Positive nominal source preflight only; not actual fitted cuff/occlusion/cloth thickness/pose proof.

H01 has now pinned existing flax material for tunic at a68febc0. H04 apply_skin.py 95e70ccb validate_wardrobe verifies object/material names, nonempty slots and assigned faces; the separate camera visibility guard is already present, but neither checks wardrobe material image identity, REPEAT sampling, linear normal/ORM or tangent basis. This is the intended skin-binder scope, not a defect in skin itself. LEAD/H04/H08 must explicitly verify the assembled wardrobe uses actual pinned maps and REPEAT on PhysicalRepeat UV rather than reusing skin make_skin's EXTEND sampling. Include this in the existing material receipt, not a new test suite. No actual binding failure claimed. No integrated render or browser receipt, no new production assets, main/runtime/default/merge/deploy. Suggestions #363: proceed existing real source-stage/garment execution; fix wraps within H08 and do not rework already nondegenerate flat patterns.


## G1.33 — G1.30 wrap UV/normal defect CLOSED on repaired binaries

H08 G1.20 supplied actual repaired pair in af5a98db8ade98b525ccb03303791df357ebffdc after prior read. Supersedes H16 G1.32's pending-fix status. Independently fetched old and new GLBs, decoded all POSITION/NORMAL/TEXCOORD_0/index accessors with GLB v2 header, chunk and accessor bounds checks. Reproduced both old defects and compared the exact ordered Float32 triangle-corner coordinates of all 28720 triangles (86160 corner records), zero changed coordinates, zero displacement.

| Metric | Old L/R | Fixed L/R |
|---|---:|---:|
| UV triangle area <1e-12 | 1048 / 1048 | 0 / 0 |
| Negative face vs averaged corner normal dot | 23 / 28 | 0 / 0 |
| Minimum face/average normal dot | -.145028 / -.190888 | .919823 / .786778 |
| Minimum absolute UV area | 0 / 0 | .00003618386 / .00003611770 |
| Vertex records | 7695 / 7695 | 9262 / 9262 |
| Triangles | 14360 / 14360 | 14360 / 14360 |
| Bytes | 333560 / 333560 | 383720 / 383720 |

Fixed L 8285a8d5691d0ca28017b49808d7672c6fb45b0e, fixed R 0588e51446184a149450256bee6e1f7ec7b11c54. Zero nonfinite coordinates/normals/UVs, invalid indices, degenerate 3D faces, max normal-length residual <4.19e-8. V repeat extent unchanged, U now 0–.28125; actual triangle corner positions preserved. The render-vertex split adds 3134 records and 100320 bytes to pair; dense master still not a gameplay LOD. H01 may update existing review master pins to this pair, H08 retain old originals only for provenance. Both fixed GLBs still have no tangents or texture bindings, so actual normal-map render, repeated UV sampler, fitted cuff and shoe flex/contact remain unverified. This closes the demonstrated numeric export defect only, not final art or game acceptance.

Main adapter remains 556f1389 at read; no integrated Blender or browser receipt in reviewed threads. No new model, test suite or production edits by H16. Suggestions #363: use repaired masters in existing shared assembly; do not iterate on isolated wrap topology absent real fit issues; execute current H02/H10/H08 build and H16 browser suite.


## G1.34–35 — sewing material integration and lock discrepancy CLOSED

G1.34 independent source comparison: H08 successor e7939235 / 251eded0 adds TEXTILE_PINS and bind_textile, replaces the flat diffuse creation, and otherwise preserves the original 58c92fe1 simulation and weld source. Six actual texture PNGs fetched, 6/6 exact Git blob matches. Source uses PhysicalRepeat, REPEAT, sRGB base, linear tangent normal +Y and ORM G/B, packed images, and restores per-corner UV on the welded mesh with the same material. Actual Blender execution and shading are NOT verified.

G1.35 independently read H01 lock 5b9a65d512488a63e30ea8771cf7e403daa025c0 at 19e645e39e24a5aa8e36a03f860316bbb0681977 and fetched all five sewing pins: runner 251eded0, instructions 0edd7395, lower map 6cb75ce1, tunic map caaaef0e, topology receipt f1c6ef78; 5/5 exact. Compared to prior lock 6e84ec33: recipe, initial inputs and repaired wrap configuration exactly unchanged. Previous stale sewing runner discrepancy is CLOSED at source level. No new prerequisite for executing H02 source stage. Preserve packed review blend materials or rebind exact maps when assembling geometry-only OBJ; do not infer shader transfer from OBJ alone.

No integrated source-stage, clothed render or H16 browser results in reviewed threads; main adapter still 556f1389. Existing source and browser execution owners remain LEAD/H10. No additional isolated diagnostics or new test suites requested. Suggestions #363: execute existing source stage, fitted lower/tunic and shared render, return exact artifact hashes and run existing six-spec H16 suite on actual integrated runtime. No art/runtime/main/default/merge/deploy.


## G1.37 — independent H11 captured cycle identity and direct-loop seam review

New real H11 source trim assets at 49145625cdd74c7aa05da1306dd64afd934b8d79, manifest 3e1f2ea2. Independently fetched all three outputs and corresponding full original captures from 2cd1a652. Exact source/output blob matches 6/6; all three hierarchy texts and frame times unchanged. Compared 382 rows x96 channels =36672 numerical values against original inclusive frame ranges: zero differences. These are authentic captured source trims, not synthetic or final target clips.

For each nonroot body joint (excluding finger/index/thumb, HipJoint and Shoulder helper nodes), converted actual declared Z/Y/X Euler rotations to local quaternion qZ*qY*qX. Measured shortest unsigned angle between last and first sample vs adjacent in-clip angle at original 120Hz. This is a raw direct-repeat discontinuity diagnostic, not target rig retargeting, approved motion threshold or observed in-game jerk.

| Trim | Largest local joint seam | In-clip max for that joint | Additional notable seam |
|---|---|---|---|
| Walk | right thigh 5.8844° | 1.7164° | left forearm 3.9782° vs .5252° max |
| Jog | left forearm 8.7530° | 1.8160° | left foot 8.5655° vs 5.7087° max |
| Crouch | left calf 4.2778° | 2.3944° | lower back 1.5875° vs .4239° max |

12/8/14 inspected joints respectively have last→first angular step above their own adjacent maximum. A small heading-relative position RMS alone does not make a raw cyclic seam safe. H11 already labels these review trims; accept authenticity for retarget input only, keep loop/game HOLD. Do not directly repeat the raw rows, omit endpoint handling, use raw root translation, or reclassify jog as sprint. Existing H11/LEAD owner should inspect phase-aligned target motion and closure including velocities/feet; do not add parallel motion solver. Fast-run and idle remain held per H11. H03 pre-bake capture timing correction and H01 latest rejected arched groom noted; no independent execution or new groom review. No integrated source-stage/clothed/game receipt seen. Suggestions #363: prioritize actual shared assembly and use these existing real motion sources, record continuous target seams/contact before gameplay acceptance. No runtime/main/default/merge/deploy.


## G1.38 — actual clothed Father A prototype #1415 visual review

Main f95ed202cd30513c4266b22384aadb0fe3a783ee contains real Blender-made adult Father A opt-in outfit, public GLB f29d5201, not H01 locked adolescent. Reviewed original studio front b0e0e1c0, three-quarter 5de7749e, feet 367f0f2b and all seven actual 956x440 game PNGs from same commit. Actual texture and outfit integration is visible, a real milestone. Art HOLD: near-uniform waxy face with blurred brows and rigid shiny bowl-cap hair; close-fitting shell tunic with grid weave and almost no gravity folds, straight stiff belt with metal buckle; smooth trouser shell and tall featureless boots retain toe contours; unlike approved starter's soft sash, short shoes, layered wraps and natural broad curls. Adult identity distinct; do not conflate with concept-approved adolescent or substitute for its assembled review. Studio front/3-4 images cut off boot bottoms and touch/crop crown, foot closeup cuts both feet. No claim of actual collision or pose failure from stills.

| Game PNG | Exact blob prefix | Visual evidence |
|---|---|---|
| idle | 6b2652dd | near left/bottom, foot touches/cuts lower edge, axe obscures foot |
| walk1 | b453e936 | body visible but feet/axe too near bottom (less than 12px margin); open hand near handle, static frame insufficient for grip |
| walk2 | 11fd6278 | legs and axe cropped |
| walk3 | 34d5134e | legs and axe cropped |
| run1 | a4921cdf | cropped bottom/right |
| run2 | 4fdc391c | hero absent; companion only |
| run3 | 108b3380 | hero absent |

0/3 sprint captures and none of seven qualify for full-body 12px margin visual evidence (visual assessment, not automated projection replay). No stop frame or continuous video. This is evidence/camera failure, NOT proof movement itself failed. LEAD reports existing functional e2e and Khronos passed, not independently executed here. Equipped gear hidden in LEAD review; actual overlap and native performance untested. H10 reported buckle risk and boot calibration, not independently reproduced.

Extended existing H16 framing spec, no new suite, commit e940a7c2bc780405ff436b36fc81e792899691d3 adds actual hero-g1-father-a-starter alongside the three existing assets. 4×8=32 intended captures, including stop, actual browser not run. Current adapter remains 556f1389. Suggestions #363: run existing H16 follow-camera suite on #1415 plus actual H10 integration; compare real equipped/unequipped views and contact, maintain opt-in; correct framing before final motion verdict; do not mistake adult shell baseline for H01 approved starter. No production art, main/default/merge/deploy by H16.

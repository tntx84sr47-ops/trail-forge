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

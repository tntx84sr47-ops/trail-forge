# H01 — Character bible / owner-approved artistic direction

**Status: OWNER_APPROVED_G1_BASE_BUILT_FINAL_ART_PENDING.** Owner explicitly approved Grounded Naturalism and CC0 MakeHuman as the anatomical base, and requested production. LEAD executed the real G1 base pipeline in #1406. Specialist art refinement, source/rig handoff and named art execution remain to be coordinated by LEAD. H01 is the sole writer of this directory. Base f25d5eb43c4ac152d59d8167ab5ee80015ddfcab. Parent #1380. No old assets or runtime changes.

![Single turnaround sheet, reduced review preview](starter-review-preview.jpg)

## Direction: Grounded Naturalism (A)
One original fictional ordinary starter, approximately 14 years old; friendly realistic human anatomy, not a low-poly/cartoon reset or adult body scaled down. Natural irregular brown hair, readable brow and calm eyes, softer adolescent jaw, lean shoulders and limbs, relaxed hands, neither heroic nor frail. Keep the brow arc, eye spacing, nose silhouette and chin identity as the character matures. Adult contract calibration is a distinct fixture: do not derive its height or rest transforms from this drawing. Max-growth level 42.0 is not biological age 42. Preserve existing fixed adult/child profiles and saved IDs.

The sheet shows front/profile/back/three-quarter; reference only, generated illustration, not calibrated orthography or consistent 3D geometry. Use the front silhouette, head shape, neck-to-shoulder transition, proportion and garment language as targets, not measured joint coordinates. Pose and details may differ slightly across views. H02/H03 must produce real matching geometry with H10 rest contract.

## Materials and garment
Muted warm flax/walnut/slate, woven linen and wool, worn leather, readable fabric thickness and gravity-driven folds. Review reference display colors: flax #A98E76, shaded cloth #816A58, dark fold #6B5646, belt #452E23, lower garment #4C3C31, hair #433126; these are lit image colors, not albedo constants or complexion restrictions. Preserve eight creator IDs. Starter ordinary worn clothing, no tools/coins, half sack potatoes, ruined house per owner canon. Era not settled; 117 CE (#1056) is proposal only. Tunic, sash and simple footwear establish language; illustrated trousers/modern-looking lace-up boots are provisional and must be redesigned/verified by H08/HIST after era decision. No implication of historical accuracy.

## H01 handoff
- H02/H03: one joined legal editable human, retain source-order landmarks and provenance, individual adolescent/adult anatomy with shared identity; no old head on independently morphed torso. Owner approved CC0 MakeHuman as the anatomical basis. **Use the real LEAD #1406 MPFB2 production source** pinned below. Prior H14 escrow is preserved for provenance/reference, not the active rig or competing body pipeline. Use complete pinned source set selected by LEAD, not procedural raw-base substitution.
- H04/H05/H06/H07/H08: matched face, skin, eyes, hair, hands and one real outfit; do not interpret preview compression as material detail or final target geometry. Natural color response and age-appropriate details. H10 owns final rig/export; no second controller.
- H15/H16: matched neutral front/profile/back/3-4, face close-up, full body and normal gameplay at 956x440; frozen pose/camera/light and independent inspection. One candidate with preserved identity across tiers. No default change until owner acceptance. Technical smoke/contract dummy is not art.
- H14: distinct age/female/child models in same realistic art language; not simply rescale or reuse adult body. Family reference remains prior provisional chat study, not additional approved concept.

## Source receipt and review
Original generated PNG: 1536x1024, SHA256 c68463b02a6b9a0c43a51b5a932f21f920292797716506c277c2ee723b159b51; available as original image in H01 owner chat, not transferred into GitHub by this connector. Repo contains exact locally derived 384x256 JPEG review preview, quality 20, 5219 bytes, SHA256 e64807c04f7650c1e70bed3e19210b4ad9162d65a75cf190b411a1ed926a1ee0, Git blob f22bca7b586c2b48fe8d8048f6b696668915b460. Low-res preview is deliberately not sufficient for high-frequency sculpt or material work. Full-resolution PNG must be transferred to the named executor and verified against original SHA before detail modeling. No fabricated full-resolution repository image.

## Owner decision — approved

Verbatim owner instruction from H01 chat:
> Утверждаю концепт Grounded Naturalism и CC0 MakeHuman как анатомическую основу. Передай решение Lead и запускай производство.

- Concept: **APPROVED**, Grounded Naturalism, exact concept at 36ad3571daf779ce0bda1785525da3c49a18a4cc, original SHA256 as above.
- Anatomical base: **APPROVED**, CC0 MakeHuman as input for individual sculpt, not raw mesh as final art. Source pins in concept-manifest.json.
- Production: owner authorizes kickoff; LEAD assign exactly one Blender executor in #1402 and coordinate H03/H04/H05/H06/H07/H08/H10. H01 recommends individual adolescent starter as visual target while preserving adult contract calibration as a distinct technical fixture; LEAD resolves actual order and basis. Full-resolution transfer remains required for detailed sculpt; initial source preparation and agreed rig work can proceed.
- Historical era, final costume, final mesh quality, production render, game integration acceptance, device validation and public release are **not approved** by this instruction.
- No second approval of the same style/source is needed. No change to legacy assets, profile IDs, default or deployment.

Suggestions #363: LEAD consume recorded approval, name the actual executor, transfer full-resolution original once, use one real joined sculpt and independent game proof rather than more concept variants; retain historical costume pending canon, final export solely H10 and no public release without separate approval.

## Actual production source (supersedes earlier provisional source routing)

LEAD delivered four real base models in #1406, main 06342635368f21eeda9442bb04366e0d4742ae15, using Blender 5.0.1 and MPFB2 CC0 assets at upstream 3dd4b202ab5c2f1ac47e391d89302e0258ca3803. Use existing art-src/hero-v2/mh-cc0/ and scripts/hero/build_hero_g1.py (blob 106915f2); base OBJ is the same d26635e9 as the approved source. Provenance blob 10c0419d. The actual 53-bone game_engine rig is the shared production starting point. Earlier default 163-bone source weights and H02 separate provisional adolescent object a1254e6e are NOT production inputs; H02 explicitly superseded the latter in #1402 comment 7640317045. No duplication or re-vendoring.

**H01 art gate: base milestone PASS; finished art HOLD.** Exact adult head 2689d45f, 3/4 4771e5cf, female front b78c124e, game idle 14366805 inspected by H01 (#1406 comment 7640300603). Adult male remains a calibration model, not the approved adolescent. The approved target remains the original starter concept, not current adult or child preset. New starter visual recipe must be authored/reviewed against full original, not inferred from level 42 or scaled adult. Prioritize natural eyes/lids, individual face, hair mass/hairline, skin and fitted complete wardrobe as ONE visual pass. H08 must replace temporary tee/trunks rather than polish them. H10/H16 physical side/pose/contact and framing findings remain open; no gameplay acceptance from the current stills. H02/H05 source-stage split before further facial targets; LEAD owns shared builder and H10 final export. H01 will review actual clothed starter and matched face/fullbody/gameplay captures, not another concept.

Suggestions #363: use actual MPFB2 53-bone pipeline, preserve canonical source_id and source hash before pose/retopo, resolve side/grounding/eye/garment issues with current owners, do not invent a second model. No new art approval or public release.

## G1 first integrated art review — H01 decision

H01 authorizes ONE review build, not a finished identity, of the exact signed body recipe proposed in #1402 comment 7640558732 plus H03 starter-neutral-01 layer 16e13535. Both share the same pinned base and eight ordered macro blobs (verified equality). See `starter-review-recipe.json`; signed decreases are negative for H02 module. Compute actual input digest during execution, verify combined geometry/helper/rig, stage via H05, then fit actual face/eyes/hair/wardrobe. LEAD remains the only shared-builder writer; this is not authority to merge or release. If combined validation fails, retain failure and correct with current owners. H08 d1190c0f tunic is a static adult fit reference, not a finished sewn or adolescent costume. Do not commission more variants until this one full candidate is rendered. No canonical height/identity change. Suggestions #363: use existing exact inputs, one real Blender run and independent visual gate.

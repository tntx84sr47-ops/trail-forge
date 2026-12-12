# H04 G1.11 — first locked starter height review (not export)

H01 lock a914ff6b selects the exact G1.7 maps, not the later anatomical proposals.
Use the existing joined clothed source only. This path allows the actual Blender
review before the final normal is baked, without calling the height map MikkTSpace.

Stage the three pinned PNGs and canonical CC0 base.obj under the manifest folder.
The source .blend must preserve original body quads, POINT INT source_id, UVMap,
H_Skin, H_Rig, a saved Cycles studio and explicitly named actual wardrobe bindings.
The guard rejects triangulated/re-topologized or changed UV input; do not bypass it.
The source recipe and wardrobe review remain the assembler's responsibility.
The supplied skinUvSha256 must be measured from that actual source with the existing
uv_digest; the additional original source-ID/corner multiset comparison is independent
of the manifest digest and allows only cyclic face rotation, not reversed winding.

Manifest fields in addition to the existing identity/provenance/source/wardrobe fields:
- status: LOCKED_STARTER_HEIGHT_REVIEW
- reviewKind: starter-review
- recipeCommit: c627aa4e1985f0dc46a69ebfc733bb2e22e24491
- inputLock: a914ff6b
- tier: medium
- heightEncoding: linear:-0.08mm:+0.08mm
- sourceUvObj: relative path to exact CC0 base.obj
- maps: baseColor, orm, height (each existing path/sha256/colorSpace schema;
  baseColor=sRGB; orm and height=Non-Color). No normalConvention field.
- ormChannels unchanged.

Run existing apply_skin.py command; the output uses a Cycles Bump node at 0.00016m
review distance, no geometry displacement; evaluate actual strength visually.
Output blend has NOT-EXPORT in its name. No final normal, export approval or runtime
change. The older AUTHORED_FOR_REVIEW path remains unchanged in map requirements.
Do not supply the preliminary normal as MikkTSpace. H10 bakes and checks final
normal on the actual final rest mesh separately.

Local Python 3.13.5: 8 mock/source-guard unittest cases and py_compile passed.
Tested helper and test blobs match local git hash-object exactly.
No actual Blender integration, render, full source OBJ verification against a real
blend, or visual acceptance here (bpy and blender absent).

## G1.14 — measure and prepare manifest directly from the staged blend

H01 input update ebd57b19 / 5fcb5037 still pins the original three G1.7 skin maps.
Use the new prepare_locked_review.py with the same Blender Python launcher before
apply_skin.py. This eliminates manual copying of source and texture SHA256,
UV digest, and body height. The canonical base.obj and three maps must be under
the new manifest directory. METADATA.json must explicitly provide identity,
provenance, styleApprovalRef, sourceApprovalRef, author, wardrobeReviewRef and
wardrobeBindings for the actual assembled scene; do not infer or fabricate them.

    "$BLENDER_PY" prepare_locked_review.py -- SOURCE.blend base.obj MAPS_DIR METADATA.json NEW_MANIFEST.json
    "$BLENDER_PY" apply_skin.py -- SOURCE.blend NEW_MANIFEST.json NEW_OUTPUT_DIR

The first command opens the staged blend, requires H_Body / H_Rig and a saved
metre-scale Cycles studio, verifies exact original source_id and UV corner
multiset on H_Skin, measures unmodified skin rest-world Z extent, checks actual
wardrobe object/material assignments and exact locked Git map blobs, and writes
a new manifest exclusively. It does not edit or save the blend. The second
command repeats material guards before actual rendering.

Current main 8390e05e builder creates body mesh and UV but no explicit
POINT INT source_id attribute in its current source. LEAD must stage that
attribute at original construction before rest/mesh edits and preserve original
skin quads; this tool will fail closed without it. Do not assign IDs after
topology changes or bypass the guard. No authoritative assembled starter blend
was supplied to H04 yet. No change to the chosen maps, father identity, or runtime.

Local Python 3.13.5: 8/8 new standard-library synthetic manifest tests plus
py_compile passed. Exact source/test blob IDs match local git hash-object.
Tests cover hashes/color spaces, required references, wardrobe metadata, existing
output, invalid height and UV digest, external input and missing texture.
No bpy/blender on this host; the Blender-dependent main path, actual wardrobe
and source mesh, renders and final tangent bake are still unexecuted here.

## G1.15 — reject hidden source-stage scenes

H02 a5f0d460 now durably includes the source-stage patch against main
8390e05e; H05 stage helper d1c94df6 is a **blob**, available in H05 draft
#1405 head b6f1a6c3. It assigns source_id before rest/topology edits.
H02 intentionally saves source-authoring.blend with body.hide_render=True;
that file is an A-pose fitting source, not a clothed beauty-review scene.
Both prepare and apply now reject body or bound wardrobe invisible in the
active view layer, including object render-hide, camera visibility,
excluded/render-hidden ancestor collections and holdout/indirect-only paths.
Viewport-only flags are not used to infer render visibility. A visible
alternative collection path is allowed. This does not prove actual camera
framing, surface coverage, occlusion, garment fit or final pose. Do not
unhide the intermediate source merely to pass the gate: assemble the real
clothed scene first. H14/LEAD own actual camera framing.

Local Python 3.13.5 py_compile and 10/10 standard-library mock visibility
cases passed; committed helper and test match local Git blob hashes exactly.
Blender itself is unavailable in this host; no actual scene/render test.

## G1.18 — exact H04 staging in the retained LEAD worktree

After H02's existing e9cda8b2 source runner and H03/H05/H06/H08 assembly,
use the actual visible, clothed post-rest source, not source-authoring.blend.
The H04 runner is not included in H02's archived inputs. Stage the exact
following files in a new directory without changing the assembled source,
existing worktree or chosen materials. Run in that retained Git worktree.
Set SOURCE to the actual assembled .blend, METADATA to the assembler's
explicit real bindings and approval references, and BLENDER_PY to the
executor's verified Python with bpy. Do not create placeholder metadata. METADATA now also requires reviewFrameObjects: an explicit list of ALL actual visible character mesh object names, including H_Body, bound wardrobe, shoes/wraps, face/eyes and groom (as applicable), excluding floor/studio/props. Do not use guessed example names.

```bash
set -euo pipefail
: "${SOURCE:?actual visible clothed post-rest blend}"
: "${METADATA:?actual assembler metadata JSON}"
: "${BLENDER_PY:?verified Blender Python}"
test -f "$SOURCE" && test -f "$METADATA"
h04=620f99a1d708a346c0bd73b72a9146053ad88213
h14frame=f9ed512c519e46c296ac5a02efb1473261f26866
h14=b568ca6c3bb21b820ce64bc396a56d1c89efd0e4
git cat-file -e "$h04^{commit}" || git fetch --no-tags origin "$h04"
git cat-file -e "$h14^{commit}" || git fetch --no-tags origin "$h14"
git cat-file -e "$h14frame^{commit}" || git fetch --no-tags origin "$h14frame"
stage=$(mktemp -d "${TMPDIR:-/tmp}/hero-h04.XXXXXXXX")
area=art-src/hero-v2/materials
git archive "$h04" "$area/apply_skin.py" "$area/prepare_locked_review.py" \
    "$area/starter_uv.py" "$area/review_visibility.py" \
    "$area/starter-review/baseColor.png" "$area/starter-review/orm.png" \
    "$area/starter-review/height-detail.png" | tar -xf - -C "$stage"
maps="$stage/$area/starter-review"
git cat-file blob d26635e9326e3cca30778fd7b9c00062b03cce09 > "$stage/base.obj"
test "$(git hash-object "$stage/base.obj")" = d26635e9326e3cca30778fd7b9c00062b03cce09
test "$(git hash-object "$maps/baseColor.png")" = 41c3e4b96336b51d07f4cb971294f7ddd9f3713f
test "$(git hash-object "$maps/orm.png")" = 379c5e60bbd469237e37f5e25a7a1f061eb690d6
test "$(git hash-object "$maps/height-detail.png")" = 6a489307565a8886d7569c34aeb640de93fcec64
test "$(git hash-object "$stage/$area/apply_skin.py")" = c14593ef5a2469318cafa0f95e4585371caaee75
test "$(git hash-object "$stage/$area/prepare_locked_review.py")" = 1b011375471533c21b74b8405c1c48d226226fd5
git show "$h14frame:art-src/hero-v2/variants/family_studio.py" > "$stage/$area/family_studio.py"
test "$(git hash-object "$stage/$area/family_studio.py")" = a3f7887eb52b2006ce680eaf22c83482d210f71a
printf 'H04 stage: %s\n' "$stage"
"$BLENDER_PY" "$stage/$area/prepare_locked_review.py" -- \
    "$SOURCE" "$stage/base.obj" "$maps" "$METADATA" "$stage/manifest.json"
"$BLENDER_PY" "$stage/$area/apply_skin.py" -- \
    "$SOURCE" "$stage/manifest.json" "$stage/review"
```

H04 G1.17 adds four hand closeups for a total of nine paired views. The
same camera locations, Euler angles and lens values are recorded for both
materials. H14/LEAD must verify actual full-body framing (including hair
and footwear), hand visibility and matched studio exposure. G1.19 supersedes the nominal full-body camera distance for the starter: reuse H14's exact evaluated-bounds helper, shared orthographic scale across four views, 8% planned margins, separate perspective closeups. Inspect actual frames for completeness; metadata completeness, Blender evaluation and camera output still require execution and review.
Record actual source/render/manifest SHA256 and the full review receipt.
Do not export the height-review blend as final art. Keep the pristine cage
read-only; after master sculpt/retopo changes, H04 rebakes to the actual
new UV rather than bypassing the locked-baseline guard.

All three map paths and exact Git blobs were retrieved from the pinned
H04 commit; the CC0 base blob was fetched directly (1,749,303 bytes).
A copied shot-plan helper was exercised in Python 3.13.5 with mock
vectors/bones: 9/5 view counts, repeatability, opposite directions,
finite JSON and missing-bone rejection passed. Not Blender geometry,
camera rotation, image coverage or actual rendering proof. The shell
sequence above is a handoff, not an executed Blender build here.

## G1.19 — reuse the H14 camera authority

The earlier 85mm / height*2.3 perspective framing was implicated in actual cropped feet/crowns (H16 7640361017). At a 36mm sensor width and a square frame, its nominal center-plane vertical coverage is only 0.9741*height, even without footwear, hair or depth. This is a geometric estimate, not a measurement of the new master. The starter now uses H14's pinned `family_studio.py` directly; the legacy five-view calibration remains unchanged. The exact helper is staged only in scratch, not copied to the H04 repository tree. Both material states use the same recorded projected bounds, scale, margins and camera plan. The assembler declares all visible character meshes; the code checks body and bound garment inclusion, uniqueness, mesh type and render visibility, but cannot infer omitted unlisted hair/eyes. No new maps, artwork, Blender execution or H01/H16 acceptance. Actual perspective closeups, camera constraints, evaluated mesh list and render framing remain to be verified on the assembled source.

## G1.20 — closeup filename regression corrected

Actual local Python 3.13.5 test of the copied G1.19 `capture` function revealed that the perspective-settings loop reused the outer shot-name variable. All five perspective closeups would have been written to the same `clip_end.png` path in each state. The fixed binder uses a distinct property_name variable. On mock camera/render calls: 18 calls, all nine distinct filenames in each state, nine identical A/B camera-geometry pairs; mesh-list positive and seven rejection cases also passed. This is not real Blender rendering or image verification. Use the successor staging pins above. No change to any map or the character source.

# HERO production scripts (real Blender, CC0 data)

```
bash scripts/hero/setup-blender.sh /tmp/tf-blender-venv          # official bpy 5.0.1 in a py3.11 venv (PyPI only)
PY=/tmp/tf-blender-venv/bin/python
$PY scripts/hero/build_hero_g1.py -- /abs/fresh/dir adult-male    # REAL character: .blend + GLB + 5 Cycles renders + receipt (adult-male | adult-female | child | toddler)
$PY scripts/hero/build_contract_dummy.py -- /abs/fresh/dir        # contract dummy (interface proof, not art)
$PY scripts/hero/g0/blender_roundtrip.py -- /abs/fresh/dir        # G0 tool smoke (from #1387, two fixes); python3 scripts/hero/g0/verify_receipt.py DIR
node scripts/hero/validate-glb.mjs file.glb                       # Khronos validator (npm i gltf-validator in a temp dir)
```
- Source data: `art-src/hero-v2/mh-cc0/` (CC0 subset of MakeHuman/MPFB2 data, PROVENANCE.md). `scripts/hero/mh_data.py` reads the data files itself; none of their GPL code is used.
- Game: `?herov2=hero-g1-adult-male` (or `hero-contract-dummy`) loads `assets/hero-v2/<name>.glb`, driven by the hero's own joints (`client/src/actors/hero-glb-live.ts`); `window.__tfHeroV2` has the counters.
- Contract / decisions / owners: `data/hero-v2/rig-contract.json`, `coord/HERO-NEXTGEN-LEAD.md`.

## Starter outfit (H08, LEAD executor)
`$BLENDER_PY scripts/hero/build_hero_g1.py -- OUT_DIR father-a starter` builds the father candidate A WITH the historic starter outfit instead of the underlayer
(linen shirt with long sleeves, wool trousers, leather belt + buckle, leather boots with a dark sole; `scripts/hero/hero_wardrobe.py`): shells grown from the body faces,
exact-plane hems, 11-21 mm loose, >= 5 mm clear of the skin, procedural greyscale weave / grain x colour factor (real-world tile size via per-face triplanar UV).
`render_views.py -- FILE.blend OUT_DIR back,side,feet,hands,torso,head-back` renders extra review views with the same studio light.
Game: `?herov2=hero-g1-father-a-starter`. Delivery paths: `art-src/hero-v2/wardrobe/`, `docs/hero/wardrobe/`.

## H15 LOD set (budget gate + exports)
```
# integrate existing #1399 gate (on this branch / after merge):
node --test scripts/hero/h15-budget.test.mjs scripts/hero/h15-lod-set.test.mjs
node scripts/hero/h15-budget.mjs client/public/assets/hero-v2/hero-g1-father-a-starter.glb high
# build high/medium/low from the live starter .blend (Cursor bpy executor):
$BLENDER_PY scripts/hero/h15_export_lod.py
node scripts/hero/h15-lod-set.mjs docs/hero/portability/lod/hero-g1-father-a-starter-lod-set.json
```
Opt-in in game: `?herov2=hero-g1-father-a-starter-high` (also `-medium` / `-low`). Same 53-bone drive skeleton as the master; material merge + decimate only. Master `hero-g1-father-a-starter.glb` unchanged.

## Hair + brows (H06, LEAD executor)
`hero_hair.py`: thin scalp shell + alpha-cut hair cards (flow radial from the crown with a side sweep, long on top / short at the sides and nape, fringe over the hairline) + brow ribbons;
procedural strand textures. `glb_patch.py` sets alphaMode MASK on the card materials after export (the Blender exporter writes BLEND). `build_all.sh` rebuilds the three
father candidates and the starter-outfit father, places files and regenerates `docs/hero/faces/fathers-candidates-sheet.png` (`contact_sheet.py`, Pillow).
Do not name committed renders `*face*.png`: `.gitignore` drops them (use `portrait`, `closeup`).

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

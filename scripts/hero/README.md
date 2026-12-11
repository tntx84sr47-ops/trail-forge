# HERO production scripts (real Blender)

```
bash scripts/hero/setup-blender.sh /tmp/tf-blender-venv          # official bpy 5.0.1 in a py3.11 venv (PyPI only)
PY=/tmp/tf-blender-venv/bin/python
$PY scripts/hero/g0/blender_roundtrip.py -- /abs/fresh/dir        # G0 tool smoke (from #1387, two fixes), then:
python3 scripts/hero/g0/verify_receipt.py /abs/fresh/dir
$PY scripts/hero/build_contract_dummy.py -- /abs/fresh/dir        # contract dummy: .blend + GLB + 4 Cycles renders + receipt
node scripts/hero/validate-glb.mjs file.glb                       # Khronos validator (npm i gltf-validator in a temp dir)
```
Game: `?herov2=hero-contract-dummy` (loads `assets/hero-v2/<name>.glb`, driven by the hero's own joints, `client/src/actors/hero-glb-live.ts`); `window.__tfHeroV2` has the counters.
Contract: `data/hero-v2/rig-contract.json`. Decisions and owners: `coord/HERO-NEXTGEN-LEAD.md`.

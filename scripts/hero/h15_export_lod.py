#!/usr/bin/env python3
"""H15: export high/medium/low gameplay LODs from the existing father-a-starter .blend.

Uses the live Blender executor (bpy). Does not invent a second runtime — outputs are
opt-in GLBs for `?herov2=` / H15 lod-set preflight. Source master blend is never overwritten.
"""
from __future__ import annotations

import json
import shutil
import struct
import sys
from hashlib import sha256
from pathlib import Path

import bpy

# Remap body material_index → reduced slot list (names for remaining slots).
# Original slots: 0 Skin, 1 Shirt, 2 Trousers, 3 Eye, 4 Lashes, 5 Hair, 6 Belt, 7 Boots, 8 Metal, 9 Sole, 10 HairCards, 11 Brows
HIGH_MAP = {
    0: 0,  # Skin
    1: 1,  # Shirt → Cloth
    2: 1,  # Trousers → Cloth
    3: 2,  # Eye
    4: 2,  # Lashes → Eye
    5: 3,  # Hair scalp
    6: 4,  # Belt → Hardware
    7: 5,  # Boots → Footwear
    8: 4,  # Metal → Hardware
    9: 5,  # Sole → Footwear
    10: 6,  # HairCards
    11: 7,  # Brows
}
HIGH_NAMES = ["H_Skin", "H_Cloth", "H_Eye", "H_Hair", "H_Hardware", "H_Footwear", "H_HairCards", "H_Brows"]

MEDIUM_MAP = {
    0: 0,  # Skin
    1: 1,  # Cloth
    2: 1,
    3: 0,  # Eye → Skin (lose iris colour at medium — budget)
    4: 0,
    5: 0,  # Scalp → Skin
    6: 1,  # Hardware → Cloth
    7: 2,  # Footwear
    8: 1,
    9: 2,
    10: 3,  # HairCards
    11: 3,  # Brows → HairCards (same MASK family)
}
MEDIUM_NAMES = ["H_Skin", "H_Cloth", "H_Footwear", "H_HairCards"]

LOW_MAP = {
    0: 0,
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
    7: 0,
    8: 0,
    9: 0,
    10: 1,  # HairCards
    11: 1,
}
LOW_NAMES = ["H_Body", "H_HairCards"]


def _set_alpha_mask(path: Path, names: set[str], cutoff: float = 0.4) -> int:
    data = path.read_bytes()
    magic, version, _length = struct.unpack("<4sII", data[:12])
    if magic != b"glTF" or version != 2:
        raise ValueError("not a GLB 2.0")
    jlen, jtype = struct.unpack("<II", data[12:20])
    if jtype != 0x4E4F534A:
        raise ValueError("first chunk is not JSON")
    doc = json.loads(data[20 : 20 + jlen])
    rest = data[20 + jlen :]
    n = 0
    for m in doc.get("materials", []):
        if m.get("name") in names:
            m["alphaMode"] = "MASK"
            m["alphaCutoff"] = cutoff
            n += 1
    body = json.dumps(doc, separators=(",", ":")).encode("utf-8")
    body += b" " * (-len(body) % 4)
    out = struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(body) + len(rest))
    out += struct.pack("<II", len(body), 0x4E4F534A) + body + rest
    path.write_bytes(out)
    return n


def _reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def _open(blend: Path):
    _reset()
    bpy.ops.wm.open_mainfile(filepath=str(blend))


def _body():
    obj = bpy.data.objects.get("H_Body")
    if not obj or obj.type != "MESH":
        raise RuntimeError("H_Body mesh missing")
    return obj


def _apply_remap(obj, index_map: dict[int, int], names: list[str]):
    me = obj.data
    # Save old indices BEFORE clearing slots (Blender resets polygon material_index on clear).
    old_indices = [p.material_index for p in me.polygons]
    src_for_new: dict[int, bpy.types.Material] = {}
    for old_i, new_i in index_map.items():
        if new_i in src_for_new:
            continue
        if old_i < len(obj.material_slots) and obj.material_slots[old_i].material:
            src_for_new[new_i] = obj.material_slots[old_i].material
    obj.data.materials.clear()
    for i, name in enumerate(names):
        src = src_for_new.get(i)
        mat = bpy.data.materials.new(name) if src is None else src.copy()
        # Force exact name (Blender may append .001 when the original still exists).
        if mat.name != name:
            conflict = bpy.data.materials.get(name)
            if conflict and conflict != mat:
                conflict.name = name + "_src"
            mat.name = name
        obj.data.materials.append(mat)
    for p, old_i in zip(me.polygons, old_indices):
        p.material_index = index_map.get(old_i, 0)


def _decimate(obj, ratio: float):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    # Apply Decimate as the only deform step, then restore Armature (avoids
    # "modifier was not first" corruption on skinned meshes).
    saved = []
    for mod in list(obj.modifiers):
        if mod.type == "ARMATURE":
            saved.append((mod.name, mod.object))
            obj.modifiers.remove(mod)
    dec = obj.modifiers.new(name="H15_LOD", type="DECIMATE")
    dec.ratio = ratio
    bpy.ops.object.modifier_apply(modifier=dec.name)
    for name, target in saved:
        arm = obj.modifiers.new(name=name or "Armature", type="ARMATURE")
        arm.object = target


def _export(glb: Path, mask_names: set[str]):
    arm = bpy.data.objects.get("H_Rig")
    body = _body()
    # Drop studio floor if present
    floor = bpy.data.objects.get("Plane")
    if floor:
        bpy.data.objects.remove(floor, do_unlink=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in [arm, body]:
        if o:
            o.select_set(True)
    # include socket empties under armature
    if arm:
        for child in arm.children:
            if child.type == "EMPTY":
                child.select_set(True)
    glb.parent.mkdir(parents=True, exist_ok=True)
    res = bpy.ops.export_scene.gltf(
        filepath=str(glb),
        export_format="GLB",
        use_selection=True,
        export_skins=True,
        export_animations=False,
        export_yup=True,
        export_image_format="AUTO",
    )
    if "FINISHED" not in res or not glb.is_file():
        raise RuntimeError(f"GLB export failed: {res}")
    if mask_names:
        n = _set_alpha_mask(glb, mask_names, 0.4)
        if n < len(mask_names):
            raise RuntimeError(f"alpha-mask patch expected {len(mask_names)} got {n}: {mask_names}")


def build(blend: Path, out_dir: Path) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    tiers = []

    # HIGH — material merge only
    _open(blend)
    body = _body()
    _apply_remap(body, HIGH_MAP, HIGH_NAMES)
    high = out_dir / "hero-g1-father-a-starter-high.glb"
    _export(high, {"H_HairCards", "H_Brows"})
    tiers.append(("high", high))

    # MEDIUM — fewer mats + mild decimate
    _open(blend)
    body = _body()
    _apply_remap(body, MEDIUM_MAP, MEDIUM_NAMES)
    _decimate(body, 0.55)
    med = out_dir / "hero-g1-father-a-starter-medium.glb"
    _export(med, {"H_HairCards"})
    tiers.append(("medium", med))

    # LOW — 2 mats + stronger decimate
    _open(blend)
    body = _body()
    _apply_remap(body, LOW_MAP, LOW_NAMES)
    _decimate(body, 0.18)
    low = out_dir / "hero-g1-father-a-starter-low.glb"
    _export(low, {"H_HairCards"})
    tiers.append(("low", low))

    manifest = {
        "schema": "hero-lod-set/1",
        "character": "hero-g1-father-a-starter",
        "sourceBlend": str(blend),
        "tiers": {},
        "requiredMorphsShared": [],
    }
    for tier, path in tiers:
        digest = sha256(path.read_bytes()).hexdigest()
        manifest["tiers"][tier] = {
            "file": path.name,
            "sha256": digest,
            "requiredMorphs": [],
        }
    # Keep a copy of the high tier as gameplay opt-in sibling (same master identity).
    gameplay = Path("client/public/assets/hero-v2")
    for tier, path in tiers:
        shutil.copy2(path, gameplay / path.name)
    (out_dir / "hero-g1-father-a-starter-lod-set.json").write_text(json.dumps(manifest, indent=2) + "\n")
    return manifest


def main(argv: list[str]) -> int:
    blend = Path(argv[1] if len(argv) > 1 else "art-src/hero-v2/wardrobe/hero-g1-father-a-starter.blend")
    out = Path(argv[2] if len(argv) > 2 else "docs/hero/portability/lod")
    if not blend.is_file():
        print("missing blend", blend, file=sys.stderr)
        return 2
    manifest = build(blend.resolve(), out.resolve())
    print(json.dumps({"status": "EXPORTED", "manifest": manifest}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))

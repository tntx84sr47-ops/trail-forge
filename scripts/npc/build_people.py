"""Realistic villagers on the MakeHuman game_engine skeleton (the hero rig), built with real Blender.

Does not write hero assets and does not import any MakeHuman/MPFB code (GPL). The body, weights and
skeleton are the CC0 data already vendored for the hero (scripts/hero/mh_data.py). Clothing is a
separate mesh. One linen weave is shared by every garment. Hair is a few alpha cards. Three LODs.
Motion is CMU mocap retargeted by scripts/npc/amc_fk.py onto that skeleton, including the real finger bones.

Run: /path/to/blender --background --python scripts/npc/build_people.py -- client/public/assets/npc
"""
import json
import sys
from pathlib import Path

import bpy
import bmesh
import numpy as np
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "hero"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_hero_g1 as g  # noqa: E402
import hero_wardrobe as hw  # noqa: E402
import amc_fk  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
MOCAP = ROOT / "data" / "npc" / "mocap"

# height and proportions stay at 0.5: those target files are not in the vendored CC0 subset.
# gender / age / a little weight are, and they are what make a man, a woman, an elder and a child different people.
PRESETS = {
    "man": dict(gender=1.0, age=0.50, muscle=0.50, weight=0.50, height=0.50, proportions=0.50, cloth=(0.45, 0.28, 0.16), hair=(0.12, 0.08, 0.05)),
    "woman": dict(gender=0.0, age=0.50, muscle=0.50, weight=0.50, height=0.50, proportions=0.50, cloth=(0.20, 0.32, 0.28), hair=(0.25, 0.14, 0.08)),
    "elder": dict(gender=1.0, age=0.85, muscle=0.50, weight=0.50, height=0.50, proportions=0.50, cloth=(0.32, 0.30, 0.28), hair=(0.55, 0.52, 0.48)),
    "child": dict(gender=0.40, age=0.17, muscle=0.50, weight=0.50, height=0.50, proportions=0.50, cloth=(0.55, 0.32, 0.22), hair=(0.18, 0.10, 0.06)),
}
CLIPS = {
    "walk": ("07.asf", "walk.amc", 2, 36),
    "run": ("09.asf", "run.amc", 2, 30),
    "turn": ("07.asf", "turn.amc", 2, 32),
    "talk": ("15.asf", "talk.amc", 3, 30),
    "idle": ("15.asf", "idle.amc", 3, 24),
}
# extra finger curl (radians, local X) on top of the retarget. CMU's finger DOF barely moves; the thumb does.
FINGER = {
    "idle": 0.35, "walk": 0.7, "run": 0.85, "turn": 0.45, "talk": 0.25,
}
POINT = ("middle_01_l", "middle_01_r", "ring_01_l", "ring_01_r", "pinky_01_l", "pinky_01_r")


def require(ok, msg):
    if not ok:
        raise RuntimeError(msg)


def linen_image():
    arr = hw.weave_texture(size=256, pitch=10, seed=11)
    # a little warmer, so it reads as linen rather than grey noise
    arr = np.clip(arr * np.array([1.05, 0.98, 0.88]), 0, 1)
    img = g.pixels_image("N_Linen", arr)
    return img


def save_png(img, path: Path):
    img.filepath_raw = str(path)
    img.file_format = "PNG"
    img.save()


def hair_cards(arm, color):
    head = arm.data.bones["head"]
    origin = arm.matrix_world @ head.head_local
    me = bpy.data.meshes.new("N_Hair")
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    cards = 10
    for i in range(cards):
        a = (i / cards) * 6.28318
        x, y = 0.055 * np.cos(a), 0.055 * np.sin(a)
        h = 0.09 if i % 3 else 0.14
        vs = [bm.verts.new(origin + Vector((x * 0.3, y * 0.3, 0.02))),
              bm.verts.new(origin + Vector((x, y, 0.04))),
              bm.verts.new(origin + Vector((x * 0.85, y * 0.85, 0.04 + h))),
              bm.verts.new(origin + Vector((x * 0.15, y * 0.15, 0.03 + h * 0.7)))]
        f = bm.faces.new(vs)
        for lp, uv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            lp[uvl].uv = uv
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("N_Hair", me)
    bpy.context.scene.collection.objects.link(ob)
    tex = np.zeros((64, 16, 4), np.float32)
    tex[:, :, :3] = color
    tex[:, :, 3] = 0.0
    tex[4:60, 3:13, 3] = 1.0
    img = g.pixels_image("N_HairTex", tex, alpha=True)
    mat = g.cutout_material("N_HairCards", img, 0.7)
    me.materials.append(mat)
    vg = ob.vertex_groups.new(name="head")
    vg.add(list(range(len(me.vertices))), 1.0, "REPLACE")
    mod = ob.modifiers.new("H_Skin", "ARMATURE")
    mod.object = arm
    ob.parent = arm
    return ob


def separate_materials(body, arm):
    """Clothing becomes its own mesh. Skin stays on the body. Both keep the skeleton."""
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.separate(type="MATERIAL")
    bpy.ops.object.mode_set(mode="OBJECT")
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for o in meshes:
        if o == body:
            continue
        if not any(m.type == "ARMATURE" for m in o.modifiers):
            m = o.modifiers.new("H_Skin", "ARMATURE")
            m.object = arm
        o.parent = arm
    return meshes


def tint_cloth(img, rgb):
    """One shared weave; the glTF baseColorFactor carries the garment colour."""
    m = g.detail_material("N_Cloth", img, rgb, 0.86, 0.0)
    return m


def retint(obj, img, rgb):
    if not obj.data.materials:
        return
    # skin and eyes keep their materials; cloth slots are replaced by the shared weave
    name = obj.data.materials[0].name if obj.data.materials else ""
    if name in ("H_Tee", "H_Trunks", "H_Shirt", "H_Trousers"):
        obj.data.materials[0] = tint_cloth(img, rgb if "Tee" in name or "Shirt" in name else tuple(c * 0.72 for c in rgb))


def finger_root(name: str) -> bool:
    return any(name.startswith(p) for p in ("index_01", "middle_01", "ring_01", "pinky_01", "thumb_01"))


def apply_clip(arm, frames, name, finger):
    from mathutils import Quaternion
    if arm.animation_data is None:
        arm.animation_data_create()
    action = bpy.data.actions.new(name)
    arm.animation_data.action = action
    if hasattr(arm.animation_data, "action_slot") and getattr(action, "slots", None):
        try:
            arm.animation_data.action_slot = action.slots[0]
        except Exception:
            pass
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm.pose.bones:
        pb.rotation_mode = "QUATERNION"
    for fi, dirs in enumerate(frames):
        frame = fi + 1
        for bone, direction in dirs.items():
            if bone not in arm.pose.bones:
                continue
            g.aim(arm, bone, Vector(direction))
        point = name == "talk" and (fi % 16) < 8
        for pb in arm.pose.bones:
            if not finger_root(pb.name):
                continue
            curl = finger
            if point and pb.name.startswith(("middle", "ring", "pinky")):
                curl = 1.2
            elif point and pb.name.startswith("index"):
                curl = 0.15
            if pb.name.startswith("thumb"):
                curl *= 0.6
            pb.rotation_quaternion = pb.rotation_quaternion @ Quaternion(Vector((1, 0, 0)), curl)
        for pb in arm.pose.bones:
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)
    bpy.ops.object.mode_set(mode="OBJECT")
    return action


def decimate(objs, ratio):
    for o in objs:
        if o.type != "MESH":
            continue
        m = o.modifiers.new("N_Lod", "DECIMATE")
        m.ratio = ratio
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier="N_Lod")


def polycount(objs):
    return sum(len(o.data.polygons) for o in objs if o.type == "MESH")


def export(path, arm, objs, animations):
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    for o in objs:
        o.select_set(True)
    res = bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", use_selection=True,
        export_skins=True, export_animations=animations, export_yup=True,
        export_animation_mode="ACTIONS" if animations else "ACTIONS",
        export_image_format="AUTO",
    )
    require("FINISHED" in res and path.is_file(), f"export failed {path}")


def crowd_from(objs, arm, path):
    """One static low mesh for instancing. No skeleton."""
    bpy.ops.object.select_all(action="DESELECT")
    first = None
    for o in objs:
        if o.type != "MESH" or o.name.startswith("N_Hair"):
            continue
        o.select_set(True)
        first = o
    if first is None:
        return 0
    bpy.context.view_layer.objects.active = first
    for o in list(objs):
        if o.type == "MESH" and o != first and not o.name.startswith("N_Hair"):
            pass
    bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    for m in list(joined.modifiers):
        if m.type == "ARMATURE":
            bpy.ops.object.modifier_apply(modifier=m.name)
    decimate([joined], 0.04)
    bpy.ops.object.select_all(action="DESELECT")
    joined.select_set(True)
    res = bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", use_selection=True,
        export_skins=False, export_animations=False, export_yup=True, export_image_format="AUTO",
    )
    require("FINISHED" in res, "crowd export failed")
    return len(joined.data.polygons)


def build_one(preset, spec, out: Path, with_clips: bool):
    g.PRESETS[preset] = {k: spec[k] for k in ("gender", "age", "muscle", "weight", "height", "proportions")}
    bpy.ops.wm.read_factory_settings(use_empty=True)
    img = linen_image()
    if preset == "man":
        save_png(img, out / "linen.png")
    body, arm, height, _used, eyes, _fspec = g.build(preset)
    g.arms_down_rest(body, arm)
    g.add_underlayer_and_eyes(body, arm, height, eyes, None, None)
    hair = hair_cards(arm, spec["hair"])
    meshes = separate_materials(body, arm)
    for o in meshes:
        retint(o, img, spec["cloth"])
    actions = []
    if with_clips:
        for name, (asf, amc, stride, limit) in CLIPS.items():
            frames = amc_fk.clip_directions(str(MOCAP / asf), str(MOCAP / amc), stride, limit)
            actions.append(apply_clip(arm, frames, name, FINGER[name]))
    lod0 = polycount(meshes + [hair])
    path0 = out / f"{preset}-lod0.glb"
    export(path0, arm, meshes + [hair], with_clips)
    # lod1: decimate in place (the lod0 file is already written)
    decimate([o for o in meshes + [hair] if o.type == "MESH"], 0.32)
    lod1 = polycount(meshes + [hair])
    path1 = out / f"{preset}-lod1.glb"
    export(path1, arm, meshes + [hair], with_clips)
    crowd = 0
    if preset == "man":
        crowd = crowd_from(meshes, arm, out / "crowd.glb")
    return {"preset": preset, "height_m": round(height, 3), "lod0": lod0, "lod1": lod1, "crowd": crowd, "bones": len(arm.data.bones), "clips": [a.name for a in actions]}


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = Path(args[0] if args else "client/public/assets/npc")
    if not out.is_absolute():
        out = ROOT / out
    out.mkdir(parents=True, exist_ok=True)
    only = args[1] if len(args) > 1 else None
    report = []
    for name, spec in PRESETS.items():
        if only and name != only:
            continue
        row = build_one(name, spec, out, with_clips=True)
        report.append(row)
        print("NPC_BUILT", json.dumps(row))
    # the weave file is already on disk; GLBs carry their own copy and the loader shares one texture
    manifest = {
        "skeleton": "makehuman-game-engine",
        "heroBones": list(amc_fk.HERO_SPEC_BONES),
        "note": "Same game_engine bone names hero-glb-live SPEC_MH copies. bc-5ffd7972 was not readable from this session; this is the published contract in the repo.",
        "presets": report,
        "clips": list(CLIPS),
        "mocap": "CMU Graphics Lab subjects 07, 09, 15 (data/npc/mocap/LICENSE.txt)",
        "atlas": "linen.png",
    }
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    (ROOT / "data" / "npc" / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print("NPC_DONE", json.dumps({"presets": [r["preset"] for r in report]}))


if __name__ == "__main__":
    main()

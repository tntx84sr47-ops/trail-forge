"""HERO H10 contract dummy: a REAL Blender build of the rig contract (data/hero-v2/rig-contract.json).

It is NOT character art. It is one skinned box-and-cylinder dummy bound to the 12 contract bones, with the 10 gear sockets as
empties, so the whole production line can be proven with real tools: .blend source -> glTF/GLB -> Khronos validation -> Cycles CPU renders
-> game integration (`?herov2=1`, client/src/actors/hero-glb-live.ts). A real body (H02), head (H03), hands/feet (H07), wardrobe (H08)
replace the dummy mesh and keep the same bones, names and rest positions.

Run (see scripts/hero/setup-blender.sh):
    $BLENDER_PY scripts/hero/build_contract_dummy.py -- OUT_DIR
OUT_DIR gets: hero-contract-dummy.blend, hero-contract-dummy.glb, renders/*.png, receipt.json
"""
import hashlib
import json
import math
import platform
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
CONTRACT = json.loads((ROOT / "data/hero-v2/rig-contract.json").read_text(encoding="utf-8"))


def require(ok, msg):
    if not ok:
        raise RuntimeError(msg)


def to_blender(v):
    """game (x, y up, z front) -> Blender (x, -z, y): Blender is Z-up and faces -Y."""
    return Vector((v[0], -v[2], v[1]))


def sha(path):
    return {"bytes": path.stat().st_size, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}


def build_armature():
    """Bones with the contract names; positions are accumulated from the parent-relative game positions."""
    by_name = {b["name"]: b for b in CONTRACT["bones"]}
    world = {}

    def world_of(name):
        if name in world:
            return world[name]
        b = by_name[name]
        base = world_of(b["parent"]) if b["parent"] else Vector((0, 0, 0))
        world[name] = base + Vector(b["position"])
        return world[name]

    for n in by_name:
        world_of(n)
    arm_data = bpy.data.armatures.new("H_Rig")
    arm = bpy.data.objects.new("H_Rig", arm_data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    created = {}
    for b in CONTRACT["bones"]:
        eb = arm_data.edit_bones.new(b["name"])
        head = world[b["name"]]
        if "tail_to" in b:
            tail = world[b["tail_to"]]
        else:
            tail = head + Vector(b["tail_offset"])
        eb.head, eb.tail = to_blender(head), to_blender(tail)
        eb.roll = 0.0
        created[b["name"]] = eb
    for b in CONTRACT["bones"]:
        if b["parent"]:
            created[b["name"]].parent = created[b["parent"]]
            # not connected: the child head sits at the parent-relative contract position, which is the parent's tail only for chains
    bpy.ops.object.mode_set(mode="OBJECT")
    return arm, world


def segment_mesh(name, p0, p1, r0, r1, bone, arm, sides=10):
    """A tapered cylinder between two game-space points, fully weighted to one bone (the dummy is rigid on purpose)."""
    a, b = to_blender(p0), to_blender(p1)
    d = b - a
    length = d.length
    bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=r0, radius2=r1, depth=length, end_fill_type="NGON", location=(a + b) / 2)
    ob = bpy.context.object
    ob.name = name
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    g = ob.vertex_groups.new(name=bone)
    g.add(list(range(len(ob.data.vertices))), 1.0, "REPLACE")
    return ob


def box_mesh(name, center, size, bone):
    bpy.ops.mesh.primitive_cube_add(size=1, location=to_blender(center))
    ob = bpy.context.object
    ob.name = name
    ob.scale = (size[0], size[2], size[1])  # game (x, y, z) -> Blender (x, z, y)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    g = ob.vertex_groups.new(name=bone)
    g.add(list(range(len(ob.data.vertices))), 1.0, "REPLACE")
    return ob


def build_dummy(arm, world):
    w = world
    parts = []
    t0 = w["H_torso"]
    head = w["H_head"]
    # pelvis + chest on the torso bone, neck+head on the head bone
    parts.append(box_mesh("pelvis", t0 + Vector((0, 0.04, 0)), (0.34, 0.24, 0.20), "H_torso"))
    parts.append(segment_mesh("chest", t0 + Vector((0, 0.18, 0)), head - Vector((0, 0.05, 0)), 0.19, 0.20, "H_torso", arm, 16))
    parts.append(segment_mesh("neck", head - Vector((0, 0.08, 0)), head + Vector((0, 0.07, 0)), 0.055, 0.050, "H_head", arm, 10))
    parts.append(segment_mesh("skull", head + Vector((0, 0.05, 0)), head + Vector((0, 0.24, 0)), 0.095, 0.085, "H_head", arm, 14))
    for side, sgn in (("L", -1), ("R", 1)):
        sh, el = w[f"H_arm{side}_shoulder"], w[f"H_arm{side}_elbow"]
        wrist = el + Vector((0, -0.300, 0))
        parts.append(segment_mesh(f"upperarm_{side}", sh, el, 0.055, 0.045, f"H_arm{side}_shoulder", arm))
        parts.append(segment_mesh(f"forearm_{side}", el, wrist, 0.045, 0.036, f"H_arm{side}_elbow", arm))
        parts.append(box_mesh(f"hand_{side}", wrist + Vector((0, -0.045, 0.01)), (0.075, 0.10, 0.03), f"H_arm{side}_elbow"))
        hip, kn, ft = w[f"H_leg{side}_hip"], w[f"H_leg{side}_knee"], w[f"H_leg{side}_foot"]
        parts.append(segment_mesh(f"thigh_{side}", hip, kn, 0.085, 0.060, f"H_leg{side}_hip", arm))
        parts.append(segment_mesh(f"shin_{side}", kn, ft, 0.060, 0.045, f"H_leg{side}_knee", arm))
        parts.append(box_mesh(f"foot_{side}", ft + Vector((0, -0.045, 0.06)), (0.09, 0.08, 0.26), f"H_leg{side}_foot"))
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    body = bpy.context.object
    body.name = "H_ContractDummy"
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02)
    bpy.ops.object.mode_set(mode="OBJECT")
    mat = bpy.data.materials.new("H_DummyGrey")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.62, 0.55, 0.47, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.8
    body.data.materials.append(mat)
    for poly in body.data.polygons:
        poly.use_smooth = True
    mod = body.modifiers.new("H_Skin", "ARMATURE")
    mod.object = arm
    body.parent = arm
    body.parent_type = "OBJECT"
    return body


def build_sockets(arm, world):
    """Empties at the contract positions, parented to their bones (Blender keeps them where they are: parent_set computes the inverse)."""
    made = []
    for s in CONTRACT["sockets"]:
        e = bpy.data.objects.new(s["name"], None)
        e.empty_display_type = "ARROWS"
        e.empty_display_size = 0.05
        bpy.context.scene.collection.objects.link(e)
        e.location = to_blender(world[s["bone"]] + Vector(s["position"]))
        bpy.context.view_layer.update()
        bpy.ops.object.select_all(action="DESELECT")
        e.select_set(True)
        arm.select_set(True)
        bpy.context.view_layer.objects.active = arm
        arm.data.bones.active = arm.data.bones[s["bone"]]
        bpy.ops.object.parent_set(type="BONE")
        made.append(e)
    return made


def studio(scene):
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 640, 960
    scene.render.image_settings.file_format = "PNG"
    world = bpy.data.worlds.new("H_Studio")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.20, 0.22, 0.26, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 0))
    floor = bpy.context.object
    floor.name = "H_Floor"
    fm = bpy.data.materials.new("H_FloorMat")
    fm.use_nodes = True
    fm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.30, 0.34, 0.26, 1)
    floor.data.materials.append(fm)
    for name, loc, energy, size in (("Key", (2.5, -3.0, 3.2), 520, 3.0), ("Fill", (-3.0, -2.0, 1.8), 150, 4.0), ("Rim", (0.5, 3.0, 2.8), 260, 2.0)):
        bpy.ops.object.light_add(type="AREA", location=loc)
        L = bpy.context.object
        L.name = "H_" + name
        L.rotation_euler = (Vector((0, 0, 0.95)) - L.location).to_track_quat("-Z", "Y").to_euler()
        L.data.energy, L.data.size = energy, size
    bpy.ops.object.camera_add()
    cam = bpy.context.object
    cam.name = "H_Camera"
    cam.data.lens = 70
    scene.camera = cam
    return cam, floor


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    require(len(args) == 1, "usage: build_contract_dummy.py -- OUT_DIR")
    out = Path(args[0]).expanduser().resolve()
    (out / "renders").mkdir(parents=True, exist_ok=True)
    blend, glb = out / "hero-contract-dummy.blend", out / "hero-contract-dummy.glb"
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    arm, world = build_armature()
    body = build_dummy(arm, world)
    sockets = build_sockets(arm, world)
    require(len(body.data.uv_layers) > 0, "no UV")
    require(all(any(g.weight > 0 for g in v.groups) for v in body.data.vertices), "unweighted vertex")
    bpy.ops.wm.save_as_mainfile(filepath=str(blend), compress=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in [arm, body, *sockets]:
        o.select_set(True)
    res = bpy.ops.export_scene.gltf(filepath=str(glb), export_format="GLB", use_selection=True, export_apply=False, export_skins=True,
                                    export_animations=False, export_yup=True)
    require("FINISHED" in res and glb.is_file(), "GLB export failed")
    # renders: four fixed views of the exported source, Cycles CPU
    cam, floor = studio(scene)
    views = {"front": (0, -5.2, 1.05), "side": (5.2, 0, 1.05), "back": (0, 5.2, 1.05), "three-quarter": (3.7, -3.7, 1.25)}
    for name, loc in views.items():
        cam.location = Vector(loc)
        cam.rotation_euler = (Vector((0, 0, 0.95)) - cam.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(out / "renders" / f"contract-dummy-{name}.png")
        bpy.ops.render.render(write_still=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend), compress=True)  # keep the studio too: the .blend opens ready to render
    receipt = {
        "status": "BUILT_CONTRACT_DUMMY",
        "contract": CONTRACT["contract"],
        "blender": bpy.app.version_string,
        "platform": platform.platform(),
        "renderer": "Cycles CPU",
        "bones": [b["name"] for b in CONTRACT["bones"]],
        "sockets": [s["name"] for s in CONTRACT["sockets"]],
        "vertices": len(body.data.vertices),
        "polygons": len(body.data.polygons),
        "files": {p.name: sha(p) for p in [blend, glb, *sorted((out / "renders").glob("*.png"))]},
        "is_art": False,
        "note": "contract dummy for the production line, not character art",
    }
    (out / "receipt.json").write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
    print("HERO_CONTRACT_DUMMY", json.dumps(receipt, sort_keys=True))


if __name__ == "__main__":
    main()

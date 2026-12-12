"""HERO G1 prototype: ONE real human-proportioned skinned character from CC0 data, built with real Blender (bpy).

Source of truth = the CC0 MakeHuman/MPFB2 data (base mesh, macro targets, game_engine rig, weights) read by scripts/hero/mh_data.py (no GPL code).
What this script adds, all ours: A-pose -> arms-down REST pose bake, feet on the ground (metres), a thin underlayer (tee + trunks) as offset shells
so the nude base never appears, simple eyes (white + iris, H05 replaces them), skin/cloth materials, contract sockets, GLB export, Cycles CPU renders.
It is the H02/H14 production line proof on the real source, NOT final art: no hair, no face detail targets, flat skin colour.

Run:  $BLENDER_PY scripts/hero/build_hero_g1.py -- OUT_DIR [adult-male|adult-female|child|toddler]
"""
import hashlib
import json
import math
import platform
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mh_data as mh  # noqa: E402

PRESETS = {
    # gender 1 male .. 0 female, age 0 baby / .1875 child / .5 young adult / 1 old (MakeHuman macro scale), see mh_data.blend_targets
    "adult-male": dict(gender=1.0, age=0.5, muscle=0.5, weight=0.5, height=0.5, proportions=0.5),
    "adult-female": dict(gender=0.0, age=0.5, muscle=0.5, weight=0.5, height=0.5, proportions=0.5),
    "child": dict(gender=0.5, age=0.17, muscle=0.5, weight=0.5, height=0.5, proportions=0.5),
    "toddler": dict(gender=0.5, age=0.06, muscle=0.5, weight=0.5, height=0.5, proportions=0.5),
}
SKIN = (0.62, 0.42, 0.32, 1.0)


def require(ok, msg):
    if not ok:
        raise RuntimeError(msg)


def sha(path):
    return {"bytes": path.stat().st_size, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}


def material(name, color, rough=0.6, sss=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = color
    b.inputs["Roughness"].default_value = rough
    if "Subsurface Weight" in b.inputs:
        b.inputs["Subsurface Weight"].default_value = sss
    return m


def build(preset):
    V, VT, groups = mh.load_obj(mh.data_dir() / "3dobjs" / "base.obj")
    blends = mh.blend_targets(**PRESETS[preset])
    Vd, used = mh.deformed_vertices(V, blends)
    missing = [u for u in used if u[2] == "MISSING"]
    require(not missing, f"missing targets: {missing}")
    # obj (dm, Y up, +Z front) -> Blender metres (x, -z, y), feet on the ground, centred on x
    ys = [v[1] for v in Vd[:13380]]
    foot = min(ys)
    def B(v):
        return Vector((v[0] * mh.DM, -v[2] * mh.DM, (v[1] - foot) * mh.DM))
    Vb = [B(v) for v in Vd]
    height = (max(ys) - foot) * mh.DM
    # body mesh
    faces = groups["body"]
    me = bpy.data.meshes.new("H_Body")
    me.from_pydata([tuple(Vb[i]) for i in range(13380)], [], [[i for i, _ in f] for f in faces])
    me.update()
    uv = me.uv_layers.new(name="UVMap")
    li = 0
    for f in faces:
        for _, t in f:
            uv.data[li].uv = VT[t] if t >= 0 else (0, 0)
            li += 1
    body = bpy.data.objects.new("H_Body", me)
    bpy.context.scene.collection.objects.link(body)
    for p in me.polygons:
        p.use_smooth = True
    # armature from the CC0 rig json: heads/tails from the (deformed) joint helper cubes
    rig = mh.rig_json("game_engine")
    def pos(spec):
        if spec["strategy"] == "CUBE":
            return B(mh.cube_center(Vd, groups, spec["cube_name"]))
        idx = spec["vertex_indices"]
        return B(tuple(sum(Vd[i][k] for i in idx) / len(idx) for k in range(3)))
    arm_data = bpy.data.armatures.new("H_Rig")
    arm = bpy.data.objects.new("H_Rig", arm_data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    eb = {}
    for name, b in rig.items():
        e = arm_data.edit_bones.new(name)
        e.head, e.tail = pos(b["head"]), pos(b["tail"])
        if (e.tail - e.head).length < 1e-4:
            e.tail = e.head + Vector((0, 0, 0.01))
        e.roll = b.get("roll", 0.0)
        eb[name] = e
    for name, b in rig.items():
        if b["parent"]:
            eb[name].parent = eb[b["parent"]]
    bpy.ops.object.mode_set(mode="OBJECT")
    # weights (CC0 json): vertex index -> weight; the body mesh keeps indices 0..13379
    W = mh.weights_json("game_engine")
    for bone, lst in W.items():
        g = body.vertex_groups.new(name=bone)
        for vi, w in lst:
            if vi < 13380 and w > 1e-4:
                g.add([vi], w, "ADD")
    mod = body.modifiers.new("H_Skin", "ARMATURE")
    mod.object = arm
    body.parent = arm
    joints = {n: (pos(b["head"]), pos(b["tail"])) for n, b in rig.items()}
    eyes = {s: B(mh.cube_center(Vd, groups, f"joint-{s}-eye")) for s in ("l", "r")}
    return body, arm, height, used, eyes


def aim(arm, bone, target):
    pb = arm.pose.bones[bone]
    m = pb.matrix.copy()
    rot = m.to_3x3()
    d = rot @ Vector((0, 1, 0))
    q = d.normalized().rotation_difference(target.normalized())
    pb.matrix = Matrix.Translation(m.translation) @ (q.to_matrix() @ rot).to_4x4()
    bpy.context.view_layer.update()


def arms_down_rest(body, arm):
    """The base mesh stands in an A-pose; the game's joints are at rest with the arms hanging. Pose the arms down, apply the pose to the mesh
    and as the new rest pose, so bone rotation 0 == arms down (what Poser/hero-glb-live assume)."""
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    for side, sx in (("l", 1), ("r", -1)):
        aim(arm, f"upperarm_{side}", Vector((0.10 * sx, 0.0, -1.0)))
        aim(arm, f"lowerarm_{side}", Vector((0.03 * sx, -0.02, -1.0)))
        aim(arm, f"hand_{side}", Vector((0.02 * sx, -0.02, -1.0)))
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.objects.active = body
    body.select_set(True)
    bpy.ops.object.modifier_apply(modifier="H_Skin")
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    bpy.ops.pose.select_all(action="SELECT")
    bpy.ops.pose.armature_apply(selected=False)
    bpy.ops.pose.select_all(action="DESELECT")
    bpy.ops.object.mode_set(mode="OBJECT")
    m = body.modifiers.new("H_Skin", "ARMATURE")
    m.object = arm


def add_underlayer_and_eyes(body, arm, height, eyes):
    skin = material("H_Skin", SKIN, 0.55, 0.12)
    tee = material("H_Tee", (0.52, 0.60, 0.70, 1), 0.92)
    trunks = material("H_Trunks", (0.30, 0.22, 0.15, 1), 0.92)
    eyew = material("H_EyeWhite", (0.92, 0.92, 0.9, 1), 0.25)
    iris = material("H_Iris", (0.16, 0.10, 0.06, 1), 0.2)
    for m in (skin, tee, trunks, eyew, iris):
        body.data.materials.append(m)
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.faces.ensure_lookup_table()
    deform = bm.verts.layers.deform.verify()
    bvh = BVHTree.FromBMesh(bm)  # the nude body only (taken before any shell exists): shells are kept outside it
    nude = set(bm.faces)  # only nude body faces may seed a shell (never another shell)
    h = height
    names = {g.index: g.name for g in body.vertex_groups}
    handy = {i for i, n in names.items() if n.startswith(("hand_", "lowerarm_", "thumb_", "index_", "middle_", "ring_", "pinky_"))}
    def heavy_arm(f):
        return any(sum(w for gi, w in v[deform].items() if gi in handy) > 0.5 for v in f.verts)
    # shells are duplicated from the body faces, cut with exact planes (clean hems), then pushed out along their own normals
    # heights from the skeleton, not from fractions of the body height: the same rule fits adult, child and toddler
    bz = lambda n: arm.data.bones[n].head_local.z  # noqa: E731
    z_hip, z_knee, z_neck = bz("thigh_l"), bz("calf_l"), bz("neck_01")
    Lt = z_neck - z_hip
    z_trunk_top, z_trunk_bot = z_hip + 0.17 * Lt, z_hip - 0.50 * (z_hip - z_knee)
    z_tee_bot, z_collar = z_hip + 0.10 * Lt, z_neck - 0.02 * Lt
    def region_trunks(f):
        c = f.calc_center_median()
        return z_trunk_bot - 0.03 < c.z < z_trunk_top + 0.03 and abs(c.x) < 0.30 * (Lt / 0.55) and not heavy_arm(f)
    def region_tee(f):
        c = f.calc_center_median()
        return z_tee_bot - 0.03 < c.z < z_collar + 0.03 and not heavy_arm(f)  # torso + upper arms; the sleeve hem is the elbow weight boundary
    jobs = [("trunks", region_trunks, [(z_trunk_top / h, True), (z_trunk_bot / h, False)], 2, 0.009),
            ("tee", region_tee, [(z_collar / h, True), (z_tee_bot / h, False)], 1, 0.017)]
    for kind, region, cuts, mat_index, thick in jobs:
        before = {f for f in bm.faces}
        faces = [f for f in nude if region(f)]
        require(len(faces) > 100, f"{kind}: too few faces {len(faces)}")
        res = bmesh.ops.duplicate(bm, geom=faces)
        geom = [g for g in res["geom"]]
        for z, keep_below in cuts:
            geom = [g for g in geom if g.is_valid]
            cut = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, z * h), plane_no=(0, 0, 1), clear_outer=keep_below, clear_inner=not keep_below)
            geom = [g for g in cut["geom"] if g.is_valid]
        bm.normal_update()
        newf = [f for f in bm.faces if f not in before]
        require(len(newf) > 50, f"{kind}: shell empty after the cuts")
        newv = {v for f in newf for v in f.verts}
        for v in newv:
            v.co += v.normal * thick  # loose fit first (outside the nude anatomy), THEN relax: chest / groin detail of the base mesh must not show through
        interior = [v for v in newv if not v.is_boundary]
        for _ in range(8):
            moved = {}
            for v in interior:
                nb = [e.other_vert(v) for e in v.link_edges]
                if nb:
                    moved[v] = sum((n.co for n in nb), Vector()) / len(nb)
            for v, c in moved.items():
                v.co = v.co.lerp(c, 0.5)
        for v in newv:  # clearance: never inside (or touching) the skin, so no hole can appear
            loc, nrm, _i, _d = bvh.find_nearest(v.co)
            if loc is not None and (v.co - loc).dot(nrm) < 0.005:
                v.co = loc + nrm * 0.006
        bm.normal_update()
        for f in newf:
            f.material_index = mat_index
        bm.verts.ensure_lookup_table()
        bm.faces.ensure_lookup_table()
    # eyes: white sphere + dark iris cap, weighted to the head bone
    head_idx = body.vertex_groups["head"].index
    for side, c in eyes.items():
        r = 0.0115
        res = bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=r, matrix=Matrix.Translation(c + Vector((0, -0.002, 0))))
        for v in res["verts"]:
            v[deform][head_idx] = 1.0
        for f in {f for v in res["verts"] for f in v.link_faces}:
            f.material_index = 3
        res2 = bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=8, radius=r * 0.62, matrix=Matrix.Translation(c + Vector((0, -r * 0.93, 0))) @ Matrix.Scale(0.45, 4, Vector((0, 1, 0))))
        for v in res2["verts"]:
            v[deform][head_idx] = 1.0
        for f in {f for v in res2["verts"] for f in v.link_faces}:
            f.material_index = 4
    for f in bm.faces:
        f.smooth = True
    bm.normal_update()
    bm.to_mesh(body.data)
    bm.free()
    body.data.update()
    # base skin material on the original faces (index 0 already default)


def sockets(arm):
    """Informational contract sockets at the new skeleton (the game keeps its own old sockets, see hero-glb-live.ts)."""
    wanted = [("hero-hair", "head", 0.0), ("gear-hat", "head", 0.0), ("gear-vest", "spine_03", 0.0), ("gear-bag", "spine_03", 0.0),
              ("offhand", "hand_l", 0.0), ("gear-glove-l", "hand_l", 0.0), ("hero-held-tool", "hand_r", 0.0), ("gear-glove-r", "hand_r", 0.0),
              ("gear-boot-l", "foot_l", 0.0), ("gear-boot-r", "foot_r", 0.0)]
    made = []
    for name, bone, _ in wanted:
        e = bpy.data.objects.new(name, None)
        e.empty_display_type = "ARROWS"
        e.empty_display_size = 0.04
        bpy.context.scene.collection.objects.link(e)
        e.location = arm.data.bones[bone].head_local
        bpy.context.view_layer.update()
        bpy.ops.object.select_all(action="DESELECT")
        e.select_set(True)
        arm.select_set(True)
        bpy.context.view_layer.objects.active = arm
        arm.data.bones.active = arm.data.bones[bone]
        bpy.ops.object.parent_set(type="BONE")
        made.append(e)
    return made


def studio(scene, height, three_quarter_only=False):
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 720, 1080
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("H_Studio")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.20, 0.23, 0.28, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.45
    bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, 0))
    fm = material("H_Floor", (0.32, 0.36, 0.28, 1), 0.95)
    bpy.context.object.data.materials.append(fm)
    mid = Vector((0, 0, height * 0.52))
    for name, loc, energy, size in (("Key", (2.6, -3.2, height * 1.9), 260, 3.0), ("Fill", (-3.2, -2.2, height * 1.1), 90, 4.0), ("Rim", (0.6, 3.2, height * 1.6), 170, 2.0)):
        bpy.ops.object.light_add(type="AREA", location=loc)
        L = bpy.context.object
        L.rotation_euler = (mid - L.location).to_track_quat("-Z", "Y").to_euler()
        L.data.energy, L.data.size = energy, size
    bpy.ops.object.camera_add()
    cam = bpy.context.object
    cam.data.lens = 85
    scene.camera = cam
    return cam, mid


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    require(1 <= len(args) <= 2, "usage: build_hero_g1.py -- OUT_DIR [preset]")
    out = Path(args[0]).expanduser().resolve()
    preset = args[1] if len(args) > 1 else "adult-male"
    require(preset in PRESETS, f"unknown preset {preset}")
    (out / "renders").mkdir(parents=True, exist_ok=True)
    stem = f"hero-g1-{preset}"
    blend, glb = out / f"{stem}.blend", out / f"{stem}.glb"
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    body, arm, height, used, eyes = build(preset)
    arms_down_rest(body, arm)
    # eyes were located in the A-pose build: the head did not move, they stay valid
    add_underlayer_and_eyes(body, arm, height, eyes)
    socks = sockets(arm)
    for p in body.data.polygons:
        p.use_smooth = True
    require(len(body.data.uv_layers) > 0, "no UV")
    bpy.ops.wm.save_as_mainfile(filepath=str(blend), compress=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in [arm, body, *socks]:
        o.select_set(True)
    res = bpy.ops.export_scene.gltf(filepath=str(glb), export_format="GLB", use_selection=True, export_skins=True, export_animations=False,
                                    export_yup=True, export_image_format="AUTO")
    require("FINISHED" in res and glb.is_file(), "GLB export failed")
    cam, mid = studio(scene, height)
    views = {"front": (0, -1, 0.0), "side": (1, 0, 0.0), "back": (0, 1, 0.0), "three-quarter": (0.7, -0.7, 0.0)}
    dist = height * 2.3
    for name, d in views.items():
        cam.location = mid + Vector(d).normalized() * dist
        cam.rotation_euler = (mid - cam.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(out / "renders" / f"{stem}-{name}.png")
        bpy.ops.render.render(write_still=True)
    # head close-up
    head = arm.data.bones["head"].head_local
    cam.data.lens = 120
    cam.location = head + Vector((0.5, -1.1, 0.05))
    cam.rotation_euler = ((head + Vector((0, 0, 0.07))) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = str(out / "renders" / f"{stem}-head.png")
    bpy.ops.render.render(write_still=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend), compress=True)
    receipt = {
        "status": "BUILT_G1_PROTOTYPE",
        "preset": preset,
        "macro": PRESETS[preset],
        "height_m": round(height, 3),
        "blender": bpy.app.version_string,
        "platform": platform.platform(),
        "renderer": "Cycles CPU",
        "source": "MakeHuman/MPFB2 CC0 data (github.com/makehumancommunity/mpfb2), read by scripts/hero/mh_data.py without any of their code",
        "targets_used": [{"target": u[0], "weight": u[1], "entries": u[2]} for u in used],
        "bones": len(arm.data.bones),
        "vertices": len(body.data.vertices),
        "polygons": len(body.data.polygons),
        "materials": [m.name for m in body.data.materials],
        "files": {p.name: sha(p) for p in [blend, glb, *sorted((out / "renders").glob("*.png"))]},
        "is_final_art": False,
        "missing_for_art": ["hair", "face detail targets (H03)", "skin textures (H04)", "real eyes (H05)", "wardrobe (H08)", "hands/feet detail (H07)"],
    }
    (out / f"{stem}-receipt.json").write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
    print("HERO_G1", json.dumps({k: receipt[k] for k in ("status", "preset", "height_m", "bones", "vertices", "polygons")}))


if __name__ == "__main__":
    main()

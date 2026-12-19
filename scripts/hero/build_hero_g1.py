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
import hero_face as hf  # noqa: E402
import hero_wardrobe as hw  # noqa: E402
import hero_hair as hh  # noqa: E402
import glb_patch  # noqa: E402
import numpy as np  # noqa: E402

PRESETS = {
    # gender 1 male .. 0 female, age 0 baby / .1875 child / .5 young adult / 1 old (MakeHuman macro scale), see mh_data.blend_targets
    "adult-male": dict(gender=1.0, age=0.5, muscle=0.5, weight=0.5, height=0.5, proportions=0.5),
    "adult-female": dict(gender=0.0, age=0.5, muscle=0.5, weight=0.5, height=0.5, proportions=0.5),
    "child": dict(gender=0.5, age=0.17, muscle=0.5, weight=0.5, height=0.5, proportions=0.5),
    "toddler": dict(gender=0.5, age=0.06, muscle=0.5, weight=0.5, height=0.5, proportions=0.5),
}
PRESETS.update({k: v["macro"] for k, v in hf.FATHERS.items()})
SKIN = (0.62, 0.42, 0.32, 1.0)
FACE_GROUPS = {"body": 0}  # the CC0 eyeball / lash helper meshes render as flat slits behind the lids here: the face presets use own UV-sphere eyes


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


def smooth01(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


def build(preset):
    V, VT, groups = mh.load_obj(mh.data_dir() / "3dobjs" / "base.obj")
    fspec = hf.FATHERS.get(preset)
    blends = mh.blend_targets(**PRESETS[preset])
    Vd, used = mh.deformed_vertices(V, blends, fspec["face"] if fspec else ())
    missing = [u for u in used if u[2] == "MISSING"]
    require(not missing, f"missing targets: {missing}")
    # obj (dm, Y up, +Z front) -> Blender metres (x, -z, y), feet on the ground, centred on x
    ys = [v[1] for v in Vd[:13380]]
    foot = min(ys)
    def B(v):
        return Vector((v[0] * mh.DM, -v[2] * mh.DM, (v[1] - foot) * mh.DM))
    Vb = [B(v) for v in Vd]
    height = (max(ys) - foot) * mh.DM
    # body mesh (+ for a face preset the CC0 helper parts: eyeballs, lashes, hair cap; all vertices are kept so the weight indices stay valid)
    gmap = FACE_GROUPS if fspec else {"body": 0}
    nv = len(Vd) if fspec else 13380
    faces, fmat = [], []
    for g, mi in gmap.items():
        for f in groups.get(g, []):
            faces.append(f)
            fmat.append(mi)
    me = bpy.data.meshes.new("H_Body")
    me.from_pydata([tuple(Vb[i]) for i in range(nv)], [], [[i for i, _ in f] for f in faces])
    me.update()
    # I01 (H04 provenance guard): the GENUINE original CC0 base.obj vertex index of every vertex, written at mesh creation (mesh vertex i IS obj vertex i here),
    # before any rest / topology edit; new geometry added later is marked -1 (add_underlayer_and_eyes). Never assigned after the fact.
    sid = me.attributes.new("source_id", "INT", "POINT")
    sid.data.foreach_set("value", list(range(nv)))
    uv = me.uv_layers.new(name="UVMap")
    li = 0
    for f in faces:
        for _, t in f:
            uv.data[li].uv = VT[t] if t >= 0 else (0, 0)
            li += 1
    for p, mi in zip(me.polygons, fmat):
        p.material_index = mi
        p.use_smooth = True
    body = bpy.data.objects.new("H_Body", me)
    bpy.context.scene.collection.objects.link(body)
    if fspec:
        # skin tints (multiplied with the skin colour): lips, brows, cheeks, eye bags — masks = the vertex sets of the CC0 targets that move those parts
        tint = [[1.0, 1.0, 1.0, 1.0] for _ in range(nv)]
        def paint(rel, rgb, strength=1.0, lo=0.25, hi=0.75):
            for i, w in hf.mask(mh.target_magnitudes(rel), lo, hi).items():
                if i < nv:
                    for k in range(3):
                        tint[i][k] *= 1 - (1 - rgb[k]) * w * strength
        paint("mouth/mouth-lowerlip-volume-incr", (1.0, 0.60, 0.58))
        paint("mouth/mouth-upperlip-volume-incr", (1.0, 0.60, 0.58))
        brow = tuple(min(1.0, c * 1.3 + 0.08) for c in fspec["hair"])
        eyes_early = {s_: B(mh.cube_center(Vd, groups, f"joint-{s_}-eye")) for s_ in ("l", "r")}
        for i in range(13380):  # brows: a band above each eye, on the front of the face
            co = Vb[i]
            for e in eyes_early.values():
                dx, dz = abs(co.x - e.x), co.z - e.z
                if dx < 0.034 and 0.013 < dz < 0.036 and co.y < e.y + 0.012:
                    w = (1 - smooth01(dx / 0.034)) * min(1.0, (dz - 0.013) / 0.008) * min(1.0, (0.036 - dz) / 0.008)
                    for k_ in range(3):
                        tint[i][k_] *= 1 - (1 - brow[k_]) * w
        paint("cheek/l-cheek-volume-incr", (1.0, 0.86, 0.84), 0.5, 0.1, 0.9)
        paint("cheek/r-cheek-volume-incr", (1.0, 0.86, 0.84), 0.5, 0.1, 0.9)
        paint("eyes/l-eye-bag-incr", (0.90, 0.80, 0.80), 0.6, 0.1, 0.9)
        paint("eyes/r-eye-bag-incr", (0.90, 0.80, 0.80), 0.6, 0.1, 0.9)
        ca = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        for i in range(nv):
            ca.data[i].color = tint[i]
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
            if vi < nv and w > 1e-4:
                g.add([vi], w, "ADD")
    mod = body.modifiers.new("H_Skin", "ARMATURE")
    mod.object = arm
    body.parent = arm
    joints = {n: (pos(b["head"]), pos(b["tail"])) for n, b in rig.items()}
    eyes = {s: B(mh.cube_center(Vd, groups, f"joint-{s}-eye")) for s in ("l", "r")}
    return body, arm, height, used, eyes, fspec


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


def pixels_image(name, arr, alpha=False):
    if arr.shape[2] == 3:
        arr = np.concatenate([arr, np.ones(arr.shape[:2] + (1,))], axis=2)
    img = bpy.data.images.new(name, arr.shape[1], arr.shape[0], alpha=alpha)
    img.pixels = arr.astype("float32").flatten().tolist()
    img.pack()
    return img


def textured_material(name, img, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    b = n.get("Principled BSDF")
    t = n.new("ShaderNodeTexImage")
    t.image = img
    t.name = "Tex"
    m.node_tree.links.new(t.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    return m


def detail_material(name, img, factor, rough, metallic=0.0):
    """Greyscale detail texture x colour factor (exports as baseColorTexture + baseColorFactor); no texture = plain colour."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    b = n.get("Principled BSDF")
    if img is not None:
        t = n.new("ShaderNodeTexImage")
        t.image = img
        mix = n.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs[0].default_value = 1.0
        mix.inputs[7].default_value = (*factor, 1.0)
        m.node_tree.links.new(t.outputs["Color"], mix.inputs[6])
        m.node_tree.links.new(mix.outputs[2], b.inputs["Base Color"])
    else:
        b.inputs["Base Color"].default_value = (*factor, 1.0)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metallic
    return m


def cutout_material(name, img, rough=0.5):
    """Alpha-cut card material (hair, brows): texture colour + texture alpha, double sided; exports as alphaMode MASK/BLEND + doubleSided."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    b = n.get("Principled BSDF")
    t = n.new("ShaderNodeTexImage")
    t.image = img
    m.node_tree.links.new(t.outputs["Color"], b.inputs["Base Color"])
    m.node_tree.links.new(t.outputs["Alpha"], b.inputs["Alpha"])
    b.inputs["Roughness"].default_value = rough
    if "Specular IOR Level" in b.inputs:
        b.inputs["Specular IOR Level"].default_value = 0.25
    m.use_backface_culling = False
    try:
        m.surface_render_method = "DITHERED"
    except Exception:
        pass
    return m


def skin_vertex_material(name, rgb):
    """Base colour = skin colour x the per-vertex tint (lips, brows, cheeks): the game can recolour the skin through the material factor."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    b = n.get("Principled BSDF")
    att = n.new("ShaderNodeVertexColor")
    att.layer_name = "Col"
    mix = n.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 1.0
    mix.inputs[6].default_value = (*rgb, 1.0)
    m.node_tree.links.new(att.outputs["Color"], mix.inputs[7])
    m.node_tree.links.new(mix.outputs[2], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.55
    if "Subsurface Weight" in b.inputs:
        b.inputs["Subsurface Weight"].default_value = 0.12
    return m


def bake_eye(me, polys, iris_rgb, size=512):
    """Bake one eyeball into a 0..1 texture by rasterising its faces in UV: every texel gets the direction it belongs to (theta from the front axis -Y,
    phi around it) and the colour of sclera / iris / pupil there. Both eyes share the image (same UV layout, same direction rule)."""
    uvd = me.uv_layers[0].data
    arr = np.ones((size, size, 3)) * np.array([0.93, 0.91, 0.88])
    cpos = sum((me.vertices[v].co for p in polys for v in p.vertices), Vector()) / sum(len(p.vertices) for p in polys)
    for p in polys:
        corners = [(np.array(uvd[li].uv), (me.vertices[vi].co - cpos).normalized()) for li, vi in zip(p.loop_indices, p.vertices)]
        for tri in ((0, 1, 2), (0, 2, 3)) if len(corners) == 4 else ((0, 1, 2),):
            (a_, da), (b_, db), (c_, dc) = (corners[i] for i in tri)
            pts = np.array([a_, b_, c_]) * size
            x0, x1 = int(max(0, np.floor(pts[:, 0].min()))), int(min(size - 1, np.ceil(pts[:, 0].max())))
            y0, y1 = int(max(0, np.floor(pts[:, 1].min()))), int(min(size - 1, np.ceil(pts[:, 1].max())))
            if x1 < x0 or y1 < y0:
                continue
            xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            (px0, py0), (px1, py1), (px2, py2) = pts
            den = (py1 - py2) * (px0 - px2) + (px2 - px1) * (py0 - py2)
            if abs(den) < 1e-9:
                continue
            l0 = ((py1 - py2) * (xs - px2) + (px2 - px1) * (ys - py2)) / den
            l1 = ((py2 - py0) * (xs - px2) + (px0 - px2) * (ys - py2)) / den
            l2 = 1 - l0 - l1
            inside = (l0 >= -0.02) & (l1 >= -0.02) & (l2 >= -0.02)
            if not inside.any():
                continue
            dirv = l0[..., None] * np.array(da) + l1[..., None] * np.array(db) + l2[..., None] * np.array(dc)
            dirv /= np.linalg.norm(dirv, axis=2, keepdims=True) + 1e-9
            theta = np.arccos(np.clip(-dirv[..., 1], -1, 1))  # Blender front is -Y
            phi = np.arctan2(dirv[..., 2], dirv[..., 0])
            col = hf.eye_color(theta, phi, iris_rgb)
            sub = arr[y0:y1 + 1, x0:x1 + 1]
            sub[inside] = col[inside]
    return pixels_image("H_EyeTex", arr[::-1].copy())  # Blender images are bottom-up


def smooth_boundary(verts, passes=6, factor=0.6):
    """Straighten the hem / hairline of a shell: each boundary vertex moves toward the mean of its two boundary neighbours."""
    bverts = [v for v in verts if v.is_boundary]
    for _ in range(passes):
        moved = {}
        for v in bverts:
            nb = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
            if len(nb) == 2:
                moved[v] = (nb[0].co + nb[1].co) / 2
        for v, c in moved.items():
            v.co = v.co.lerp(c, factor)


wardrobe_report = {}
hair_report = {}
source_report = {}


def add_underlayer_and_eyes(body, arm, height, eyes, fspec=None, outfit=None):
    if fspec:
        skin = skin_vertex_material("H_Skin", fspec["skin"])
        eyem = textured_material("H_Eye", None, 0.12)
        lash = material("H_Lashes", (0.04, 0.03, 0.025, 1), 0.7)
        hairm = textured_material("H_Hair", pixels_image("H_HairTex", hh.flat_strands(fspec["hair"])), 0.8)
    else:
        skin = material("H_Skin", SKIN, 0.55, 0.12)
    tee = material("H_Tee", (0.52, 0.60, 0.70, 1), 0.92)
    trunks = material("H_Trunks", (0.30, 0.22, 0.15, 1), 0.92)
    outfit_idx = None
    if fspec and outfit:
        weave = pixels_image("H_WeaveTex", hw.weave_texture())
        grain = pixels_image("H_GrainTex", hw.grain_texture())
        om = {}
        for nm, (fac, rough, kind) in hw.FACTORS.items():
            om[nm] = detail_material(nm, {"weave": weave, "grain": grain}.get(kind), fac, rough, 0.75 if nm == "H_Metal" else 0.0)
        mats = (skin, om["H_Shirt"], om["H_Trousers"], eyem, lash, hairm, om["H_Belt"], om["H_Boots"], om["H_Metal"], om["H_Sole"])
        outfit_idx = {"shirt": 1, "trousers": 2, "belt": 6, "boots": 7, "metal": 8, "sole": 9}
    elif fspec:
        mats = (skin, tee, trunks, eyem, lash, hairm)
    else:
        eyew = material("H_EyeWhite", (0.92, 0.92, 0.9, 1), 0.25)
        iris = material("H_Iris", (0.16, 0.10, 0.06, 1), 0.2)
        mats = (skin, tee, trunks, eyew, iris)
    card_idx = brow_idx = None
    if fspec:  # hair cards + brow ribbons (alpha-cut strand textures), appended after every other material
        cards = cutout_material("H_HairCards", pixels_image("H_HairCardTex", hh.strand_card(fspec["hair"]), alpha=True), 0.75)
        brows = cutout_material("H_Brows", pixels_image("H_BrowTex", hh.brow_card(tuple(min(1.0, c * 1.25 + 0.02) for c in fspec["hair"])), alpha=True), 0.7)
        card_idx, brow_idx = len(mats), len(mats) + 1
        mats = (*mats, cards, brows)
    for m in mats:
        body.data.materials.append(m)
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.faces.ensure_lookup_table()
    if fspec:  # the helper vertices of the groups we did not use (genitals, tights, teeth ...) are loose: drop them (weights stay with the rest)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
        bm.verts.ensure_lookup_table()
        bm.faces.ensure_lookup_table()
    deform = bm.verts.layers.deform.verify()
    src_layer = bm.verts.layers.int.get("source_id")
    require(src_layer is not None, "source_id attribute lost before the shells (I01 guard)")
    original_verts = set(bm.verts)  # everything that exists now came from the CC0 base mesh; everything added below is new geometry
    nude_polys = [f for f in bm.faces if f.material_index == 0]
    bvh = BVHTree.FromPolygons([tuple(v.co) for v in bm.verts], [tuple(v.index for v in f.verts) for f in nude_polys])  # the nude body only
    nude = set(nude_polys)  # only nude body faces may seed a shell (never another shell)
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
    if outfit_idx:
        wardrobe_report.update(hw.starter_outfit(bm, nude, bvh, deform, arm, names, outfit_idx))
        jobs = []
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
        smooth_boundary(newv)
        for v in newv:  # clearance: never inside (or touching) the skin, so no hole can appear
            loc, nrm, _i, _d = bvh.find_nearest(v.co)
            if loc is not None and (v.co - loc).dot(nrm) < 0.005:
                v.co = loc + nrm * 0.006
        bm.normal_update()
        for f in newf:
            f.material_index = mat_index
        bm.verts.ensure_lookup_table()
        bm.faces.ensure_lookup_table()
    if fspec:
        # hair: a short cut grown from the scalp faces of the body above a hairline (eye line + forehead / temple / ear / nape), offset, relaxed,
        # kept clear of the skin; cylindrical UV so the strand texture runs top to bottom. The real groom is H06's job.
        ec = (eyes["l"] + eyes["r"]) / 2
        # H06: irregular adult hairline — slight widow's peak, asymmetric temples, micro jagged edge (not a bowl rim).
        hl_pts = [(-0.06, 0.066), (0.00, 0.058), (0.04, 0.052), (0.075, 0.038), (0.105, 0.018), (0.135, -0.008), (0.17, -0.048), (0.22, -0.088)]
        def hairline(dy):
            if dy <= hl_pts[0][0]:
                return hl_pts[0][1]
            for (a0, b0), (a1, b1) in zip(hl_pts, hl_pts[1:]):
                if dy <= a1:
                    return b0 + (b1 - b0) * (dy - a0) / (a1 - a0)
            return hl_pts[-1][1]
        def region_hair(f):
            c = f.calc_center_median()
            dy = c.y - ec.y
            base = hairline(dy)
            peak = 0.010 * smooth01((0.018 - abs(c.x)) / 0.018) * smooth01((-dy - 0.015) / 0.05)
            temple = (0.014 if c.x > 0 else 0.009) * smooth01((abs(c.x) - 0.050) / 0.045)
            jag = 0.0035 * math.sin(c.x * 92.0 + c.y * 47.0)
            return abs(c.x) < 0.115 and c.z > ec.z - 0.095 and c.z > ec.z + base - peak + temple + jag
        before = {f for f in bm.faces}
        faces = [f for f in nude if region_hair(f)]
        require(len(faces) > 150, f"hair: too few faces {len(faces)}")
        res = bmesh.ops.duplicate(bm, geom=faces)
        bm.normal_update()
        newf = [f for f in bm.faces if f not in before]
        newv = {v for f in newf for v in f.verts}
        for v in newv:
            v.co += v.normal * 0.021
        interior = [v for v in newv if not v.is_boundary]
        for _ in range(6):
            moved = {v: sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges) for v in interior if v.link_edges}
            for v, c in moved.items():
                v.co = v.co.lerp(c, 0.5)
        smooth_boundary(newv, 10, 0.7)
        for v in newv:
            loc, nrm, _i, _d = bvh.find_nearest(v.co)
            if loc is not None and (v.co - loc).dot(nrm) < 0.010:
                v.co = loc + nrm * 0.011
        bm.normal_update()
        uvl = bm.loops.layers.uv.active
        # polar UV around the crown: strands run radially from the whorl (V = distance from the crown), like real growth
        top = max(newv, key=lambda v: v.co.z).co
        crown = Vector((0.0, top.y + 0.020, top.z))
        rmax = max((v.co - crown).length for v in newv)
        for f in newf:
            f.material_index = 5
            for lp in f.loops:
                co = lp.vert.co
                lp[uvl].uv = (4 * (math.atan2(co.x - crown.x, -(co.y - crown.y)) / (2 * math.pi) + 0.5), (co - crown).length / rmax * 1.4)
        # Father/adult: wilder layered fringe (H06 — irregular hairline + side locks).
        ncards = hh.add_hair_cards(
            bm, bvh, newf, deform, body.vertex_groups["head"].index, card_idx, ec,
            seed=7, fringe=130, low=280, count=600,
            style=dict(top_len=0.070, side_len=0.015, front_len=0.038, sweep_deg=52.0, lift=0.088),
        )
        hair_report["cards"] = ncards
        hair_report["brows"] = hh.add_brows(bm, bvh, deform, body.vertex_groups["head"].index, brow_idx, eyes, ec.y)
        # H06 stubble reuses hair-card material (MASK) — no extra draw call on the master.
        hair_report["stubble"] = hh.add_stubble(bm, bvh, deform, body.vertex_groups["head"].index, card_idx, ec)
        bm.verts.ensure_lookup_table()
        bm.faces.ensure_lookup_table()
    # eyes, weighted to the head bone: face presets = one textured UV sphere per eye (iris baked below); old presets = white sphere + dark iris cap
    head_idx = body.vertex_groups["head"].index
    for side, c in eyes.items():
        r = 0.0118 if fspec else 0.0115
        res = bmesh.ops.create_uvsphere(bm, u_segments=32 if fspec else 20, v_segments=20 if fspec else 12, radius=r, calc_uvs=bool(fspec),
                                        matrix=Matrix.Translation(c + Vector((0, -0.002, 0))))
        for v in res["verts"]:
            v[deform][head_idx] = 1.0
        for f in {f for v in res["verts"] for f in v.link_faces}:
            f.material_index = 3
        if not fspec:
            res2 = bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=8, radius=r * 0.62, matrix=Matrix.Translation(c + Vector((0, -r * 0.93, 0))) @ Matrix.Scale(0.45, 4, Vector((0, 1, 0))))
            for v in res2["verts"]:
                v[deform][head_idx] = 1.0
            for f in {f for v in res2["verts"] for f in v.link_faces}:
                f.material_index = 4
    for f in bm.faces:
        f.smooth = True
    bm.normal_update()
    for v in bm.verts:
        if v not in original_verts:
            v[src_layer] = -1  # shells, hair cards, brows, eyes, buckle: not source vertices
    source_report["originals"] = len(original_verts)
    bm.to_mesh(body.data)
    bm.free()
    if fspec:
        me = body.data
        left = [p for p in me.polygons if p.material_index == 3 and sum(me.vertices[v].co.x for v in p.vertices) / len(p.vertices) > 0]
        eyem.node_tree.nodes["Tex"].image = bake_eye(me, left, fspec["iris"])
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
    require(1 <= len(args) <= 3, "usage: build_hero_g1.py -- OUT_DIR [preset [starter]]")
    out = Path(args[0]).expanduser().resolve()
    preset = args[1] if len(args) > 1 else "adult-male"
    require(preset in PRESETS, f"unknown preset {preset}")
    (out / "renders").mkdir(parents=True, exist_ok=True)
    outfit = args[2] if len(args) > 2 else None
    require(outfit in (None, "starter"), f"unknown outfit {outfit}")
    stem = f"hero-g1-{preset}" + (f"-{outfit}" if outfit else "")
    blend, glb = out / f"{stem}.blend", out / f"{stem}.glb"
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    body, arm, height, used, eyes, fspec = build(preset)
    arms_down_rest(body, arm)
    # eyes were located in the A-pose build: the head did not move, they stay valid
    add_underlayer_and_eyes(body, arm, height, eyes, fspec, outfit)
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
    if fspec:  # hair cards and brows: alpha test (MASK), not blended
        require(glb_patch.set_alpha_mask(glb, {"H_HairCards", "H_Brows"}, 0.4) == 2, "alpha-mask patch: hair card / brow material missing")
    cam, mid = studio(scene, height)
    views = {"front": (0, -1, 0.0), "side": (1, 0, 0.0), "back": (0, 1, 0.0), "three-quarter": (0.7, -0.7, 0.0)}
    if fspec:
        views = {"front": (0, -1, 0.0), "three-quarter": (0.7, -0.7, 0.0)}
    dist = height * 2.3
    for name, d in views.items():
        cam.location = mid + Vector(d).normalized() * dist
        cam.rotation_euler = (mid - cam.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(out / "renders" / f"{stem}-{name}.png")
        bpy.ops.render.render(write_still=True)
    head = arm.data.bones["head"].head_local
    cam.data.lens = 120
    shots = {"head": (0.5, -1.1, 0.05)}
    if fspec:
        shots = {"portrait-front": (0.0, -1.3, 0.03), "portrait-three-quarter": (0.75, -1.05, 0.04), "portrait-side": (1.3, 0.0, 0.03)}
        scene.render.resolution_x, scene.render.resolution_y = 900, 900
    for name, off in shots.items():
        aim_at = head + Vector((0, 0, 0.07))
        cam.location = head + Vector(off)
        cam.rotation_euler = (aim_at - cam.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(out / "renders" / f"{stem}-{name}.png")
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
        "hair": hair_report,
        "source_ids": {"attribute": "source_id (POINT INT)", "originals": source_report.get("originals"), "new_geometry_marker": -1,
                       "skin_polys": sum(1 for p in body.data.polygons if p.material_index == 0)},
        "outfit": outfit,
        "outfit_report": {k: v for k, v in wardrobe_report.items()},
        "is_final_art": False,
        "missing_for_art": ["hair", "face detail targets (H03)", "skin textures (H04)", "real eyes (H05)", "wardrobe (H08)", "hands/feet detail (H07)"],
    }
    (out / f"{stem}-receipt.json").write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
    print("HERO_G1", json.dumps({k: receipt[k] for k in ("status", "preset", "height_m", "bones", "vertices", "polygons")}))


if __name__ == "__main__":
    main()

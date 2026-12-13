#!/usr/bin/env python3
"""People pipeline: two distinct CC0 MakeHuman characters, separate garment meshes, PBR, 3 LODs.

Hero (the father) and Adam (the toddler) share the game_engine skeleton, including the
finger bones, plus jaw / eye_l / eye_r so a later people-motion driver can move the same
names. Clothing is its own meshes (shirt, vest, trousers, boots, hat), not a painted body.

Textures are authored here (no downloaded scans): low-frequency albedo, a broad fold or
grain normal, and a roughness map. High-frequency thread weaves aliased into stripes at
the play camera, which is what read as Minecraft. toktx (KTX-Software, Apache-2.0, build
tool only) packs those maps as UASTC KTX2 inside the GLB.

Budgets, whole character: near 25-35k, mid ~8k, far ~2k.
"""
from __future__ import annotations

import json
import math
import shutil
import struct
import subprocess
import sys
from pathlib import Path

import bpy
import bmesh
import numpy as np
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_hero_g1 as g  # noqa: E402
import glb_patch  # noqa: E402
import hero_face as hf  # noqa: E402
import hero_hair as hh  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "client/public/assets/cast"
DOCS = ROOT / "docs/hero/cast"
RIG = ROOT / "data/hero-v2/people-rig.json"
TOKTX = Path("/tmp/ktx/KTX-Software-4.4.0-Linux-x86_64/bin/toktx")

def teeth_faces(group: str) -> list:
    """Real helper-teeth quads. OBJ indices are 1-based; the body mesh uses the same order."""
    path = Path(__file__).resolve().parents[2] / "art-src/hero-v2/mh-cc0/data/3dobjs/base.obj"
    faces, cur = [], None
    for line in path.open():
        p = line.split()
        if not p:
            continue
        if p[0] == "g":
            cur = p[1]
        elif p[0] == "f" and cur == group:
            faces.append(tuple(int(t.split("/")[0]) - 1 for t in p[1:]))
    return faces


def require(ok, msg):
    if not ok:
        raise SystemExit(msg)


def tri_count(objects) -> int:
    n = 0
    for obj in objects:
        if obj.type != "MESH":
            continue
        for p in obj.data.polygons:
            n += max(1, len(p.vertices) - 2)
    return n


def _image(name: str, rgb: np.ndarray, colorspace: str):
    h, w = rgb.shape[:2]
    img = bpy.data.images.get(name)
    if img is None:
        img = bpy.data.images.new(name, w, h, alpha=False)
    img.scale(w, h)
    rgba = np.ones((h, w, 4), np.float32)
    rgba[:, :, :3] = np.clip(rgb, 0, 1)
    img.pixels.foreach_set(np.flipud(rgba).reshape(-1))
    img.pack()
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    return img


def _low(size: int, seed: int, freq: float, amp: float) -> np.ndarray:
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:size, 0:size]
    u, v = (xx + 0.5) / size, (yy + 0.5) / size
    h = np.zeros((size, size), np.float32)
    for k in range(4):
        h += amp * np.sin((u * freq + rng.random()) * math.tau) * np.sin((v * (freq * 0.6) + k) * math.tau)
    return h


def _normal_from(height: np.ndarray) -> np.ndarray:
    # A derivative scaled by the pixel count turns a gentle fold into a near-90-degree
    # normal, which reads as spots. Keep the tilt small.
    dhdu = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.04
    dhdv = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 0.04
    nx, ny, nz = -dhdu, -dhdv, np.ones_like(height)
    ln = np.maximum(1e-6, np.sqrt(nx * nx + ny * ny + nz * nz))
    return np.stack((nx / ln * 0.5 + 0.5, ny / ln * 0.5 + 0.5, nz / ln * 0.5 + 0.5), -1)


def make_pbr(size: int = 512) -> dict:
    """Broad cloth folds and leather grain. No 1.5 mm thread tile (that became stripes)."""
    fold = _low(size, 3, 3.0, 1.0) + 0.35 * np.sin(np.mgrid[0:size, 0:size][1] / size * 4 * math.pi)
    grain = _low(size, 9, 7.0, 0.6)
    skin_h = _low(size, 5, 2.0, 0.25)
    return {
        "clothN": _image("PeopleClothN", _normal_from(fold), "Non-Color"),
        "leatherN": _image("PeopleLeatherN", _normal_from(grain), "Non-Color"),
        "skinN": _image("PeopleSkinN", _normal_from(skin_h), "Non-Color"),
        "clothR": _image("PeopleClothR", np.repeat((0.78 + 0.08 * fold)[:, :, None], 3, -1), "Non-Color"),
        "leatherR": _image("PeopleLeatherR", np.repeat((0.55 + 0.08 * grain)[:, :, None], 3, -1), "Non-Color"),
        "skinR": _image("PeopleSkinR", np.repeat(np.full((size, size, 1), 0.58), 3, -1), "Non-Color"),
    }


def _principled(mat):
    if not mat or not mat.use_nodes or not mat.node_tree:
        return None
    return next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)


def paint_pbr(mat, color, normal, rough, metallic: float, normal_strength: float) -> None:
    bsdf = _principled(mat)
    if bsdf is None:
        return
    nt = mat.node_tree
    for link in list(nt.links):
        if link.to_node == bsdf and link.to_socket.name in ("Base Color", "Roughness", "Normal"):
            nt.links.remove(link)
    for node in list(nt.nodes):
        if node.type == "TEX_IMAGE" and node.image and not str(node.image.name).startswith("People"):
            if mat.name.split(".")[0] not in ("H_Eye", "H_Hair", "H_HairCards", "H_Brows"):
                nt.nodes.remove(node)
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = 0.7
    # Roughness stays a factor. A roughness *image* per fabric pushed the file over the
    # 8-texture budget, and the factor already carries the cloth / leather / skin split.
    bsdf.inputs["Roughness"].default_value = float(np.clip(rough, 0.05, 1.0)) if not hasattr(rough, "name") else 0.72
    tex_n = nt.nodes.new("ShaderNodeTexImage")
    tex_n.image = normal
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = normal_strength
    nt.links.new(tex_n.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])


COLORS = {
    "hero": {
        "H_Shirt": (0.78, 0.70, 0.55),
        "H_Vest": (0.29, 0.17, 0.10),
        "H_Trousers": (0.20, 0.15, 0.11),
        "H_Boots": (0.16, 0.09, 0.05),
        "H_Hat": (0.24, 0.14, 0.08),
        "H_Belt": (0.12, 0.07, 0.04),
        "H_Sole": (0.05, 0.04, 0.03),
        "H_Skin": (0.62, 0.42, 0.32),
        "H_Teeth": (0.93, 0.90, 0.84),
    },
    "adam": {
        "H_Shirt": (0.55, 0.62, 0.58),
        "H_Vest": (0.45, 0.22, 0.12),
        "H_Trousers": (0.28, 0.20, 0.13),
        "H_Boots": (0.22, 0.12, 0.07),
        "H_Hat": (0.62, 0.32, 0.14),
        "H_Belt": (0.18, 0.10, 0.06),
        "H_Sole": (0.06, 0.04, 0.03),
        "H_Skin": (0.76, 0.52, 0.40),
        "H_Teeth": (0.94, 0.91, 0.86),
    },
}


def apply_pbr(who: str, maps: dict) -> None:
    cloth = {"H_Shirt", "H_Trousers", "H_Vest"}
    leather = {"H_Boots", "H_Hat", "H_Belt", "H_Sole"}
    for mat in bpy.data.materials:
        base = mat.name.split(".")[0]
        color = COLORS[who].get(base)
        if color is None:
            continue
        if base in cloth:
            paint_pbr(mat, color, maps["clothN"], 0.82, 0.0, 0.22)
        elif base in leather:
            paint_pbr(mat, color, maps["leatherN"], 0.58, 0.0, 0.25)
        elif base == "H_Skin":
            paint_pbr(mat, color, maps["skinN"], 0.55, 0.0, 0.08)
        elif base == "H_Teeth":
            paint_pbr(mat, color, maps["skinN"], 0.35, 0.0, 0.04)
        elif base == "H_Metal":
            bsdf = _principled(mat)
            if bsdf:
                bsdf.inputs["Base Color"].default_value = (0.55, 0.50, 0.42, 1)
                bsdf.inputs["Metallic"].default_value = 0.85
                bsdf.inputs["Roughness"].default_value = 0.32


def add_teeth(body) -> bpy.types.Object | None:
    me = body.data
    src = teeth_faces("helper-upper-teeth") + teeth_faces("helper-lower-teeth")
    if not src or max(i for f in src for i in f) >= len(me.vertices):
        return None
    used = sorted({i for f in src for i in f})
    remap = {old: n for n, old in enumerate(used)}
    coords = [tuple(me.vertices[i].co) for i in used]
    faces = [tuple(remap[i] for i in f) for f in src]
    tooth = bpy.data.meshes.new("H_Teeth")
    tooth.from_pydata(coords, [], faces)
    tooth.update()
    obj = bpy.data.objects.new("H_Teeth", tooth)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = body.parent
    mat = g.material("H_Teeth", (0.93, 0.90, 0.84, 1), 0.35)
    tooth.materials.append(mat)
    for p in tooth.polygons:
        p.use_smooth = True
    head = obj.vertex_groups.new(name="head")
    jaw = obj.vertex_groups.new(name="jaw")
    zs = [c[2] for c in coords]
    mid = (min(zs) + max(zs)) * 0.5
    for i, c in enumerate(coords):
        (jaw if c[2] < mid else head).add([i], 1.0, "REPLACE")
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = body.parent
    return obj


def add_face_bones(arm, eyes: dict) -> None:
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    head = arm.data.edit_bones["head"]
    for side, key in (("l", "l"), ("r", "r")):
        bone = arm.data.edit_bones.new(f"eye_{side}")
        c = Vector(eyes[key])
        bone.head = c
        bone.tail = c + Vector((0.0, -0.03, 0.0))
        bone.parent = head
    mid = (Vector(eyes["l"]) + Vector(eyes["r"])) * 0.5
    jaw = arm.data.edit_bones.new("jaw")
    jaw.head = mid + Vector((0.0, 0.01, -0.07))
    jaw.tail = jaw.head + Vector((0.0, -0.04, -0.035))
    jaw.parent = head
    bpy.ops.object.mode_set(mode="OBJECT")


def weight_eyes(body) -> None:
    """Eye-material vertices follow eye_l / eye_r instead of the whole head."""
    me = body.data
    idx = {m.name.split(".")[0]: i for i, m in enumerate(me.materials) if m}
    eye = idx.get("H_Eye")
    if eye is None:
        return
    for side in ("l", "r"):
        if body.vertex_groups.get(f"eye_{side}") is None:
            body.vertex_groups.new(name=f"eye_{side}")
    bm = bmesh.new()
    bm.from_mesh(me)
    deform = bm.verts.layers.deform.verify()
    gi = {g.name: g.index for g in body.vertex_groups}
    head_i = gi.get("head")
    for v in bm.verts:
        if not any(f.material_index == eye for f in v.link_faces):
            continue
        side = "r" if v.co.x > 0 else "l"
        if head_i is not None and head_i in v[deform]:
            del v[deform][head_i]
        v[deform][gi[f"eye_{side}"]] = 1.0
    bm.to_mesh(me)
    bm.free()


def add_vest_and_hat(body) -> None:
    """A wool vest over the shirt and a brimmed hat on the scalp. Separate materials, split later."""
    me = body.data
    idx = {m.name.split(".")[0]: i for i, m in enumerate(me.materials) if m}
    shirt = idx.get("H_Shirt")
    hair = idx.get("H_Hair")
    if shirt is None:
        return
    vest_mat = g.material("H_Vest", (0.29, 0.17, 0.10, 1), 0.8)
    hat_mat = g.material("H_Hat", (0.24, 0.14, 0.08, 1), 0.7)
    vi = len(me.materials)
    me.materials.append(vest_mat)
    hi = len(me.materials)
    me.materials.append(hat_mat)
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    bm.normal_update()
    shirt_faces = [f for f in bm.faces if f.material_index == shirt and abs(f.calc_center_median().x) < 0.22]
    if len(shirt_faces) > 40:
        before = set(bm.faces)
        dup = bmesh.ops.duplicate(bm, geom=shirt_faces)
        newf = [f for f in bm.faces if f not in before]
        for f in newf:
            f.material_index = vi
            for v in f.verts:
                v.co += v.normal * 0.008
        # Front opening: drop the faces on the chest centre.
        opening = [f for f in newf if f.is_valid and abs(f.calc_center_median().x) < 0.045 and f.calc_center_median().y < -0.02]
        if opening:
            bmesh.ops.delete(bm, geom=opening, context="FACES")
    if hair is not None:
        hair_faces = [f for f in bm.faces if f.material_index == hair]
        if len(hair_faces) > 30:
            before = set(bm.faces)
            bmesh.ops.duplicate(bm, geom=hair_faces)
            newf = [f for f in bm.faces if f not in before]
            boundary = set()
            for f in newf:
                f.material_index = hi
                for v in f.verts:
                    v.co += v.normal * 0.012
                for e in f.edges:
                    if e.is_boundary:
                        boundary.add(e)
            # A short brim: extrude the lower boundary outward.
            zs = sorted(v.co.z for f in newf for v in f.verts)
            z_cut = zs[len(zs) // 4]
            brim_edges = [e for e in boundary if e.is_valid and (e.verts[0].co.z + e.verts[1].co.z) * 0.5 < z_cut]
            if len(brim_edges) > 6:
                ret = bmesh.ops.extrude_edge_only(bm, edges=brim_edges)
                extruded = [e for e in ret["geom"] if isinstance(e, bmesh.types.BMVert)]
                for v in extruded:
                    v.co.z -= 0.004
                    v.co.y -= 0.035 * (1 if v.co.y < 0 else 0.4)
                    v.co.x *= 1.15
                for f in bm.faces:
                    if f.is_valid and any(v in extruded for v in f.verts) and f.material_index != hi:
                        f.material_index = hi
    bm.to_mesh(me)
    bm.free()


def split_materials(body) -> list:
    """One object per material so a vest is not the same draw as the skin."""
    me = body.data
    arm = body.parent
    names = []
    for m in me.materials:
        if not m:
            continue
        base = m.name.split(".")[0]
        if base not in names:
            names.append(base)
    made = [body]
    for base in names:
        if base == "H_Skin":
            continue
        indices = [i for i, m in enumerate(me.materials) if m and m.name.split(".")[0] == base]
        if not indices:
            continue
        dup = body.copy()
        dup.data = me.copy()
        dup.name = base
        bpy.context.scene.collection.objects.link(dup)
        dup.parent = arm
        bm = bmesh.new()
        bm.from_mesh(dup.data)
        kill = [f for f in bm.faces if f.material_index not in indices]
        bmesh.ops.delete(bm, geom=kill, context="FACES")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
        if not bm.faces:
            bm.free()
            bpy.data.objects.remove(dup, do_unlink=True)
            continue
        bm.to_mesh(dup.data)
        bm.free()
        made.append(dup)
    # Skin keeps only its own faces.
    skin_idx = [i for i, m in enumerate(me.materials) if m and m.name.split(".")[0] == "H_Skin"]
    bm = bmesh.new()
    bm.from_mesh(me)
    kill = [f for f in bm.faces if f.material_index not in skin_idx]
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(me)
    bm.free()
    body.name = "H_Skin"
    return made


def decimate_all(objects, ratio: float, protect: set[str]) -> None:
    if ratio >= 0.98:
        return
    for obj in objects:
        if obj.type != "MESH":
            continue
        if obj.name.split(".")[0] in protect:
            continue
        saved = []
        for mod in list(obj.modifiers):
            if mod.type == "ARMATURE":
                saved.append(mod.object)
                obj.modifiers.remove(mod)
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        dec = obj.modifiers.new("PeopleLOD", "DECIMATE")
        dec.ratio = ratio
        bpy.ops.object.modifier_apply(modifier=dec.name)
        for target in saved:
            arm = obj.modifiers.new("Armature", "ARMATURE")
            arm.object = target


def drop_named(objects, names: set[str]) -> list:
    keep = []
    for obj in objects:
        if obj.name.split(".")[0] in names:
            bpy.data.objects.remove(obj, do_unlink=True)
        else:
            keep.append(obj)
    return keep


def ensure_uvs(obj) -> None:
    """A textured material with no TEXCOORD fails glTF validation (the hat brim is new faces)."""
    me = obj.data
    if me.uv_layers:
        return
    uv = me.uv_layers.new(name="UVMap")
    for li in range(len(me.loops)):
        v = me.vertices[me.loops[li].vertex_index].co
        uv.data[li].uv = (v.x * 3.0 % 1.0, v.z * 3.0 % 1.0)


def scale_images(max_edge: int) -> None:
    for img in list(bpy.data.images):
        if img.size[0] and max(img.size) > max_edge:
            s = max_edge / float(max(img.size))
            img.scale(max(1, int(img.size[0] * s)), max(1, int(img.size[1] * s)))


def export_glb(objects, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    arm = None
    for obj in objects:
        obj.select_set(True)
        if obj.parent and obj.parent.type == "ARMATURE":
            arm = obj.parent
    if arm:
        arm.select_set(True)
    res = bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        use_selection=True,
        export_skins=True,
        export_animations=False,
        export_yup=True,
        export_image_format="AUTO",
    )
    require("FINISHED" in res and path.is_file(), f"export failed {path}")
    data = path.read_bytes()
    jlen = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20:20 + jlen])
    present = {m.get("name") for m in doc.get("materials", [])} & {"H_HairCards", "H_Brows"}
    if present:
        glb_patch.set_alpha_mask(path, present, 0.35)


def ktx2_glb(path: Path) -> int:
    """Repack embedded PNGs as UASTC KTX2. Returns how many images moved."""
    if not TOKTX.is_file():
        return 0
    data = path.read_bytes()
    magic, version, _length = struct.unpack_from("<4sII", data, 0)
    if magic != b"glTF" or version != 2:
        return 0
    jlen, jtype = struct.unpack_from("<II", data, 12)
    doc = json.loads(data[20:20 + jlen])
    rest = data[20 + jlen:]
    blen, btype = struct.unpack_from("<II", rest, 0)
    bin0 = bytearray(rest[8:8 + blen])
    views = doc.get("bufferViews", [])
    moved = 0
    tmp = Path("/tmp/people-ktx")
    tmp.mkdir(exist_ok=True)
    replaced = {}
    for im in doc.get("images", []):
        bv_i = im.get("bufferView")
        if bv_i is None:
            continue
        bv = views[bv_i]
        start = bv.get("byteOffset", 0)
        chunk = bytes(bin0[start:start + bv["byteLength"]])
        src = tmp / f"in-{bv_i}.png"
        dst = tmp / f"out-{bv_i}.ktx2"
        src.write_bytes(chunk)
        proc = subprocess.run([str(TOKTX), "--encode", "uastc", "--uastc_quality", "1", "--genmipmap", str(dst), str(src)], capture_output=True)
        if proc.returncode != 0 or not dst.is_file():
            continue
        replaced[bv_i] = dst.read_bytes()
        im["mimeType"] = "image/ktx2"
        moved += 1
    if not moved:
        return 0
    # KTX2 is legal only behind KHR_texture_basisu. Point every texture at its image through that extension.
    doc["extensionsUsed"] = sorted(set(doc.get("extensionsUsed", [])) | {"KHR_texture_basisu"})
    doc["extensionsRequired"] = sorted(set(doc.get("extensionsRequired", [])) | {"KHR_texture_basisu"})
    for tex in doc.get("textures", []):
        src = tex.get("source")
        if src is None:
            continue
        tex["extensions"] = {"KHR_texture_basisu": {"source": src}}
        tex.pop("source", None)
    cursor = 0
    new_bin = bytearray()
    for i, bv in enumerate(views):
        blob = replaced.get(i)
        if blob is None:
            start = bv.get("byteOffset", 0)
            blob = bytes(bin0[start:start + bv["byteLength"]])
        pad = (-len(blob)) % 4
        bv["byteOffset"] = cursor
        bv["byteLength"] = len(blob)
        new_bin.extend(blob)
        new_bin.extend(b"\x00" * pad)
        cursor = len(new_bin)
    doc["buffers"] = [{"byteLength": len(new_bin)}]
    body = json.dumps(doc, separators=(",", ":")).encode()
    body += b" " * ((-len(body)) % 4)
    out = struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(body) + 8 + len(new_bin))
    out += struct.pack("<II", len(body), 0x4E4F534A) + body
    out += struct.pack("<II", len(new_bin), 0x004E4942) + bytes(new_bin)
    path.write_bytes(out)
    return moved


def meshes_of(arm) -> list:
    return [o for o in bpy.data.objects if o.type == "MESH" and o.parent == arm]


def build_master(who: str, preset: str) -> Path:
    hh.add_stubble = lambda *a, **k: 0

    def fewer(*a, **k):
        k["count"] = 220
        k["fringe"] = 28
        k["low"] = 40
        k["style"] = dict(top_len=0.055, side_len=0.012, front_len=0.02, sweep_deg=24.0, lift=0.06)
        return hh_cards(*a, **k)

    hh_cards = hh.add_hair_cards
    hh.add_hair_cards = fewer
    g.PRESETS["adam"] = dict(gender=0.5, age=0.06, muscle=0.5, weight=0.5, height=0.5, proportions=0.5)
    hf.FATHERS["adam"] = dict(
        face=[
            ("head/head-round", 0.7),
            ("cheek/l-cheek-volume-incr", 0.6),
            ("cheek/r-cheek-volume-incr", 0.6),
            ("eyes/l-eye-height1-incr", 0.62),
            ("eyes/r-eye-height1-incr", 0.62),
            ("nose/nose-scale-vert-decr", 0.4),
            ("mouth/mouth-angles-up", 0.45),
            ("mouth/mouth-upperlip-volume-incr", 0.35),
            ("mouth/mouth-lowerlip-volume-incr", 0.35),
            ("chin/chin-height-decr", 0.28),
        ],
        skin=(0.76, 0.52, 0.40),
        hair=(0.55, 0.18, 0.06),
        iris=(0.25, 0.14, 0.06),
    )
    try:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        body, arm, height, _used, eyes, fspec = g.build(preset)
        g.arms_down_rest(body, arm)
        teeth = add_teeth(body)
        add_face_bones(arm, eyes)
        g.add_underlayer_and_eyes(body, arm, height, eyes, fspec, "starter")
    finally:
        hh.add_hair_cards = hh_cards
    add_vest_and_hat(body)
    weight_eyes(body)
    apply_pbr(who, make_pbr(512))
    split_materials(body)
    master = Path(f"/tmp/people-{who}.blend")
    bpy.ops.wm.save_as_mainfile(filepath=str(master), compress=True)
    return master


def lod_export(who: str, master: Path, tier: str, ratio: float, edge: int, drop: set[str]) -> dict:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.wm.open_mainfile(filepath=str(master))
    arm = bpy.data.objects.get("H_Rig")
    require(arm, "no rig")
    objects = meshes_of(arm)
    if drop:
        objects = drop_named(objects, drop)
    protect = {"H_Eye", "H_Teeth", "H_Brows"} if tier == "near" else set()
    decimate_all(objects, ratio, protect)
    scale_images(edge)
    objects = meshes_of(arm)
    for obj in objects:
        if obj.type == "MESH":
            ensure_uvs(obj)
    path = OUT / f"{who}-{tier}.glb"
    export_glb(objects, path)
    ktx = ktx2_glb(path)
    tris = tri_count(objects)
    bones = [b.name for b in arm.data.bones]
    print(f"  {who}-{tier} tris={tris} meshes={len(objects)} ktx={ktx}", flush=True)
    return {"file": path.name, "bytes": path.stat().st_size, "tris": tris, "meshes": [o.name.split('.')[0] for o in objects], "ktx2": ktx, "bones": len(bones), "boneNames": bones}


def write_rig(bone_names: list[str]) -> None:
    fingers = [n for n in bone_names if any(n.startswith(p) for p in ("thumb_", "index_", "middle_", "ring_", "pinky_"))]
    face = [n for n in bone_names if n in ("jaw", "eye_l", "eye_r", "head", "neck_01")]
    doc = {
        "id": "people-game-engine",
        "note": "Same skeleton for the hero, Adam, and later NPCs. people-motion.ts should drive these bone names. Body chains match hero-glb-live (spine_01..03, neck_01, head, upperarm_*, lowerarm_*, thigh_*, calf_*, foot_*).",
        "source": "MakeHuman/MPFB2 CC0 game_engine rig, plus jaw and eye_l/eye_r added in scripts/hero/build_people.py",
        "bones": bone_names,
        "fingers": fingers,
        "face": face,
    }
    RIG.parent.mkdir(parents=True, exist_ok=True)
    RIG.write_text(json.dumps(doc, indent=2) + "\n")


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    DOCS.mkdir(parents=True, exist_ok=True)
    # Old two-step lods from the shell pass are replaced by this set.
    for stale in OUT.glob("*.glb"):
        stale.unlink()
    report = {}
    heroes = (("hero", "father-a"), ("adam", "adam"))
    for who, preset in heroes:
        print(f"PEOPLE {who}", flush=True)
        master = build_master(who, preset)
        # ratios are on the full master (~50k). near stays in 25-35k, mid ~8k, far ~2k.
        report[f"{who}-near"] = lod_export(who, master, "near", 0.58, 512, set())
        report[f"{who}-mid"] = lod_export(who, master, "mid", 0.16, 256, set())
        report[f"{who}-far"] = lod_export(who, master, "far", 0.045, 128, {"H_HairCards"})
    write_rig(report["hero-near"]["boneNames"])
    for row in report.values():
        row.pop("boneNames", None)
    (DOCS / "people-receipt.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps({k: {kk: vv for kk, vv in v.items() if kk != "meshes"} for k, v in report.items()}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

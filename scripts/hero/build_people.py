#!/usr/bin/env python3
"""People pipeline: two distinct CC0 MakeHuman characters, separate garment meshes, PBR, 3 LODs.

Hero (the father) and Adam (the toddler) share the game_engine skeleton, including the
finger bones, plus jaw / eye_l / eye_r so a later people-motion driver can move the same
names. Clothing is its own meshes (shirt, vest, trousers, boots, hat), not a painted body.

Skin, linen and leather are CC0 scans (see art-src/hero-v2/scans/PROVENANCE.md).
Skin roughness rides in the normal map's alpha so the GLB stays at 8 images.
toktx (KTX-Software, Apache-2.0, build tool only) packs the maps as UASTC KTX2.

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
from mathutils.bvhtree import BVHTree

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


def _image(name: str, rgb: np.ndarray, colorspace: str, alpha: np.ndarray | None = None):
    h, w = rgb.shape[:2]
    img = bpy.data.images.get(name)
    if img is None:
        img = bpy.data.images.new(name, w, h, alpha=alpha is not None)
    img.scale(w, h)
    rgba = np.ones((h, w, 4), np.float32)
    rgba[:, :, :3] = np.clip(rgb[..., :3] if rgb.shape[-1] == 4 else rgb, 0, 1)
    if alpha is not None:
        rgba[:, :, 3] = np.clip(alpha, 0, 1)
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
        "H_Shirt": (0.92, 0.82, 0.66),
        "H_Vest": (0.46, 0.26, 0.14),
        "H_Trousers": (0.34, 0.30, 0.26),
        "H_Boots": (0.95, 0.78, 0.58),
        "H_Hat": (0.82, 0.62, 0.42),
        "H_Belt": (0.55, 0.36, 0.22),
        "H_Sole": (0.28, 0.22, 0.16),
        "H_Skin": (1.0, 0.94, 0.90),
        "H_Teeth": (0.93, 0.90, 0.84),
    },
    "adam": {
        "H_Shirt": (0.48, 0.66, 0.98),
        "H_Vest": (0.78, 0.34, 0.16),
        "H_Trousers": (0.30, 0.34, 0.48),
        "H_Boots": (0.92, 0.70, 0.48),
        "H_Hat": (0.48, 0.26, 0.14),
        "H_Belt": (0.50, 0.30, 0.16),
        "H_Sole": (0.26, 0.20, 0.14),
        "H_Skin": (1.0, 0.97, 0.94),
        "H_Teeth": (0.94, 0.91, 0.86),
    },
}


SCANS = Path(__file__).resolve().parents[2] / "art-src/hero-v2/scans"


def load_scan(name: str, filename: str, colorspace: str):
    img = bpy.data.images.load(str(SCANS / filename))
    img.name = name
    img.pack()
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    return img


def skin_normal_from(albedo) -> object:
    """Pore normal from the photo albedo (high-pass of luminance). Same CC0 image, no second scan."""
    w, h = albedo.size
    px = np.array(albedo.pixels[:], dtype=np.float32).reshape(h, w, 4)
    lum = px[:, :, :3].mean(axis=2)
    blur = lum.copy()
    for shift in (4, 10, 24):
        blur = 0.5 * blur + 0.25 * np.roll(blur, shift, 0) + 0.25 * np.roll(blur, shift, 1)
    height = np.clip((lum - blur) * 0.9, -0.35, 0.35)
    # Pore roughness in alpha (same image). Smooth skin stays lower, pores higher.
    rough = np.clip(0.38 + np.abs(height) * 0.55, 0.32, 0.82)
    return _image("PeopleSkinN", _normal_from(height), "Non-Color", rough)


def apply_pbr(who: str, _maps: dict | None = None) -> None:
    skin = load_scan("PeopleSkinA", "skin_1024.png", "sRGB")
    skin_n = skin_normal_from(skin)
    linen = load_scan("PeopleLinenA", "linen_diff.png", "sRGB")
    neutralize(linen, 0.80)
    linen_n = load_scan("PeopleLinenN", "linen_nor.png", "Non-Color")
    leather = load_scan("PeopleLeatherA", "leather_diff.png", "sRGB")
    leather_n = load_scan("PeopleLeatherN", "leather_nor.png", "Non-Color")
    cloth = {"H_Shirt", "H_Trousers", "H_Vest"}
    hide = {"H_Boots", "H_Hat", "H_Belt", "H_Sole"}
    for mat in list(bpy.data.materials):
        base = mat.name.split(".")[0]
        color = COLORS[who].get(base)
        if base in cloth and color:
            paint_pbr(mat, color, linen_n, 0.78, 0.0, 0.35)
            _albedo(mat, linen)
        elif base in hide and color:
            paint_pbr(mat, color, leather_n, 0.55, 0.0, 0.4)
            _albedo(mat, leather)
        elif base in ("H_Skin", "H_Hands") and color:
            paint_pbr(mat, color, skin_n, 0.48, 0.0, 0.12)
            _albedo(mat, skin)
        elif base == "H_Teeth" and color:
            paint_pbr(mat, color, skin_n, 0.32, 0.0, 0.05)
        elif base == "H_Eye":
            bsdf = _principled(mat)
            if bsdf:
                bsdf.inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
        elif base == "H_HairCards":
            bsdf = _principled(mat)
            if bsdf:
                bsdf.inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
        elif base == "H_Brows":
            # Strand card, UVs flipped so the hairs run along the brow. No second image.
            card = bpy.data.images.get("H_HairCardTex")
            if card:
                _cutout(mat, card, (0.22, 0.12, 0.07))
        elif base == "H_Lashes":
            card = bpy.data.images.get("H_HairCardTex")
            if card:
                _cutout(mat, card, (0.12, 0.07, 0.05))
        elif base == "H_Metal":
            bsdf = _principled(mat)
            if bsdf:
                bsdf.inputs["Base Color"].default_value = (0.55, 0.50, 0.42, 1)
                bsdf.inputs["Metallic"].default_value = 0.85
                bsdf.inputs["Roughness"].default_value = 0.32
    card = bpy.data.images.get("H_HairCardTex")
    for mat in bpy.data.materials:
        if not mat or not mat.use_nodes:
            continue
        base = mat.name.split(".")[0]
        if base == "H_Hair":
            bsdf = _principled(mat)
            if bsdf:
                for link in list(mat.node_tree.links):
                    if link.to_node == bsdf and link.to_socket.name == "Base Color":
                        mat.node_tree.links.remove(link)
                bsdf.inputs["Base Color"].default_value = (0.12, 0.07, 0.04, 1) if who == "hero" else (0.45, 0.16, 0.05, 1)
            for node in list(mat.node_tree.nodes):
                if node.type == "TEX_IMAGE":
                    mat.node_tree.nodes.remove(node)
        elif base == "H_Brows" and card:
            for node in mat.node_tree.nodes:
                if node.type == "TEX_IMAGE":
                    node.image = card
    for img in list(bpy.data.images):
        if img.users == 0:
            bpy.data.images.remove(img)


def neutralize(img, mean: float) -> None:
    """Keep the weave, drop the scan's own dye, so baseColorFactor is the garment colour."""
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    lum = px[:, :, :3].mean(axis=2)
    # Stretch the weave so it survives the 956x440 mip. The scan's own dye is gone; the factor is the colour.
    grey = np.clip((lum - float(lum.mean())) * 2.4 + mean, 0.05, 1.0)
    px[:, :, 0] = px[:, :, 1] = px[:, :, 2] = grey
    img.pixels.foreach_set(px.reshape(-1))
    img.pack()


def _cutout(mat, img, color) -> None:
    bsdf = _principled(mat)
    if bsdf is None:
        return
    nt = mat.node_tree
    for link in list(nt.links):
        if link.to_node == bsdf and link.to_socket.name in ("Base Color", "Alpha", "Roughness", "Normal"):
            nt.links.remove(link)
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if "Alpha" in bsdf.inputs:
        nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.4
    mat.use_backface_culling = False


def _albedo(mat, img) -> None:
    bsdf = _principled(mat)
    if bsdf is None:
        return
    nt = mat.node_tree
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])


def tile_cloth_uvs(objects, tile: float = 0.22) -> None:
    """Cylindrical linen/leather. The cut sits on the back; the shader paints that seam and the front placket.
    Continuous UVs (no modulo) so the repeat does not draw a hard line across the chest."""
    cloth = {"H_Shirt", "H_Trousers", "H_Vest", "H_Boots", "H_Hat", "H_Belt", "H_Sole"}
    turns = 3.0
    for obj in objects:
        if obj.type != "MESH" or obj.name.split(".")[0] not in cloth:
            continue
        me = obj.data
        if not me.uv_layers:
            me.uv_layers.new(name="UVMap")
        uv = me.uv_layers[0]
        for li in range(len(me.loops)):
            co = me.vertices[me.loops[li].vertex_index].co
            # 0 at the chest, ±pi at the spine. Three tiles around the body, 22 cm up the height.
            ang = math.atan2(co.x, -co.y)
            uv.data[li].uv = ((ang / math.tau + 0.5) * turns, co.z / tile)


def split_hands(objects) -> list:
    """Keep the finger loops at full resolution. Decimating them is what made the hands mittens."""
    skin = next((o for o in objects if o.name.split(".")[0] == "H_Skin"), None)
    if skin is None:
        return objects
    me = skin.data
    gi = {g.name: g.index for g in skin.vertex_groups}
    hand_ids = [i for n, i in gi.items() if n == "hand_l" or n == "hand_r" or n.startswith(("thumb_", "index_", "middle_", "ring_", "pinky_"))]
    if not hand_ids:
        return objects
    bm = bmesh.new()
    bm.from_mesh(me)
    deform = bm.verts.layers.deform.verify()
    hand_faces = []
    for f in bm.faces:
        w = 0.0
        for v in f.verts:
            w += sum(v[deform].get(i, 0.0) for i in hand_ids)
        if w / max(1, len(f.verts)) > 0.45:
            hand_faces.append(f)
    if len(hand_faces) < 20:
        bm.free()
        return objects
    dup = skin.copy()
    dup.data = me.copy()
    dup.name = "H_Hands"
    bpy.context.scene.collection.objects.link(dup)
    dup.parent = skin.parent
    bm.free()
    for obj, keep_hands in ((dup, True), (skin, False)):
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        deform = bm.verts.layers.deform.verify()
        kill = []
        for f in bm.faces:
            w = sum(sum(v[deform].get(i, 0.0) for i in hand_ids) for v in f.verts) / max(1, len(f.verts))
            is_hand = w > 0.45
            if is_hand != keep_hands:
                kill.append(f)
        bmesh.ops.delete(bm, geom=kill, context="FACES")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.to_mesh(obj.data)
        bm.free()
    return objects + [dup]


def flip_brow_uvs(body) -> None:
    """Brow ribbons were authored for a horizontal stroke map. The shared strand card runs vertically, so swap UV."""
    me = body.data
    idx = next((i for i, m in enumerate(me.materials) if m and m.name.split(".")[0] == "H_Brows"), None)
    if idx is None or not me.uv_layers:
        return
    uv = me.uv_layers[0]
    for poly in me.polygons:
        if poly.material_index != idx:
            continue
        for li in poly.loop_indices:
            u, v = uv.data[li].uv
            uv.data[li].uv = (v, u)


def add_lash_cards(body, eyes) -> None:
    """Upper and lower lash cards on the lid. They reuse the hair-card image (no extra texture)."""
    me = body.data
    li = next((i for i, m in enumerate(me.materials) if m and m.name.split(".")[0] == "H_Lashes"), None)
    if li is None or not eyes:
        return
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    bvh = BVHTree.FromBMesh(bm)
    uvl = bm.loops.layers.uv.verify()
    deform = bm.verts.layers.deform.verify()
    head_i = {g.name: g.index for g in body.vertex_groups}.get("head")
    for c in eyes.values():
        sign = 1.0 if c.x > 0 else -1.0
        for lower, length, drop in ((False, 0.007, 0.006), (True, 0.004, -0.004)):
            kseg = 6
            cols = []
            for k in range(kseg + 1):
                s = k / kseg
                dx = sign * (-0.001 + 0.015 * s)
                z = c.z + ( -0.001 if lower else 0.005) + (0.002 if lower else 0.003) * math.sin(s * math.pi)
                origin = Vector((c.x + dx, c.y - 0.14, z))
                hit, nrm, _i, _d = bvh.ray_cast(origin, Vector((0, 1, 0)), 0.4)
                if hit is None:
                    hit = Vector((c.x + dx, c.y - 0.012, z))
                    nrm = Vector((0.0, -1.0, 0.0))
                base = hit + nrm * 0.0014
                tip = base + nrm * length + Vector((0.0, -0.0015, -drop))
                cols.append((base, tip))
            verts = [(bm.verts.new(a), bm.verts.new(b)) for a, b in cols]
            for k in range(kseg):
                f = bm.faces.new((verts[k][0], verts[k + 1][0], verts[k + 1][1], verts[k][1]))
                f.material_index = li
                f.smooth = True
                for lp in f.loops:
                    tip_v = lp.vert in (verts[k][1], verts[k + 1][1])
                    nxt = lp.vert in (verts[k + 1][0], verts[k + 1][1])
                    lp[uvl].uv = (0.42 + (0.16 if nxt else 0.0), 0.08 if not tip_v else 0.92)
            if head_i is not None:
                for a, b in verts:
                    a[deform][head_i] = 1.0
                    b[deform][head_i] = 1.0
    bm.to_mesh(me)
    bm.free()


def bind_brows(body, arm, eyes) -> None:
    """Brow cards follow their own bones, so a line can lift them without moving the whole head."""
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    head = arm.data.edit_bones["head"]
    for side, c in eyes.items():
        name = f"brow_{side}"
        if name in arm.data.edit_bones:
            continue
        bone = arm.data.edit_bones.new(name)
        bone.head = Vector((c.x, c.y, c.z + 0.02))
        bone.tail = bone.head + Vector((0.02 if c.x > 0 else -0.02, -0.004, 0.004))
        bone.parent = head
    bpy.ops.object.mode_set(mode="OBJECT")
    me = body.data
    idx = next((i for i, m in enumerate(me.materials) if m and m.name.split(".")[0] == "H_Brows"), None)
    if idx is None:
        return
    for side in ("l", "r"):
        if body.vertex_groups.get(f"brow_{side}") is None:
            body.vertex_groups.new(name=f"brow_{side}")
    bm = bmesh.new()
    bm.from_mesh(me)
    deform = bm.verts.layers.deform.verify()
    gi = {g.name: g.index for g in body.vertex_groups}
    head_i = gi.get("head")
    for v in bm.verts:
        if not any(f.material_index == idx for f in v.link_faces):
            continue
        side = "r" if v.co.x > 0 else "l"
        if head_i is not None and head_i in v[deform]:
            del v[deform][head_i]
        v[deform][gi[f"brow_{side}"]] = 1.0
    bm.to_mesh(me)
    bm.free()


def clear_forehead(body, eyes) -> None:
    """Drop hair that hangs over the brow. Adam's fringe was a curtain on the eyes."""
    ec = (Vector(eyes["l"]) + Vector(eyes["r"])) * 0.5
    me = body.data
    names = {i: (m.name.split(".")[0] if m else "") for i, m in enumerate(me.materials)}
    bm = bmesh.new()
    bm.from_mesh(me)
    kill = [f for f in bm.faces
            if names.get(f.material_index) in ("H_Hair", "H_HairCards")
            and f.calc_center_median().y < ec.y - 0.002
            and f.calc_center_median().z < ec.z + 0.012]
    if kill:
        bmesh.ops.delete(bm, geom=kill, context="FACES")
    bm.to_mesh(me)
    bm.free()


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
                v.co += v.normal * 0.016
        # Closed vest. An open centre was the pale shirt stripe.
    # A separate crown and brim. Copying the scalp made a second hair helmet.
    deform = bm.verts.layers.deform.verify()
    head_i = {g.name: g.index for g in body.vertex_groups}.get("head")
    scalp = [v.co for v in bm.verts if head_i is not None and v[deform].get(head_i, 0.0) > 0.6]
    if len(scalp) > 30:
        top = max(c.z for c in scalp)
        cap = [c for c in scalp if c.z > top - 0.025]
        cx = sum(c.x for c in cap) / len(cap)
        cy = sum(c.y for c in cap) / len(cap)
        child = top < 1.2
        crown_r = 0.055 if child else 0.092
        crown_h = 0.038 if child else 0.058
        brim_r = 0.095 if child else 0.168
        drop = 0.012 if child else 0.018
        base_z = top - 0.008
        segs = 18
        made = []
        def ring(rad: float, z: float):
            out = []
            for i in range(segs):
                a = (i / segs) * math.tau
                v = bm.verts.new((cx + math.cos(a) * rad, cy + math.sin(a) * rad, z))
                if head_i is not None:
                    v[deform][head_i] = 1.0
                out.append(v)
                made.append(v)
            return out
        low = ring(crown_r * 0.96, base_z)
        mid = ring(crown_r, base_z + crown_h * 0.5)
        high = ring(crown_r * 0.62, base_z + crown_h)
        tip = bm.verts.new((cx, cy, base_z + crown_h + 0.01))
        if head_i is not None:
            tip[deform][head_i] = 1.0
        made.append(tip)
        brim = []
        for i in range(segs):
            a = (i / segs) * math.tau
            # Blender front is -Y, so the brim dips toward the face.
            face = max(0.0, -math.sin(a))
            v = bm.verts.new((cx + math.cos(a) * brim_r, cy + math.sin(a) * brim_r, base_z - drop * (0.25 + face)))
            if head_i is not None:
                v[deform][head_i] = 1.0
            brim.append(v)
            made.append(v)
        hat_faces = []
        def quad(a, b, c, d):
            f = bm.faces.new((a, b, c, d))
            f.material_index = hi
            hat_faces.append(f)
        for i in range(segs):
            j = (i + 1) % segs
            quad(low[i], low[j], mid[j], mid[i])
            quad(mid[i], mid[j], high[j], high[i])
            f = bm.faces.new((high[i], high[j], tip))
            f.material_index = hi
            hat_faces.append(f)
            quad(low[i], brim[i], brim[j], low[j])
        bm.normal_update()
        centre = Vector((cx, cy, base_z + crown_h * 0.4))
        for f in hat_faces:
            if f.normal.dot(f.calc_center_median() - centre) < 0:
                f.normal_flip()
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
        w, h = int(img.size[0]), int(img.size[1])
        if not w or not h:
            continue
        s = min(1.0, max_edge / float(max(w, h)))
        nw = max(4, int(round(w * s / 4.0)) * 4)
        nh = max(4, int(round(h * s / 4.0)) * 4)
        if (nw, nh) != (w, h):
            img.scale(nw, nh)


def bake_factors(path: Path) -> None:
    """Blender drops the BSDF colour when a texture is linked. glTF multiplies that colour as baseColorFactor."""
    factors = {}
    for mat in bpy.data.materials:
        bsdf = _principled(mat)
        if bsdf is None:
            continue
        c = bsdf.inputs["Base Color"].default_value
        factors[mat.name] = [float(c[0]), float(c[1]), float(c[2]), 1.0]
    data = path.read_bytes()
    jlen = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20:20 + jlen])
    rest = data[20 + jlen:]
    for m in doc.get("materials", []):
        col = factors.get(m.get("name"))
        if col is None:
            continue
        m.setdefault("pbrMetallicRoughness", {})["baseColorFactor"] = col
    body = json.dumps(doc, separators=(",", ":")).encode()
    body += b" " * ((-len(body)) % 4)
    out = struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(body) + len(rest))
    out += struct.pack("<II", len(body), 0x4E4F534A) + body + rest
    path.write_bytes(out)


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
    bake_factors(path)
    data = path.read_bytes()
    jlen = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20:20 + jlen])
    present = {m.get("name") for m in doc.get("materials", [])} & {"H_HairCards", "H_Brows", "H_Lashes"}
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


def _stamp(mask: np.ndarray, u: float, v: float, radius: int, amount: float) -> None:
    h, w = mask.shape
    x = int(np.clip(u, 0, 1) * (w - 1))
    y = int(np.clip(v, 0, 1) * (h - 1))
    y0, y1 = max(0, y - radius), min(h, y + radius + 1)
    x0, x1 = max(0, x - radius), min(w, x + radius + 1)
    yy, xx = np.ogrid[y0:y1, x0:x1]
    d = np.sqrt((yy - y) ** 2 + (xx - x) ** 2) / max(1, radius)
    k = np.clip(1.0 - d, 0, 1) ** 2 * amount
    mask[y0:y1, x0:x1] = np.maximum(mask[y0:y1, x0:x1], k)


def paint_skin_detail(objects) -> None:
    """Pores, forehead wrinkles, cheek blush, nail colour and a shinier nose. Painted into the existing scan, no extra image."""
    alb = bpy.data.images.get("PeopleSkinA")
    nor = bpy.data.images.get("PeopleSkinN")
    if alb is None or nor is None:
        return
    w, h = alb.size
    if (nor.size[0], nor.size[1]) != (w, h):
        return
    ap = np.array(alb.pixels[:], dtype=np.float32).reshape(h, w, 4)
    npx = np.array(nor.pixels[:], dtype=np.float32).reshape(h, w, 4)
    face = np.zeros((h, w), np.float32)
    blush = np.zeros((h, w), np.float32)
    spec = np.zeros((h, w), np.float32)
    wrinkle = np.zeros((h, w), np.float32)
    nail = np.zeros((h, w), np.float32)
    for obj in objects:
        if obj.type != "MESH":
            continue
        kind = obj.name.split(".")[0]
        if kind not in ("H_Skin", "H_Hands"):
            continue
        me = obj.data
        if not me.uv_layers:
            continue
        uv = me.uv_layers[0].data
        gi = {g.name: g.index for g in obj.vertex_groups}
        tops = [v.co.z for v in me.vertices]
        if not tops:
            continue
        top = max(tops)
        deform = None
        for poly in me.polygons:
            c = poly.center
            front = c.y < -0.01
            on_head = c.z > top - 0.16 and front
            region = None
            if on_head and abs(c.x) < 0.045 and c.z > top - 0.045:
                region = "forehead"
            elif on_head and abs(c.x) < 0.018 and c.z > top - 0.09:
                region = "nose"
            elif on_head and 0.02 < abs(c.x) < 0.07 and c.z < top - 0.03:
                region = "cheek"
            for li in poly.loop_indices:
                u, v = uv[li].uv
                if region == "forehead":
                    _stamp(face, u, v, 2, 1.0)
                    _stamp(spec, u, v, 2, 0.55)
                    if math.sin(c.z * 220.0) > 0.65:
                        _stamp(wrinkle, u, v, 1, 0.8)
                elif region == "nose":
                    _stamp(face, u, v, 2, 1.0)
                    _stamp(spec, u, v, 2, 1.0)
                elif region == "cheek":
                    _stamp(face, u, v, 3, 0.7)
                    _stamp(blush, u, v, 3, 0.85)
                elif on_head:
                    _stamp(face, u, v, 1, 0.35)
        if kind != "H_Hands":
            continue
        tips = [n for n in gi if n.endswith("_03_l") or n.endswith("_03_r")]
        if not tips:
            continue
        # Fingertip loops: the nail is the pale crescent. No extra material, so no extra draw.
        bm = bmesh.new()
        bm.from_mesh(me)
        layer = bm.verts.layers.deform.active
        bm.verts.ensure_lookup_table()
        bm.faces.ensure_lookup_table()
        tip_ids = [gi[n] for n in tips]
        for face_ in bm.faces:
            wsum = 0.0
            for v in face_.verts:
                wsum += sum(v[layer].get(i, 0.0) for i in tip_ids)
            if wsum / max(1, len(face_.verts)) < 0.55:
                continue
            for loop in face_.loops:
                u, v = loop[bm.loops.layers.uv.active].uv
                _stamp(nail, u, v, 2, 1.0)
        bm.free()
    rng = np.random.default_rng(11)
    pore = rng.standard_normal((h, w)).astype(np.float32)
    pore = pore - 0.25 * (np.roll(pore, 1, 0) + np.roll(pore, -1, 0) + np.roll(pore, 1, 1) + np.roll(pore, -1, 1))
    ap[:, :, 0] = np.clip(ap[:, :, 0] + blush * 0.07 + nail * 0.18, 0, 1)
    ap[:, :, 1] = np.clip(ap[:, :, 1] + blush * 0.025 + nail * 0.16, 0, 1)
    ap[:, :, 2] = np.clip(ap[:, :, 2] + nail * 0.14 - blush * 0.02, 0, 1)
    npx[:, :, 0] = np.clip(npx[:, :, 0] + pore * face * 0.035 - wrinkle * 0.06, 0, 1)
    npx[:, :, 1] = np.clip(npx[:, :, 1] + np.roll(pore, 2, 0) * face * 0.035, 0, 1)
    if npx.shape[2] > 3:
        npx[:, :, 3] = np.clip(npx[:, :, 3] - spec * 0.28, 0.18, 0.9)
    alb.pixels.foreach_set(ap.reshape(-1))
    nor.pixels.foreach_set(npx.reshape(-1))
    alb.pack()
    nor.pack()


def build_master(who: str, preset: str) -> Path:
    hh.add_stubble = lambda *a, **k: 0

    def fewer(*a, **k):
        # Cards lie on the scalp (low lift) and overlap. Standing them up read as spikes.
        if who == "adam":
            # No fringe over the eyes. The forehead stays skin; hair sits on the crown and the nape.
            k["count"] = 280
            k["fringe"] = 0
            k["low"] = 90
            k["style"] = dict(top_len=0.07, side_len=0.03, front_len=0.01, sweep_deg=18.0, lift=0.008, width=0.006, spread=0.012)
        else:
            k["count"] = 420
            k["fringe"] = 36
            k["low"] = 120
            k["style"] = dict(top_len=0.13, side_len=0.05, front_len=0.028, sweep_deg=26.0, lift=0.01, width=0.007, spread=0.014)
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
    if who == "adam":
        clear_forehead(body, eyes)
    add_vest_and_hat(body)
    bind_brows(body, arm, eyes)
    weight_eyes(body)
    flip_brow_uvs(body)
    add_lash_cards(body, eyes)
    apply_pbr(who, None)
    parts = split_materials(body)
    parts = split_hands(parts)
    tile_cloth_uvs(parts)
    paint_skin_detail(parts)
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
    protect = {"H_Eye", "H_Teeth", "H_Brows", "H_Hands", "H_Lashes", "H_Hat"} if tier == "near" else set()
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
    face = [n for n in bone_names if n in ("jaw", "eye_l", "eye_r", "head", "neck_01", "brow_l", "brow_r")]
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
        report[f"{who}-near"] = lod_export(who, master, "near", 0.48, 512, set())
        report[f"{who}-mid"] = lod_export(who, master, "mid", 0.15, 256, set())
        report[f"{who}-far"] = lod_export(who, master, "far", 0.038, 128, {"H_HairCards", "H_Lashes"})
    write_rig(report["hero-near"]["boneNames"])
    for row in report.values():
        row.pop("boneNames", None)
    (DOCS / "people-receipt.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps({k: {kk: vv for kk, vv in v.items() if kk != "meshes"} for k, v in report.items()}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

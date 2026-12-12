"""H06: attach the existing, visually HOLD short01 to the pristine starter stage.

LEAD only: run in Blender on the H02 source-authoring scene before arms_down_rest.
Call attach(body, arm, coordinate_replay_json, fitted_obj, original_atlas_png).
This is not a groom redesign, final export, or final material/visual approval.
No runtime hooks; one separate editable mesh, rigid MPFB head weight; no H_sec.
"""
import hashlib
import json
import math
from pathlib import Path

REFERENCE = "2b578282e8cc616a4884a297d392d73d4f90669b"
GROOM = "ef93150864a1c0e9af202da3215791af6a31078e"
ATLAS = "20840decbe0122de4a465599218443c5b5d8f5af"
NAME = "H06_short01_PROVISIONAL_HOLD"
EPS = 2e-6
CUTOFF = 0.35


def pinned(path, expected):
    data = Path(path).read_bytes()
    actual = hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()
    if actual != expected:
        raise ValueError(f"wrong input {path}: {actual}, expected {expected}")
    return data


def inspect_inputs(reference_path, groom_path, atlas_path):
    ref = json.loads(pinned(reference_path, REFERENCE))
    coords = ref["positions"]
    if len(coords) != 19158 or any(len(v) != 3 or not all(math.isfinite(x) for x in v) for v in coords):
        raise ValueError("invalid full source coordinates")
    floor = min(v[1] for v in coords[:13380])
    expected = [(x / 10, -z / 10, (y - floor) / 10) for x, y, z in coords[:13380]]
    vertices, uvs, faces, corners = [], [], [], []
    for line in pinned(groom_path, GROOM).decode("utf-8").splitlines():
        fields = line.split()
        if not fields or fields[0].startswith("#") or fields[0] == "o":
            continue
        kind, *values = fields
        if kind == "v":
            vertices.append(tuple(map(float, values)))
        elif kind == "vt":
            uvs.append(tuple(map(float, values)))
        elif kind == "f":
            pairs = [tuple(map(int, item.split("/")[:2])) for item in values]
            if len(pairs) != 4 or any(len(p) != 2 or min(p) < 1 for p in pairs):
                raise ValueError("invalid face")
            faces.append(tuple(p[0] - 1 for p in pairs))
            corners.append(tuple(p[1] - 1 for p in pairs))
        else:
            raise ValueError(f"unexpected OBJ token {kind}")
    if (len(vertices), len(uvs), len(faces)) != (2984, 3177, 1839):
        raise ValueError("unexpected groom topology")
    if any(len(v) != 3 or not all(math.isfinite(x) for x in v) for v in vertices):
        raise ValueError("invalid groom position")
    if any(len(v) != 2 or not all(0 <= x <= 1 for x in v) for v in uvs):
        raise ValueError("invalid UV")
    if any(len(set(f)) != 4 or any(i >= len(vertices) for i in f) for f in faces):
        raise ValueError("invalid vertex indices")
    if any(i >= len(uvs) for f in corners for i in f):
        raise ValueError("invalid UV indices")
    png = pinned(atlas_path, ATLAS)
    if png[:8] != b"\x89PNG\r\n\x1a\n" or png[12:16] != b"IHDR" or png[16:24] != b"\0\0\x08\0\0\0\x08\0" or png[24:26] != bytes((8, 6)):
        raise ValueError("expected original 2048x2048 RGBA8 atlas")
    return expected, vertices, uvs, faces, corners


def attach(body, arm, reference_path, groom_path, atlas_path):
    import bpy
    from mathutils import Matrix, Vector

    if bpy.context.mode != "OBJECT" or body.type != "MESH" or arm.type != "ARMATURE":
        raise ValueError("requires pristine source mesh + armature in object mode")
    if bpy.data.objects.get(NAME):
        raise ValueError("H06 groom already present; refusing duplicate")
    expected, vertices, uvs, faces, corners = inspect_inputs(reference_path, groom_path, atlas_path)
    ident = Matrix.Identity(4)

    def identity(m):
        return max(abs(m[i][j] - ident[i][j]) for i in range(4) for j in range(4)) <= 1e-7

    if not identity(body.matrix_world) or not identity(arm.matrix_world):
        raise ValueError("unexpected body/arm world transform")
    if len(arm.data.bones) != 53 or "head" not in arm.data.bones or not arm.data.bones["head"].use_deform:
        raise ValueError("expected exact MPFB head on 53-bone rig")
    if any(not identity(p.matrix_basis) for p in arm.pose.bones):
        raise ValueError("source must be unposed")
    attr = body.data.attributes.get("source_id")
    if not attr or attr.domain != "POINT" or attr.data_type != "INT" or len(body.data.vertices) != 13380:
        raise ValueError("missing pristine POINT INT source_id")
    ids = [d.value for d in attr.data]
    if sorted(ids) != list(range(13380)):
        raise ValueError("source_id not bijective")
    error = max((v.co - Vector(expected[ids[v.index]])).length for v in body.data.vertices)
    if not math.isfinite(error) or error > EPS:
        raise ValueError(f"wrong source/rest basis: max error {error} m")
    if not any(m.type == "ARMATURE" and m.object == arm for m in body.modifiers):
        raise ValueError("body is not bound to supplied rig")

    mesh = obj = mat = image = None
    try:
        mesh = bpy.data.meshes.new(NAME)
        mesh.from_pydata(vertices, [], faces)
        if mesh.validate(verbose=False):
            raise ValueError("Blender repaired source topology")
        mesh.update()
        if len(mesh.polygons) != len(faces):
            raise ValueError("face count changed")
        uv_layer = mesh.uv_layers.new(name="UVMap")
        for p in mesh.polygons:
            if tuple(p.vertices) != faces[p.index] or p.area <= 1e-10:
                raise ValueError("face order or area changed")
            p.use_smooth = True
            for loop, ti in zip(p.loop_indices, corners[p.index]):
                uv_layer.data[loop].uv = uvs[ti]
        image = bpy.data.images.load(str(Path(atlas_path).resolve()), check_existing=False)
        if tuple(image.size) != (2048, 2048):
            raise ValueError("atlas decode failed")
        image.colorspace_settings.name = "sRGB"
        image.pack()
        mat = bpy.data.materials.new(NAME)
        mat.use_nodes = True
        mat.use_backface_culling = False
        if hasattr(mat, "surface_render_method"):
            mat.surface_render_method = "DITHERED"
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = image
        mask = nodes.new("ShaderNodeMath")
        mask.operation = "GREATER_THAN"
        mask.inputs[1].default_value = CUTOFF
        links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        links.new(tex.outputs["Alpha"], mask.inputs[0])
        links.new(mask.outputs[0], bsdf.inputs["Alpha"])
        bsdf.inputs["Metallic"].default_value = 0
        bsdf.inputs["Roughness"].default_value = 0.63
        mat["h06_provisional_alpha_cutoff"] = CUTOFF
        mesh.materials.append(mat)
        obj = bpy.data.objects.new(NAME, mesh)
        bpy.context.scene.collection.objects.link(obj)
        obj.parent = arm
        obj.matrix_parent_inverse = ident
        obj.matrix_basis = ident
        group = obj.vertex_groups.new(name="head")
        group.add(list(range(len(mesh.vertices))), 1.0, "REPLACE")
        mod = obj.modifiers.new("H06 rigid head", "ARMATURE")
        mod.object = arm
        mod.use_bone_envelopes = False
        mod.use_vertex_groups = True
        if len(obj.vertex_groups) != 1 or any(len(v.groups) != 1 or v.groups[0].group != group.index or abs(v.groups[0].weight - 1) > 1e-7 for v in mesh.vertices):
            raise ValueError("rigid head binding failed")
        obj["h06_status"] = "PROVISIONAL_HOLD_NOT_FINAL_ART"
        obj["h06_source_blob"] = REFERENCE
        obj["h06_groom_blob"] = GROOM
        obj["h06_atlas_blob"] = ATLAS
        obj["h06_secondary_pivots"] = 0
        return obj, {"max_source_error_m": error, "vertices": len(mesh.vertices),
                     "quads": len(mesh.polygons), "head_only": len(mesh.vertices),
                     "alpha_cutoff_provisional": CUTOFF, "visual_status": "HOLD"}
    except Exception:
        if obj is not None:
            bpy.data.objects.remove(obj, do_unlink=True)
        if mesh is not None:
            bpy.data.meshes.remove(mesh)
        if mat is not None:
            bpy.data.materials.remove(mat)
        if image is not None:
            bpy.data.images.remove(image)
        raise


# After actual attachment: verify exported GLB alpha MASK/cutoff, doubleSided,
# JOINTS/WEIGHTS, rigid head turn and matched views. Do not infer exporter parity.
# Do not unhide the source body or produce a final review until clothed assembly.

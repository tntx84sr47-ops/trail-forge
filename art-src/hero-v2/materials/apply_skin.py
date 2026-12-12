"""H04 production material application to a clothed, already rigged G1 source.

Run with LEAD's Blender Python:
  $BLENDER_PY apply_skin.py -- SOURCE.blend MAP_MANIFEST.json NEW_OUTPUT_DIR

This does not create or approve texture art, retopologize, alter weights,
export a final GLB, or change the game. Author supplies actual reviewed
maps for the exact source UV; H10 owns export and H16 acceptance.
"""
import hashlib
import json
import math
import struct
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from starter_uv import validate_height_review, verify_source_uv
from review_visibility import require_render_visible

def require(ok, message):
    if not ok:
        raise RuntimeError(message)

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def uv_digest(mesh, slot, uv):
    h = hashlib.sha256()
    count = 0
    for p in mesh.polygons:
        if p.material_index != slot:
            continue
        count += 1
        h.update(struct.pack("<I", len(p.loop_indices)))
        for li in p.loop_indices:
            x, y = uv.data[li].uv
            require(math.isfinite(x) and math.isfinite(y), "nonfinite UV")
            h.update(struct.pack("<Iff", mesh.loops[li].vertex_index, x, y))
    require(count > 0, "empty skin slot")
    return h.hexdigest(), count

def load_map(root, spec, role, dimensions):
    p = (root / spec["path"]).resolve()
    require(p.is_relative_to(root) and p.is_file(), "map path outside manifest folder")
    require(digest(p) == spec["sha256"], "map hash mismatch: " + role)
    require(spec["colorSpace"] == ("sRGB" if role == "baseColor" else "Non-Color"),
            "wrong declared color space: " + role)
    img = bpy.data.images.load(str(p), check_existing=False)
    require(tuple(img.size) == tuple(dimensions), "map dimensions: " + role)
    img.colorspace_settings.name = spec["colorSpace"]
    img.pack()
    return img

def make_skin(images, uv_name):
    height_review = "height" in images
    mat = bpy.data.materials.new("H04_Skin_HEIGHT_REVIEW_NOT_EXPORT" if height_review else "H04_Skin_PBR")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    output = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    links.new(bsdf.outputs["BSDF"], output.inputs["Surface"])
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = 0.55
    # Use an export-compatible opaque dielectric graph; no baked lighting,
    # extra SSS/coat, alpha blend, or color factor tint in the review material.
    uv = nodes.new("ShaderNodeUVMap")
    uv.uv_map = uv_name
    tex = {}
    for role, image in images.items():
        n = nodes.new("ShaderNodeTexImage")
        n.label, n.image, n.extension = role, image, "EXTEND"
        links.new(uv.outputs["UV"], n.inputs["Vector"])
        tex[role] = n
    links.new(tex["baseColor"].outputs["Color"], bsdf.inputs["Base Color"])
    if height_review:
        # Height is authoring-only, not a tangent normal or displacement.
        # G1.7 encoding has a 0.16 mm full range in scene metres.
        bump = nodes.new("ShaderNodeBump")
        bump.label = "Review height only - bake final tangent normal separately"
        bump.inputs["Strength"].default_value = 1.0
        bump.inputs["Distance"].default_value = 0.00016
        links.new(tex["height"].outputs["Color"], bump.inputs["Height"])
        links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    else:
        normal = nodes.new("ShaderNodeNormalMap")
        normal.space = "TANGENT"
        normal.uv_map = uv_name
        normal.inputs["Strength"].default_value = 1.0
        links.new(tex["normal"].outputs["Color"], normal.inputs["Color"])
        links.new(normal.outputs["Normal"], bsdf.inputs["Normal"])
    channels = nodes.new("ShaderNodeSeparateColor")
    channels.mode = "RGB"
    links.new(tex["orm"].outputs["Color"], channels.inputs["Color"])
    links.new(channels.outputs["Green"], bsdf.inputs["Roughness"])
    links.new(channels.outputs["Blue"], bsdf.inputs["Metallic"])
    # Blender's glTF exporter recognizes this custom group and Occlusion input.
    # AO is deliberately not multiplied into Cycles base color.
    name = "glTF Material Output"
    group = bpy.data.node_groups.get(name)
    if group is None:
        group = bpy.data.node_groups.new(name, "ShaderNodeTree")
        group.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
        group.nodes.new("NodeGroupInput")
    ao = nodes.new("ShaderNodeGroup")
    ao.node_tree = group
    require(ao.inputs.get("Occlusion") is not None, "existing glTF group has no Occlusion")
    links.new(channels.outputs["Red"], ao.inputs["Occlusion"])
    return mat

def build_capture_plan(arm, height, include_hands):
    """One immutable shot plan shared by the baseline and candidate."""
    mid = Vector((0, 0, height * 0.52))
    shots = {}
    def add(name, aim, offset, lens):
        location = aim + offset
        rotation = (aim - location).to_track_quat("-Z", "Y").to_euler()
        shots[name] = {"location": tuple(location), "rotationEuler": tuple(rotation),
                       "lensMm": lens}
    views = {"front": (0, -1, 0), "side": (1, 0, 0), "back": (0, 1, 0),
             "three-quarter": (0.7, -0.7, 0)}
    for name, direction in views.items():
        add(name, mid, Vector(direction).normalized() * height * 2.3, 85)
    head = arm.matrix_world @ arm.pose.bones["head"].head
    aim = head + Vector((0, 0, 0.07))
    add("head", aim, Vector((0.5, -1.1, -0.02)), 120)
    if include_hands:
        # Actual posed hand bones, not guessed hand locations or A-pose points.
        # Opposing views inspect both surfaces; no claim about visibility until
        # the images are viewed. Keep camera distance proportional to stature.
        for side in ("l", "r"):
            bone = arm.pose.bones.get("hand_" + side)
            require(bone is not None, "missing posed hand bone: hand_" + side)
            aim = arm.matrix_world @ ((bone.head + bone.tail) * 0.5)
            sign = 1 if aim.x >= mid.x else -1
            for view, y in (("front", -1), ("rear", 1)):
                offset = Vector((0.8 * sign, y, 0.15)).normalized() * height * 0.38
                add("hand-" + side + "-" + view, aim, offset, 65)
    require(all(math.isfinite(v) for shot in shots.values()
                for key in ("location", "rotationEuler") for v in shot[key]),
            "nonfinite review camera plan")
    return shots

def capture(scene, camera, shots, out, prefix):
    for name, shot in shots.items():
        camera.data.lens = shot["lensMm"]
        camera.location = shot["location"]
        camera.rotation_mode = "XYZ"
        camera.rotation_euler = shot["rotationEuler"]
        scene.render.filepath = str(out / f"{prefix}-{name}.png")
        bpy.ops.render.render(write_still=True)

def validate_wardrobe(scene, body, manifest):
    # Legacy adult calibration has its garments on H_Body. The new fitted
    # starter must explicitly name the actual garment objects/materials.
    kind = manifest.get("reviewKind", "adult-calibration")
    require(kind in ("adult-calibration", "starter-review"), "unknown review kind")
    bindings = manifest.get("wardrobeBindings")
    if bindings is None:
        require(kind == "adult-calibration", "starter needs explicit wardrobe bindings")
        bindings = [{"object": body.name, "material": name} for name in ("H_Tee", "H_Trunks")]
    require(isinstance(bindings, list) and len(bindings) > 0, "empty wardrobe bindings")
    if kind == "starter-review":
        require(bool(manifest.get("wardrobeReviewRef", "").strip()), "missing wardrobe review reference")
    seen, result = set(), []
    for binding in bindings:
        require(isinstance(binding, dict) and set(binding) == {"object", "material"}, "invalid wardrobe binding")
        name, material = binding["object"], binding["material"]
        require(isinstance(name, str) and bool(name.strip()) and isinstance(material, str) and bool(material.strip()), "invalid wardrobe name")
        require((name, material) not in seen and material != "H_Skin", "duplicate binding or skin used as wardrobe")
        seen.add((name, material))
        ob = scene.objects.get(name)
        require(ob is not None and ob.type == "MESH" and not ob.hide_render, "missing/render-hidden garment: " + name)
        slots = {i for i, mat in enumerate(ob.data.materials) if mat and mat.name == material}
        require(bool(slots), "missing garment material: " + material)
        faces = sum(p.material_index in slots for p in ob.data.polygons)
        require(faces > 0, "empty garment material: " + material)
        result.append({"object": name, "material": material, "faces": faces})
    return kind, result

def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    require(len(args) == 3, "usage: apply_skin.py -- SOURCE.blend MAP_MANIFEST.json NEW_OUTPUT_DIR")
    source, manifest, out = [Path(x).expanduser().resolve() for x in args]
    m = json.loads(manifest.read_text(encoding="utf-8"))
    height_review = m["status"] == "LOCKED_STARTER_HEIGHT_REVIEW"
    require(height_review or m["status"] == "AUTHORED_FOR_REVIEW", "unknown review status")
    require(all(isinstance(m[k], str) and m[k].strip() for k in
                ("identity", "provenance", "styleApprovalRef", "sourceApprovalRef", "author")),
            "missing identity or provenance")
    require(digest(source) == m["sourceBlendSha256"], "wrong source .blend")
    require(m["ormChannels"] == {"R":"occlusion","G":"roughness","B":"metallic-zero"}, "ORM convention")
    if height_review:
        raw_maps = {}
        for role, spec in m["maps"].items():
            p = (manifest.parent / spec["path"]).resolve()
            require(p.is_relative_to(manifest.parent) and p.is_file(), "map path outside manifest folder")
            raw_maps[role] = p.read_bytes()
        validate_height_review(m, raw_maps)
    else:
        require(m["normalConvention"] == "MikkTSpace,+Y", "normal convention")
        require(set(m["maps"]) == {"baseColor", "normal", "orm"}, "exactly three maps")
    dims = {"high": ((2048,2048),(2048,2048),(1024,1024)),
            "medium": ((1024,1024),)*3, "low": ((512,512),)*3}
    require(m["tier"] in dims, "unknown tier")
    require(not out.exists(), "output folder must be new")
    bpy.ops.wm.open_mainfile(filepath=str(source))
    body, arm = bpy.data.objects.get("H_Body"), bpy.data.objects.get("H_Rig")
    require(body is not None and body.type == "MESH" and arm is not None and arm.type == "ARMATURE", "expected G1 body and rig")
    slots = [i for i, mat in enumerate(body.data.materials) if mat and mat.name == "H_Skin"]
    require(len(slots) == 1, "one H_Skin slot required")
    slot = slots[0]
    uv = body.data.uv_layers.get("UVMap")
    require(uv is not None, "missing UVMap")
    pin, faces = uv_digest(body.data, slot, uv)
    require(pin == m["skinUvSha256"], "skin UV/layout mismatch: " + pin)
    if height_review:
        base_obj = (manifest.parent / m["sourceUvObj"]).resolve()
        require(base_obj.is_relative_to(manifest.parent) and base_obj.is_file(), "source UV OBJ outside manifest folder")
        require(verify_source_uv(base_obj.read_bytes(), body.data, slot, uv) == faces, "source UV face count mismatch")
    require(bpy.context.scene.camera is not None, "missing saved studio camera")
    review_kind, wardrobe = validate_wardrobe(bpy.context.scene, body, m)
    require_render_visible(body, bpy.context.view_layer, "H_Body")
    for binding in wardrobe:
        require_render_visible(bpy.context.scene.objects.get(binding["object"]), bpy.context.view_layer, binding["object"])
    images = {}
    roles = ("baseColor", "height" if height_review else "normal", "orm")
    for role, size in zip(roles, dims[m["tier"]]):
        images[role] = load_map(manifest.parent, m["maps"][role], role, size)
    height = float(m["heightMetres"])
    require(math.isfinite(height) and height > 0, "invalid height")
    scene = bpy.context.scene
    require(scene.render.engine == "CYCLES", "expected saved Cycles studio")
    camera = scene.camera
    if height_review:
        require(scene.unit_settings.scale_length == 1.0, "height review expects scene metres")
    mat = make_skin(images, uv.name)
    shots = build_capture_plan(arm, height, review_kind == "starter-review")
    out.mkdir(parents=True, exist_ok=False)
    capture(scene, camera, shots, out, "baseline")
    body.data.materials[slot] = mat
    require(uv_digest(body.data, slot, uv) == (pin, faces), "skin layout changed")
    capture(scene, camera, shots, out, "candidate")
    blend = out / ("hero-h04-height-review-NOT-EXPORT.blend" if height_review else "hero-h04-review.blend")
    bpy.ops.wm.save_as_mainfile(filepath=str(blend), compress=True)
    receipt = {"status":"MATERIAL_REVIEW_NOT_FINAL_ART", "sourceBlendSha256":m["sourceBlendSha256"],
               "skinUvSha256":pin, "skinFaces":faces, "tier":m["tier"], "identity":m["identity"],
               "mapManifestSha256":digest(manifest), "blender":bpy.app.version_string,
               "reviewKind":review_kind, "matchedCameraPlan":shots, "wardrobeBindings":wardrobe, "wardrobeReviewRef":m.get("wardrobeReviewRef"),
               "detailMode":"LOCKED_HEIGHT_REVIEW_ONLY" if height_review else "SUPPLIED_MIKKTSPACE_NORMAL",
               "heightEncoding":m.get("heightEncoding") if height_review else None,
               "exportApproval":False, "sourceUvVerifiedAgainstCC0":height_review,
               "recipeCommit":m.get("recipeCommit"), "inputLock":m.get("inputLock"),
               "files":{p.name:{"sha256":digest(p),"bytes":p.stat().st_size} for p in sorted(out.iterdir()) if p.is_file()}}
    (out / "receipt.json").write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")

if __name__ == "__main__":
    main()

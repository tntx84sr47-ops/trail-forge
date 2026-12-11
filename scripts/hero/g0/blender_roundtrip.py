"""HERO G0 diagnostic only: prove Blender source/export/import/CPU rendering.
Run: blender -b --factory-startup --python-exit-code 1 --python scripts/hero-g0-tool-smoke/blender_roundtrip.py -- /absolute/new/output
No game files, external assets, network access, GPU/device or art-quality claims.
"""
import hashlib
import json
import platform
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def digest(path):
    return {"bytes": path.stat().st_size, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    require(len(args) == 1, "Pass one fresh output directory after --")
    out = Path(args[0]).expanduser().resolve()
    out.mkdir(parents=True, exist_ok=True)
    require(not any(out.iterdir()), "Output directory must be empty")
    blend, glb, png = (out / n for n in ("proxy.blend", "proxy.glb", "roundtrip.png"))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 24
    scene.frame_start, scene.frame_end = 1, 24
    # A deliberately non-human diagnostic mesh: UV, material, skin, two bones, clip.
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 1))
    mesh = bpy.context.object
    mesh.name = "G0_UV_Skin_Proxy"
    mesh.scale = (0.6, 0.45, 1.8)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    mat = bpy.data.materials.new("G0_Ochre")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.36, 0.12, 0.045, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.62
    mesh.data.materials.append(mat)

    arm_data = bpy.data.armatures.new("G0_Rig")
    arm = bpy.data.objects.new("G0_Rig", arm_data)
    scene.collection.objects.link(arm)
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    root = arm_data.edit_bones.new("G0_Root")
    root.head, root.tail = (0, 0, 0), (0, 0, 1)
    tip = arm_data.edit_bones.new("G0_Tip")
    tip.head, tip.tail = (0, 0, 1), (0, 0, 2)
    tip.parent = root
    tip.use_connect = True
    bpy.ops.object.mode_set(mode="OBJECT")
    for name, top in (("G0_Root", False), ("G0_Tip", True)):
        group = mesh.vertex_groups.new(name=name)
        ids = [v.index for v in mesh.data.vertices if (v.co.z > 0) == top]
        require(ids, "Empty weight group")
        group.add(ids, 1.0, "REPLACE")
    mod = mesh.modifiers.new("G0_Skin", "ARMATURE")
    mod.object = arm
    mesh.parent = arm
    pose = arm.pose.bones["G0_Tip"]
    pose.rotation_mode = "XYZ"
    for frame, angle in ((1, 0.0), (12, 0.35), (24, 0.0)):
        pose.rotation_euler = (0, angle, 0)
        pose.keyframe_insert(data_path="rotation_euler", frame=frame)
    scene.frame_set(1)
    require(len(mesh.data.uv_layers) > 0, "Missing source UV")
    bpy.ops.wm.save_as_mainfile(filepath=str(blend))
    mesh.select_set(True)
    result = bpy.ops.export_scene.gltf(filepath=str(glb), export_format="GLB", use_selection=True, export_animations=True)
    require("FINISHED" in result and glb.is_file(), "Export failed")
    # Reopen the actual saved source, then independently import the GLB into empty scene.
    bpy.ops.wm.open_mainfile(filepath=str(blend))
    require(bpy.data.objects.get("G0_Rig") is not None, "Saved source did not reopen")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    result = bpy.ops.import_scene.gltf(filepath=str(glb))
    require("FINISHED" in result, "GLB import failed")
    scene = bpy.context.scene
    # LEAD fix: Blender >= 4.1 adds a helper mesh "Icosphere" (custom bone shape) on glTF import; count only skinned meshes
    meshes = [o for o in scene.objects if o.type == "MESH" and any(md.type == "ARMATURE" for md in o.modifiers)]
    rigs = [o for o in scene.objects if o.type == "ARMATURE"]
    require(len(meshes) == 1 and len(rigs) == 1, "Roundtrip mesh/rig count mismatch")
    m, rig = meshes[0], rigs[0]
    require(len(m.data.polygons) > 0 and len(m.data.uv_layers) > 0, "Missing geometry or UV")
    require(len(m.data.materials) > 0, "Missing material")
    require({"G0_Root", "G0_Tip"}.issubset(set(rig.data.bones.keys())), "Missing bones")
    require(any(a.type == "ARMATURE" and a.object == rig for a in m.modifiers), "Missing skin binding")
    require(all(v.groups for v in m.data.vertices), "Unweighted vertex after import")
    require(len(bpy.data.actions) > 0, "Missing animation action")
    require(rig.animation_data is not None, "Missing rig animation binding")
    scene.frame_set(1)

    # CPU offline render deliberately separate from actual GPU / game acceptance.
    world = bpy.data.worlds.new("G0_World")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.14, 0.17, 0.22, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.45
    bpy.ops.object.camera_add(location=(4, -6, 3))
    cam = bpy.context.object
    cam.rotation_euler = (Vector((0, 0, 1)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 3.2
    scene.camera = cam
    bpy.ops.object.light_add(type="AREA", location=(2, -3, 4))
    light = bpy.context.object
    light.rotation_euler = (Vector((0, 0, 1)) - light.location).to_track_quat("-Z", "Y").to_euler()
    light.data.energy = 550
    light.data.shape = "DISK"
    light.data.size = 4
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 16
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(png)
    bpy.ops.render.render(write_still=True)
    require(png.is_file() and png.read_bytes()[:8] == b"\x89PNG\r\n\x1a\n", "Render PNG missing or invalid")
    receipt = {
        "status": "PASS_TOOL_SMOKE_ONLY",
        "blender": bpy.app.version_string,
        "platform": platform.platform(),
        "renderer": "Cycles CPU",
        "mesh_count": len(meshes),
        "rig_count": len(rigs),
        "vertices": len(m.data.vertices),
        "polygons": len(m.data.polygons),
        "uv_layers": len(m.data.uv_layers),
        "bones": list(rig.data.bones.keys()),
        "actions": [a.name for a in bpy.data.actions],
        "files": {p.name: digest(p) for p in (blend, glb, png)},
        "not_verified": ["human art", "Khronos validator", "visual inspection", "Godot", "GPU", "Metal", "physical device", "game integration"],
    }
    (out / "receipt.json").write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
    print("HERO_G0_TOOL_SMOKE", json.dumps(receipt, sort_keys=True))


if __name__ == "__main__":
    main()

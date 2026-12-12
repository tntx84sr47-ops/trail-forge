"""Extra review renders of a built hero .blend (real Cycles): `python render_views.py -- FILE.blend OUT_DIR view[,view...]`
views: back, side, feet (low three-quarter), hands (hip-height close-up), torso (chest close-up), head-back. Same studio light as build_hero_g1.py."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_hero_g1 as g1  # noqa: E402


def main():
    args = sys.argv[sys.argv.index("--") + 1:]
    blend, out = Path(args[0]).resolve(), Path(args[1]).resolve()
    views = (args[2] if len(args) > 2 else "back,side,feet").split(",")
    out.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=str(blend))
    scene = bpy.context.scene
    for o in list(bpy.data.objects):  # the build left its own floor / lights / camera in the file: start from the character only
        if o.type in ("LIGHT", "CAMERA") or o.name.startswith("Plane"):
            bpy.data.objects.remove(o, do_unlink=True)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    top = max(v.co.z for o in bpy.data.objects if o.type == "MESH" and o.name == "H_Body" for v in o.data.vertices)
    cam, mid = g1.studio(scene, top)
    scene.render.resolution_x, scene.render.resolution_y = 900, 900
    bz = lambda n: arm.data.bones[n].head_local  # noqa: E731
    shots = {  # name: (aim point, camera offset, lens)
        "back": (mid, Vector((0, 1, 0)) * top * 2.3, 85),
        "side": (mid, Vector((1, 0, 0)) * top * 2.3, 85),
        "feet": (Vector((0, -0.05, 0.22)), Vector((0.8, -0.9, 0.25)), 85),
        "hands": (bz("hand_l") + Vector((0, 0, 0.05)), Vector((0.9, -1.1, 0.2)), 85),
        "torso": (bz("spine_03"), Vector((0.8, -1.4, 0.15)), 85),
        "head-back": (bz("head") + Vector((0, 0, 0.07)), Vector((-0.7, 1.1, 0.05)), 120),
    }
    for name in views:
        aim, off, lens = shots[name]
        cam.data.lens = lens
        cam.location = aim + off if name not in ("back", "side") else off + Vector((0, 0, 0)) + Vector((0, 0, mid.z))
        cam.rotation_euler = (aim - cam.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(out / f"{blend.stem}-{name}.png")
        bpy.ops.render.render(write_still=True)
        print("RENDERED", scene.render.filepath)


if __name__ == "__main__":
    main()

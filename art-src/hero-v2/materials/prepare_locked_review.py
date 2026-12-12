"""Prepare a pinned H01 starter material manifest from the real staged blend."""
import hashlib
import json
import math
import sys
from pathlib import Path

ROLES = {"baseColor": "baseColor.png", "orm": "orm.png", "height": "height-detail.png"}
RECIPE = "c627aa4e1985f0dc46a69ebfc733bb2e22e24491"


def sha256(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def relative_file(root, p):
    p = p.resolve(strict=True)
    if not p.is_file() or not p.is_relative_to(root):
        raise ValueError("input must be a file inside manifest directory: " + str(p))
    return p.relative_to(root).as_posix()


def make_manifest(source, base, maps_dir, out, metadata, uv_hash, height):
    root = out.parent.resolve(strict=True)
    if out.exists():
        raise FileExistsError(out)
    if not math.isfinite(height) or height <= 0:
        raise ValueError("invalid measured height")
    fields = ("identity", "provenance", "styleApprovalRef", "sourceApprovalRef", "author", "wardrobeReviewRef")
    if any(not isinstance(metadata.get(k), str) or not metadata[k].strip() for k in fields):
        raise ValueError("missing explicit source, author or wardrobe references")
    if not isinstance(metadata.get("wardrobeBindings"), list) or not metadata["wardrobeBindings"]:
        raise ValueError("explicit wardrobe bindings required")
    if len(uv_hash) != 64 or any(c not in "0123456789abcdef" for c in uv_hash):
        raise ValueError("invalid measured UV digest")
    maps = {}
    for role, name in ROLES.items():
        p = maps_dir / name
        maps[role] = {"path": relative_file(root, p), "sha256": sha256(p),
                      "colorSpace": "sRGB" if role == "baseColor" else "Non-Color"}
    return {**{k: metadata[k] for k in fields}, "wardrobeBindings": metadata["wardrobeBindings"],
            **({"reviewFrameObjects": metadata["reviewFrameObjects"]} if "reviewFrameObjects" in metadata else {}),
            "status": "LOCKED_STARTER_HEIGHT_REVIEW", "reviewKind": "starter-review",
            "recipeCommit": RECIPE, "inputLock": "a914ff6b", "tier": "medium",
            "heightEncoding": "linear:-0.08mm:+0.08mm", "heightMetres": height,
            "sourceBlendSha256": sha256(source), "skinUvSha256": uv_hash,
            "sourceUvObj": relative_file(root, base), "maps": maps,
            "ormChannels": {"R": "occlusion", "G": "roughness", "B": "metallic-zero"}}


def main():
    import bpy
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from apply_skin import uv_digest, validate_wardrobe, review_frame_objects
    from starter_uv import validate_height_review, verify_source_uv
    from review_visibility import require_render_visible
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if len(args) != 5:
        raise ValueError("usage: prepare_locked_review.py -- SOURCE.blend base.obj MAPS_DIR METADATA.json NEW_MANIFEST.json")
    source, base, maps_dir, meta, out = [Path(a).expanduser().resolve() for a in args]
    metadata = json.loads(meta.read_text(encoding="utf-8"))
    bpy.ops.wm.open_mainfile(filepath=str(source))
    scene = bpy.context.scene
    body, rig = scene.objects.get("H_Body"), scene.objects.get("H_Rig")
    if body is None or body.type != "MESH" or rig is None or rig.type != "ARMATURE":
        raise ValueError("missing staged body/rig")
    if scene.camera is None or scene.render.engine != "CYCLES" or scene.unit_settings.scale_length != 1.0:
        raise ValueError("expected saved metre-scale Cycles studio")
    slots = [i for i, m in enumerate(body.data.materials) if m and m.name == "H_Skin"]
    uv = body.data.uv_layers.get("UVMap")
    if len(slots) != 1 or uv is None:
        raise ValueError("missing unique skin slot or UVMap")
    slot = slots[0]
    pin, count = uv_digest(body.data, slot, uv)
    if verify_source_uv(base.read_bytes(), body.data, slot, uv) != count:
        raise ValueError("source face count mismatch")
    ids = {v for p in body.data.polygons if p.material_index == slot for v in p.vertices}
    z = [(body.matrix_world @ body.data.vertices[v].co).z for v in ids]
    manifest = make_manifest(source, base, maps_dir, out, metadata, pin, max(z)-min(z))
    _, wardrobe = validate_wardrobe(scene, body, manifest)
    review_frame_objects(scene, body, wardrobe, manifest)
    require_render_visible(body, bpy.context.view_layer, "H_Body")
    for binding in wardrobe:
        require_render_visible(scene.objects.get(binding["object"]), bpy.context.view_layer, binding["object"])
    validate_height_review(manifest, {role: (out.parent / spec["path"]).read_bytes()
                                     for role, spec in manifest["maps"].items()})
    with out.open("x", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
        f.write("\n")
    print("LOCKED_HEIGHT_REVIEW_MANIFEST", out, count, manifest["heightMetres"])


if __name__ == "__main__":
    main()

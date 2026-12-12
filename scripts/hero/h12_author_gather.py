#!/usr/bin/env python3
"""H12: author one Gather Action from the same-asset live reference GLB (bpy 5).

Imports art-src/.../hero-g1-father-a-starter-gather-h12.glb, renames the Action,
applies a light grip/reach polish on the right arm during the strike window,
writes an editable .blend + exported GLB + clearance receipt. No second rig.
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Euler, Vector

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "art-src/hero-v2/anim-actions/references/hero-g1-father-a-starter-gather-h12.glb"
BLEND = ROOT / "art-src/hero-v2/anim-actions/hero-g1-father-a-starter-gather.blend"
OUT_GLB = ROOT / "art-src/hero-v2/anim-actions/references/hero-g1-father-a-starter-gather-h12.glb"
PUBLIC = ROOT / "client/public/assets/hero-v2/actions/hero-g1-father-a-starter-gather-h12.glb"
RECEIPT = ROOT / "docs/hero/qa/h12-gather-authored-20261212.json"
ACTION_NAME = "H12_Gather"


def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_glb(path: Path) -> None:
    bpy.ops.import_scene.gltf(filepath=str(path))


def find_armature():
    for o in bpy.data.objects:
        if o.type == "ARMATURE":
            return o
    raise RuntimeError("no armature in gather reference")


def action_fcurves(action):
    """Blender 5 layered Actions: fcurves live on the slot channelbag."""
    if not action.layers:
        return []
    strip = action.layers[0].strips[0]
    slot = action.slots[0] if action.slots else None
    if slot is None:
        return []
    bag = strip.channelbag(slot)
    return list(bag.fcurves)


def frame_span(action) -> tuple[float, float]:
    frames = sorted({kp.co.x for fc in action_fcurves(action) for kp in fc.keyframe_points})
    if len(frames) < 5:
        raise RuntimeError("too few keyframes")
    return frames[0], frames[-1]


def polish_gather(arm) -> dict:
    """Subtle authored polish: deepen forward reach + wrist flex in mid Action."""
    action = arm.animation_data.action if arm.animation_data else None
    if action is None:
        for a in bpy.data.actions:
            if "gather" in a.name.lower() or a.name.startswith("H12"):
                action = a
                break
    if action is None:
        raise RuntimeError("no gather Action on armature")
    action.name = ACTION_NAME
    if arm.animation_data is None:
        arm.animation_data_create()
    arm.animation_data.action = action

    f0, f1 = frame_span(action)
    mid = f0 + 0.45 * (f1 - f0)
    span = max(1.0, f1 - f0)

    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    polished = []
    for bname, axis, delta, window in (
        ("lowerarm_r", 0, math.radians(-6), 0.18),
        ("hand_r", 0, math.radians(-8), 0.18),
        ("spine_03", 0, math.radians(3), 0.22),
    ):
        pb = arm.pose.bones.get(bname)
        if not pb:
            continue
        pb.rotation_mode = "XYZ"
        for t in (mid - window * span, mid, mid + window * span):
            fr = int(round(t))
            bpy.context.scene.frame_set(fr)
            weight = 1.0 if abs(t - mid) < 0.01 else 0.45
            arm.pose.bones[bname].rotation_euler[axis] += delta * weight
            arm.pose.bones[bname].keyframe_insert(data_path="rotation_euler", index=axis, frame=fr)
        polished.append({"bone": bname, "axis": axis, "delta_deg": round(math.degrees(delta), 2)})
    bpy.ops.object.mode_set(mode="OBJECT")
    return {"action": ACTION_NAME, "frame0": f0, "frame1": f1, "mid": mid, "polish": polished, "layered": True}


def measure(arm) -> dict:
    """Foot / hand_r world samples at start, mid, end of Action."""
    action = arm.animation_data.action
    f0, f1 = frame_span(action)
    mid = f0 + 0.45 * (f1 - f0)
    samples = {}
    for label, fr in (("start", f0), ("mid", mid), ("end", f1)):
        bpy.context.scene.frame_set(int(round(fr)))
        bpy.context.view_layer.update()

        def wpos(name: str):
            b = arm.pose.bones.get(name)
            if not b:
                return None
            return [round(v, 4) for v in (arm.matrix_world @ b.matrix).to_translation()]

        foot_l = wpos("foot_l")
        foot_r = wpos("foot_r")
        hand_r = wpos("hand_r")
        sole = min(foot_l[1], foot_r[1]) if foot_l and foot_r else None
        samples[label] = {
            "frame": int(round(fr)),
            "foot_l": foot_l,
            "foot_r": foot_r,
            "hand_r": hand_r,
            "sole_y": sole,
        }
    return samples


def export_glb(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        export_animations=True,
        export_apply=False,
        export_skins=True,
        export_morph=False,
    )


def main() -> int:
    if not SRC.is_file():
        print("missing source", SRC, file=sys.stderr)
        return 2
    clear_scene()
    import_glb(SRC)
    arm = find_armature()
    meta = polish_gather(arm)
    samples = measure(arm)
    BLEND.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND))
    export_glb(OUT_GLB)
    PUBLIC.parent.mkdir(parents=True, exist_ok=True)
    PUBLIC.write_bytes(OUT_GLB.read_bytes())
    import hashlib
    sha = hashlib.sha256(OUT_GLB.read_bytes()).hexdigest()
    receipt = {
        "role": "H12",
        "utc": "2026-12-12T18:50Z",
        "action": ACTION_NAME,
        "source_ref": str(SRC.relative_to(ROOT)),
        "blend": str(BLEND.relative_to(ROOT)),
        "glb": str(OUT_GLB.relative_to(ROOT)),
        "public": str(PUBLIC.relative_to(ROOT)),
        "sha256": sha,
        "bytes": OUT_GLB.stat().st_size,
        "authoring": meta,
        "samples": samples,
        "notes": [
            "same-asset Gather Action polish (reach/wrist/spine)",
            "editable .blend for further H12 work",
            "runtime public GLB replaced for herov2 play",
            "final contact/visual still HOLD for H16",
        ],
        "pages_dispatch": False,
    }
    RECEIPT.parent.mkdir(parents=True, exist_ok=True)
    RECEIPT.write_text(json.dumps(receipt, indent=2) + "\n")
    print(json.dumps({"status": "OK", "action": ACTION_NAME, "sha256": sha, "blend": str(BLEND)}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

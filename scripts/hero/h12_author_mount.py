#!/usr/bin/env python3
"""H12: author one Mount Action from the same-asset live reference GLB (bpy 5).

Imports art-src/.../hero-g1-father-a-starter-mount-h12.glb, renames the Action,
applies seated thigh/calf + rein polish via quaternion composition (source clips
are quaternion-tracked; Euler keys are ignored by glTF export),
writes an editable .blend + exported GLB + clearance receipt. No second rig.
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Euler, Quaternion

ROOT = Path(__file__).resolve().parents[2]
PRISTINE = ROOT / "art-src/hero-v2/anim-actions/references/hero-g1-father-a-starter-mount-h12.pristine.glb"
SRC = PRISTINE if PRISTINE.is_file() else ROOT / "art-src/hero-v2/anim-actions/references/hero-g1-father-a-starter-mount-h12.glb"
BLEND = ROOT / "art-src/hero-v2/anim-actions/hero-g1-father-a-starter-mount.blend"
OUT_GLB = ROOT / "art-src/hero-v2/anim-actions/references/hero-g1-father-a-starter-mount-h12.glb"
PUBLIC = ROOT / "client/public/assets/hero-v2/actions/hero-g1-father-a-starter-mount-h12.glb"
RECEIPT = ROOT / "docs/hero/qa/h12-mount-authored-20261212.json"
ACTION_NAME = "H12_Mount"

# H16 seat wrap locks — hold with riderLift 1.90
MOUNT_THIGH_X = 62.0
MOUNT_THIGH_Y = 66.0
MOUNT_CALF_X = -40.0
# Calf Y is not a named H16 lock (only CALF_X / THIGH_X/Y are) — lateral hang to ease saddle-box clip
MOUNT_CALF_Y = 30.0
MOUNT_PELVIS = (0.0, 0.0, 0.0)
# Foot tuck (not a named H16 scalar lock) — clears saddle-box intersect without moving thigh locks
MOUNT_FOOT_X = -32.0
MOUNT_FOOT_Y = 18.0
# Hand X/Y free under wrap locks — rein-grip curl toward withers (Y drop held at ±20)
MOUNT_HAND_X = -10.0
MOUNT_HAND_Y = 20.0
# Lowerarm pitch free — deeper elbow shelf toward withers (upperarm held -24)
MOUNT_LOWERARM_X = -42.0
# Upperarm pitch free — mild tuck toward rein shelf
MOUNT_UPPERARM_X = -24.0



def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_glb(path: Path) -> None:
    bpy.ops.import_scene.gltf(filepath=str(path))


def find_armature():
    for o in bpy.data.objects:
        if o.type == "ARMATURE":
            return o
    raise RuntimeError("no armature in mount reference")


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


def channelbag(action):
    return action.layers[0].strips[0].channelbag(action.slots[0])


def drop_euler_curves(action) -> int:
    """Remove rotation_euler fcurves so glTF keeps a single quaternion rotation mode."""
    if not action.layers or not action.slots:
        return 0
    bag = channelbag(action)
    removed = 0
    for fc in list(bag.fcurves):
        if ".rotation_euler" in fc.data_path:
            bag.fcurves.remove(fc)
            removed += 1
    return removed


def quat_curves(bag, bone: str) -> dict[int, object]:
    path = f'pose.bones["{bone}"].rotation_quaternion'
    return {fc.array_index: fc for fc in bag.fcurves if fc.data_path == path}


def eval_quat(bag, bone: str, fr: float) -> Quaternion:
    curves = quat_curves(bag, bone)
    if len(curves) < 4:
        raise RuntimeError(f"missing quaternion curves for {bone}")
    return Quaternion([curves[i].evaluate(fr) for i in range(4)])


def write_quat(bag, bone: str, fr: float, q: Quaternion) -> None:
    curves = quat_curves(bag, bone)
    for i in range(4):
        fc = curves[i]
        found = None
        for kp in fc.keyframe_points:
            if abs(kp.co.x - fr) < 0.02:
                found = kp
                break
        if found is not None:
            found.co.y = q[i]
        else:
            fc.keyframe_points.insert(fr, q[i])
        fc.update()


def polish_mount(arm) -> dict:
    """Seat polish: write quaternion deltas into layered Action fcurves (bpy5)."""
    action = arm.animation_data.action if arm.animation_data else None
    if action is None:
        for a in bpy.data.actions:
            if "mount" in a.name.lower() or a.name.startswith("H12"):
                action = a
                break
    if action is None:
        raise RuntimeError("no mount Action on armature")
    action.name = ACTION_NAME
    if arm.animation_data is None:
        arm.animation_data_create()
    arm.animation_data.action = action

    dropped = drop_euler_curves(action)
    bag = channelbag(action)

    f0, f1 = frame_span(action)
    span = max(1.0, f1 - f0)
    # Mount capture: before → seated. Seat holds for the latter ~70% of the clip.
    seat0 = f0 + 0.28 * span
    seat1 = f1
    mid = seat0 + 0.5 * (seat1 - seat0)
    all_frames = sorted({kp.co.x for fc in bag.fcurves for kp in fc.keyframe_points})
    seat_frames = [f for f in all_frames if f >= seat0 - 0.01]

    # Mid-barrel astride: thigh hug X62/Y66 + calf X-40 foot tuck (footSpread~0.28); upright pelvis (tuck removed — withers 0.276)
    # so riderLift can clear the barrel top. Pristine base only.
    seat_deltas = (
        ("thigh_l", (MOUNT_THIGH_X, MOUNT_THIGH_Y, 0.0)),
        ("thigh_r", (MOUNT_THIGH_X, -MOUNT_THIGH_Y, 0.0)),
        ("calf_l", (MOUNT_CALF_X, MOUNT_CALF_Y, 0.0)),
        ("calf_r", (MOUNT_CALF_X, -MOUNT_CALF_Y, 0.0)),
        ("foot_l", (MOUNT_FOOT_X, MOUNT_FOOT_Y, 0.0)),
        ("foot_r", (MOUNT_FOOT_X, -MOUNT_FOOT_Y, 0.0)),
        ("pelvis", MOUNT_PELVIS),
        ("spine_01", (4.0, 0.0, 0.0)),
        ("spine_02", (3.0, 0.0, 0.0)),
        ("spine_03", (2.0, 0.0, 0.0)),
        # Hands almost on withers midline — mild elbow flex toward seat (no forward reach)
        # grid win: upperarm -24 + lowerarm -38 + hand Y±MOUNT_HAND_Y; HAND_X free curl
        ("upperarm_l", (MOUNT_UPPERARM_X, 0.0, 0.0)),
        ("upperarm_r", (MOUNT_UPPERARM_X, 0.0, 0.0)),
        ("lowerarm_l", (MOUNT_LOWERARM_X, 0.0, 0.0)),
        ("lowerarm_r", (MOUNT_LOWERARM_X, 0.0, 0.0)),
        ("hand_l", (MOUNT_HAND_X, MOUNT_HAND_Y, 0.0)),
        ("hand_r", (MOUNT_HAND_X, -MOUNT_HAND_Y, 0.0)),
        # Rein grip curl (both hands)
        ("index_01_l", (60.0, 0.0, 0.0)),
        ("index_02_l", (48.0, 0.0, 0.0)),
        ("middle_01_l", (62.0, 0.0, 0.0)),
        ("middle_02_l", (50.0, 0.0, 0.0)),
        ("ring_01_l", (56.0, 0.0, 0.0)),
        ("ring_02_l", (46.0, 0.0, 0.0)),
        ("thumb_01_l", (26.0, -34.0, 0.0)),
        ("thumb_02_l", (30.0, 0.0, 0.0)),
        ("index_01_r", (60.0, 0.0, 0.0)),
        ("index_02_r", (48.0, 0.0, 0.0)),
        ("middle_01_r", (62.0, 0.0, 0.0)),
        ("middle_02_r", (50.0, 0.0, 0.0)),
        ("ring_01_r", (56.0, 0.0, 0.0)),
        ("ring_02_r", (46.0, 0.0, 0.0)),
        ("thumb_01_r", (26.0, 34.0, 0.0)),
        ("thumb_02_r", (30.0, 0.0, 0.0)),
    )

    polished = []
    for bname, deg in seat_deltas:
        if not quat_curves(bag, bname):
            continue
        delta = Euler(tuple(math.radians(d) for d in deg), "XYZ").to_quaternion()
        for fr in seat_frames:
            # Ease across the first ~12% of the seat window
            t = 0.0 if seat1 <= seat0 else (fr - seat0) / (seat1 - seat0)
            w = 0.35 + 0.65 * min(1.0, max(0.0, t / 0.12))
            base = eval_quat(bag, bname, fr)
            ease = Quaternion((1.0, 0.0, 0.0, 0.0)).slerp(delta, w)
            write_quat(bag, bname, fr, (ease @ base).normalized())
        polished.append({"bone": bname, "delta_deg": list(deg), "mode": "quaternion_fcurve", "keys": len(seat_frames)})
    return {
        "action": ACTION_NAME,
        "frame0": f0,
        "frame1": f1,
        "mid": mid,
        "seat0": seat0,
        "seat_keys": len(seat_frames),
        "polish": polished,
        "dropped_euler": dropped,
        "layered": True,
        "intent": "mid-barrel astride + short held reins (pristine; moderate arm)",
    }


def measure(arm) -> dict:
    """Foot / hand_r world samples at start, mid, end of Action."""
    action = arm.animation_data.action
    f0, f1 = frame_span(action)
    mid = f0 + 0.55 * (f1 - f0)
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
        calf_l = wpos("calf_l")
        calf_r = wpos("calf_r")
        pelvis = wpos("pelvis")
        sole = min(foot_l[1], foot_r[1]) if foot_l and foot_r else None
        samples[label] = {
            "frame": int(round(fr)),
            "foot_l": foot_l,
            "foot_r": foot_r,
            "hand_r": hand_r,
            "calf_l": calf_l,
            "calf_r": calf_r,
            "pelvis": pelvis,
            "sole_y": sole,
            "knee_spread": round(abs(calf_l[0] - calf_r[0]), 4) if calf_l and calf_r else None,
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
    meta = polish_mount(arm)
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
        "utc": "2026-12-12T18:57Z",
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
            "same-asset Mount Action polish (quaternion seat + rein)",
            "editable .blend for further H12 work",
            "runtime public GLB replaced for herov2 play",
            "final contact/visual still HOLD for H16",
        ],
        "pages_dispatch": False,
    }
    RECEIPT.parent.mkdir(parents=True, exist_ok=True)
    RECEIPT.write_text(json.dumps(receipt, indent=2) + "\n")
    print(json.dumps({"status": "OK", "action": ACTION_NAME, "sha256": sha, "samples": samples, "blend": str(BLEND)}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

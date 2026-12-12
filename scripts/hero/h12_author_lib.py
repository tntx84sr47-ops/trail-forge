"""Shared bpy5 helpers for H12 same-asset Action polish (quaternion fcurves)."""
from __future__ import annotations

from mathutils import Euler, Quaternion


def channelbag(action):
    return action.layers[0].strips[0].channelbag(action.slots[0])


def action_fcurves(action):
    if not action.layers or not action.slots:
        return []
    return list(channelbag(action).fcurves)


def frame_span(action) -> tuple[float, float]:
    frames = sorted({kp.co.x for fc in action_fcurves(action) for kp in fc.keyframe_points})
    if len(frames) < 5:
        raise RuntimeError("too few keyframes")
    return frames[0], frames[-1]


def drop_euler_curves(action) -> int:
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


def polish_window(
    action,
    *,
    deltas: tuple[tuple[str, tuple[float, float, float]], ...],
    center: float,
    half_width: float,
    ease_frac: float = 0.35,
) -> dict:
    """Compose Euler-degree deltas onto quaternion keys inside [center±half_width*span]."""
    import math

    dropped = drop_euler_curves(action)
    bag = channelbag(action)
    f0, f1 = frame_span(action)
    span = max(1.0, f1 - f0)
    w0 = center - half_width * span
    w1 = center + half_width * span
    all_frames = sorted({kp.co.x for fc in bag.fcurves for kp in fc.keyframe_points})
    keys = [f for f in all_frames if w0 - 0.01 <= f <= w1 + 0.01]
    polished = []
    for bname, deg in deltas:
        if not quat_curves(bag, bname):
            continue
        delta = Euler(tuple(math.radians(d) for d in deg), "XYZ").to_quaternion()
        for fr in keys:
            # Bell ease: 0 at edges → 1 at center
            t = 0.0 if w1 <= w0 else (fr - w0) / (w1 - w0)
            dist = abs(t - 0.5) * 2.0
            w = max(0.0, 1.0 - dist)
            w = ease_frac + (1.0 - ease_frac) * w
            base = eval_quat(bag, bname, fr)
            ease = Quaternion((1.0, 0.0, 0.0, 0.0)).slerp(delta, w)
            write_quat(bag, bname, fr, (ease @ base).normalized())
        polished.append({"bone": bname, "delta_deg": list(deg), "mode": "quaternion_fcurve", "keys": len(keys)})
    return {
        "frame0": f0,
        "frame1": f1,
        "center": center,
        "window_keys": len(keys),
        "dropped_euler": dropped,
        "polish": polished,
        "layered": True,
    }

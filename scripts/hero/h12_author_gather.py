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

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from h12_author_lib import frame_span, polish_window  # noqa: E402

# Prefer a pristine clip (no stacked polish). Fallback to the live reference.
PRISTINE = ROOT / "art-src/hero-v2/anim-actions/references/hero-g1-father-a-starter-gather-h12.pristine.glb"
SRC = PRISTINE if PRISTINE.is_file() else ROOT / "art-src/hero-v2/anim-actions/references/hero-g1-father-a-starter-gather-h12.glb"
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


def polish_gather(arm) -> dict:
    """Chop/reach polish via quaternion fcurves on the mid strike window."""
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
    meta = polish_window(
        action,
        center=mid,
        half_width=0.32,
        deltas=(
            ("spine_02", (8.0, 0.0, 0.0)),
            ("spine_03", (12.0, 0.0, -6.0)),
            ("clavicle_r", (0.0, 0.0, -10.0)),
            ("upperarm_r", (-35.0, 15.0, 0.0)),
            ("lowerarm_r", (-55.0, 0.0, 0.0)),
            ("hand_r", (-34.0, 10.0, 16.0)),
            ("upperarm_l", (-14.0, -10.0, 0.0)),
            ("lowerarm_l", (-26.0, 0.0, 0.0)),
            ("hand_l", (-20.0, -10.0, -12.0)),
            # Right-hand axe wrap — distal tip curl (index bias for residual air)
            ("index_01_r", (118.0, 0.0, 0.0)),
            ("index_02_r", (110.0, 0.0, 0.0)),
            ("index_03_r", (102.0, 0.0, 0.0)),
            ("middle_01_r", (110.0, 0.0, 0.0)),
            ("middle_02_r", (104.0, 0.0, 0.0)),
            ("middle_03_r", (96.0, 0.0, 0.0)),
            ("ring_01_r", (102.0, 0.0, 0.0)),
            ("ring_02_r", (96.0, 0.0, 0.0)),
            ("ring_03_r", (86.0, 0.0, 0.0)),
            ("pinky_01_r", (94.0, 0.0, 0.0)),
            ("pinky_02_r", (88.0, 0.0, 0.0)),
            ("pinky_03_r", (78.0, 0.0, 0.0)),
            ("thumb_01_r", (62.0, 80.0, 24.0)),
            ("thumb_02_r", (72.0, 18.0, 0.0)),
            ("thumb_03_r", (64.0, 0.0, 0.0)),
            # Left support hand on shaft — tighter wrap to match right tip curl
            ("index_01_l", (58.0, 0.0, 0.0)),
            ("index_02_l", (48.0, 0.0, 0.0)),
            ("index_03_l", (36.0, 0.0, 0.0)),
            ("middle_01_l", (60.0, 0.0, 0.0)),
            ("middle_02_l", (50.0, 0.0, 0.0)),
            ("middle_03_l", (36.0, 0.0, 0.0)),
            ("ring_01_l", (56.0, 0.0, 0.0)),
            ("ring_02_l", (46.0, 0.0, 0.0)),
            ("thumb_01_l", (32.0, 42.0, 0.0)),
            ("thumb_02_l", (36.0, 0.0, 0.0)),
        ),
    )
    meta["action"] = ACTION_NAME
    meta["mid"] = mid
    meta["intent"] = "chop reach + tight two-hand axe wrap (pristine; tip residual plateau ACK — no further proxy chase)"
    return meta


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
        "source_ref": str(SRC.relative_to(ROOT)) if SRC.is_relative_to(ROOT) else str(SRC),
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

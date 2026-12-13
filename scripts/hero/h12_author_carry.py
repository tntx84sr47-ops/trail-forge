#!/usr/bin/env python3
"""H12: author one Carry Action from the same-asset live reference GLB (bpy 5).

Imports art-src/.../hero-g1-father-a-starter-carry-h12.glb, renames the Action,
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
# Prefer pristine clip (no stacked polish). Fallback to the live reference.
PRISTINE = ROOT / "art-src/hero-v2/anim-actions/references/hero-g1-father-a-starter-carry-h12.pristine.glb"
SRC = PRISTINE if PRISTINE.is_file() else ROOT / "art-src/hero-v2/anim-actions/references/hero-g1-father-a-starter-carry-h12.glb"
BLEND = ROOT / "art-src/hero-v2/anim-actions/hero-g1-father-a-starter-carry.blend"
OUT_GLB = ROOT / "art-src/hero-v2/anim-actions/references/hero-g1-father-a-starter-carry-h12.glb"
PUBLIC = ROOT / "client/public/assets/hero-v2/actions/hero-g1-father-a-starter-carry-h12.glb"
RECEIPT = ROOT / "docs/hero/qa/h12-carry-authored-20261212.json"
ACTION_NAME = "H12_Carry"

# H16 contact lock — do not push past this adduct ceiling
CARRY_ADDUCT_DEG = 139.0
CARRY_LA_DEG = 80.0
CARRY_SPINE01_X = 10.0
CARRY_UA_X = -42.0



def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_glb(path: Path) -> None:
    bpy.ops.import_scene.gltf(filepath=str(path))


def find_armature():
    for o in bpy.data.objects:
        if o.type == "ARMATURE":
            return o
    raise RuntimeError("no armature in carry reference")



def polish_carry(arm) -> dict:
    """Action polish via quaternion fcurves on the mid window."""
    action = arm.animation_data.action if arm.animation_data else None
    if action is None:
        for a in bpy.data.actions:
            if "carry" in a.name.lower() or a.name.startswith("H12"):
                action = a
                break
    if action is None:
        raise RuntimeError("no carry Action on armature")
    action.name = ACTION_NAME
    if arm.animation_data is None:
        arm.animation_data_create()
    arm.animation_data.action = action

    f0, f1 = frame_span(action)
    mid = f0 + 0.45 * (f1 - f0)
    meta = polish_window(
        action,
        center=mid,
        half_width=0.40,
        deltas=(
            # Lean-back clears child head vs carrier face/cap (H16 clip note).
            ("spine_01", (CARRY_SPINE01_X, 0.0, 0.0)),
            ("spine_02", (4.0, 0.0, 0.0)),
            # Shelf + contact: strong adduct restored, elbows forward, forearms under.
            # Hold ±139 — ±140 overshot Z air (legs gap rose)
            ("upperarm_l", (CARRY_UA_X, -CARRY_ADDUCT_DEG, 4.0)),
            ("upperarm_r", (CARRY_UA_X, CARRY_ADDUCT_DEG, -4.0)),
            ("lowerarm_l", (CARRY_LA_DEG, -107.0, 3.0)),
            ("lowerarm_r", (CARRY_LA_DEG, 107.0, -3.0)),
            # Palms in/under — support read without side-only pinch.
            ("hand_l", (-12, -80.0, -10.0)),
            ("hand_r", (-12, 80.0, 10.0)),
            # Cradle curl
            ("index_01_r", (68.0, 0.0, 0.0)),
            ("index_02_r", (55.0, 0.0, 0.0)),
            ("index_03_r", (40.0, 0.0, 0.0)),
            ("middle_01_r", (70.0, 0.0, 0.0)),
            ("middle_02_r", (58.0, 0.0, 0.0)),
            ("middle_03_r", (42.0, 0.0, 0.0)),
            ("ring_01_r", (65.0, 0.0, 0.0)),
            ("ring_02_r", (52.0, 0.0, 0.0)),
            ("ring_03_r", (38.0, 0.0, 0.0)),
            ("thumb_01_r", (32.0, 42.0, 0.0)),
            ("thumb_02_r", (36.0, 0.0, 0.0)),
            ("index_01_l", (68.0, 0.0, 0.0)),
            ("index_02_l", (55.0, 0.0, 0.0)),
            ("index_03_l", (40.0, 0.0, 0.0)),
            ("middle_01_l", (70.0, 0.0, 0.0)),
            ("middle_02_l", (58.0, 0.0, 0.0)),
            ("middle_03_l", (42.0, 0.0, 0.0)),
            ("ring_01_l", (65.0, 0.0, 0.0)),
            ("ring_02_l", (52.0, 0.0, 0.0)),
            ("ring_03_l", (38.0, 0.0, 0.0)),
            ("thumb_01_l", (32.0, -42.0, 0.0)),
            ("thumb_02_l", (36.0, 0.0, 0.0)),
        ),
    )
    meta["action"] = ACTION_NAME
    meta["mid"] = mid
    meta["intent"] = "support-shelf under2: UA-42/LA80 + spine_01 10 lean (±139; nest with SHOULDER)"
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
    meta = polish_carry(arm)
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
            "same-asset Carry Action polish (reach/wrist/spine)",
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

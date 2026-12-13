"""CMU ASF/AMC forward kinematics. Pure Python, no MakeHuman code.

The Graphics Lab database (mocap.cs.cmu.edu) is free for any use, including commercial,
with acknowledgement. Bone directions come out Y-up, in the ASF length unit (inches * scale).

Used to retarget onto the MakeHuman game_engine skeleton (same bone names the hero rig drives).
"""
from __future__ import annotations

import math
from pathlib import Path

Vec = tuple[float, float, float]
Mat = tuple[tuple[float, float, float], tuple[float, float, float], tuple[float, float, float]]

I3: Mat = ((1, 0, 0), (0, 1, 0), (0, 0, 1))


def _rx(a: float) -> Mat:
    c, s = math.cos(a), math.sin(a)
    return ((1, 0, 0), (0, c, -s), (0, s, c))


def _ry(a: float) -> Mat:
    c, s = math.cos(a), math.sin(a)
    return ((c, 0, s), (0, 1, 0), (-s, 0, c))


def _rz(a: float) -> Mat:
    c, s = math.cos(a), math.sin(a)
    return ((c, -s, 0), (s, c, 0), (0, 0, 1))


def mul(a: Mat, b: Mat) -> Mat:
    return tuple(tuple(sum(a[i][k] * b[k][j] for k in range(3)) for j in range(3)) for i in range(3))  # type: ignore[return-value]


def apply(m: Mat, v: Vec) -> Vec:
    return (
        m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
        m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
        m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
    )


def euler(order: str | list[str], angles: list[float]) -> Mat:
    m = I3
    channels = list(order) if isinstance(order, list) else list(order.lower())
    # "xyz" -> x,y,z ; ["rx","ry"] -> x,y
    keys = [c[-1] for c in channels]
    for ch, a in zip(keys, angles):
        r = {"x": _rx, "y": _ry, "z": _rz}[ch](a)
        m = mul(m, r)
    return m


class Bone:
    def __init__(self, name: str, direction: Vec, length: float, axis: Vec, order: str, dof: list[str], parent: str | None):
        self.name = name
        self.direction = direction
        self.length = length
        self.axis = axis
        self.order = order
        self.dof = dof
        self.parent = parent
        self.children: list[str] = []


def parse_asf(text: str) -> tuple[dict[str, Bone], float]:
    lines = [ln.strip() for ln in text.splitlines()]
    scale = 1.0
    bones: dict[str, Bone] = {}
    parents: dict[str, str | None] = {"root": None}
    i = 0
    while i < len(lines):
        if lines[i].startswith("length") and i > 0 and lines[i - 1] == ":units":
            pass
        if lines[i].startswith("length ") and ":units" in "\n".join(lines[max(0, i - 5):i]):
            scale = float(lines[i].split()[1])
        if lines[i] == "begin":
            name, direction, length, axis, order, dof = "", (0.0, 0.0, 0.0), 0.0, (0.0, 0.0, 0.0), "xyz", []
            i += 1
            while i < len(lines) and lines[i] != "end":
                p = lines[i].split()
                if p[0] == "name":
                    name = p[1]
                elif p[0] == "direction":
                    direction = (float(p[1]), float(p[2]), float(p[3]))
                elif p[0] == "length":
                    length = float(p[1])
                elif p[0] == "axis":
                    axis = (float(p[1]), float(p[2]), float(p[3]))
                    order = p[4] if len(p) > 4 else "XYZ"
                elif p[0] == "dof":
                    dof = [x.lower() for x in p[1:]]
                i += 1
            if name:
                bones[name] = Bone(name, direction, length, axis, order, dof, None)
        elif lines[i].startswith(":hierarchy"):
            i += 1
            if i < len(lines) and lines[i] == "begin":
                i += 1
            while i < len(lines) and lines[i] != "end":
                p = lines[i].split()
                if p:
                    for c in p[1:]:
                        parents[c] = p[0]
                i += 1
        i += 1
    for name, parent in parents.items():
        if name == "root":
            continue
        if name in bones:
            bones[name].parent = None if parent == "root" else parent
    for b in bones.values():
        if b.parent and b.parent in bones:
            bones[b.parent].children.append(b.name)
    return bones, scale


def parse_amc(text: str) -> list[dict[str, list[float]]]:
    frames: list[dict[str, list[float]]] = []
    cur: dict[str, list[float]] | None = None
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line[0] in "#:" or line.startswith("!"):
            continue
        if line.isdigit():
            cur = {}
            frames.append(cur)
            continue
        if cur is None:
            continue
        p = line.split()
        cur[p[0]] = [float(x) for x in p[1:]]
    return frames


def _deg(rad_or_deg: float) -> float:
    return math.radians(rad_or_deg)


def frame_directions(bones: dict[str, Bone], frame: dict[str, list[float]], names: list[str]) -> dict[str, Vec]:
    """World-space unit directions (Y-up) for the named bones."""
    orient: dict[str, Mat] = {}
    root = frame.get("root", [0, 0, 0, 0, 0, 0])
    # root RX RY RZ, axis XYZ
    orient["root"] = euler("xyz", [_deg(root[3]), _deg(root[4]), _deg(root[5])])

    def walk(name: str) -> None:
        b = bones.get(name)
        if not b:
            return
        parent = b.parent or "root"
        C = euler(b.order, [_deg(b.axis[0]), _deg(b.axis[1]), _deg(b.axis[2])])
        vals = frame.get(name, [])
        ang = {d: 0.0 for d in b.dof}
        for d, v in zip(b.dof, vals):
            ang[d] = _deg(v)
        R = euler(b.dof, [ang[d] for d in b.dof]) if b.dof else I3
        # C * R * Cinv
        Cinv = tuple(tuple(C[j][i] for j in range(3)) for i in range(3))  # type: ignore[misc]
        local = mul(mul(C, R), Cinv)  # type: ignore[arg-type]
        orient[name] = mul(orient[parent], local)
        for c in b.children:
            walk(c)

    # roots of the bone tree
    roots = [n for n, b in bones.items() if b.parent is None]
    for n in roots:
        walk(n)
    out: dict[str, Vec] = {}
    for name in names:
        b = bones.get(name)
        if not b or name not in orient:
            continue
        d = apply(orient[name], b.direction)
        L = math.sqrt(d[0] ** 2 + d[1] ** 2 + d[2] ** 2) or 1.0
        out[name] = (d[0] / L, d[1] / L, d[2] / L)
    return out


# CMU bone -> MakeHuman game_engine bone. Same skeleton the hero agent drives (SPEC_MH / rig.game_engine.json).
CMU_TO_MH = {
    "lowerback": "spine_01",
    "upperback": "spine_02",
    "thorax": "spine_03",
    "lowerneck": "neck_01",
    "head": "head",
    "lhumerus": "upperarm_l",
    "lradius": "lowerarm_l",
    "lhand": "hand_l",
    "rhumerus": "upperarm_r",
    "rradius": "lowerarm_r",
    "rhand": "hand_r",
    "lfemur": "thigh_l",
    "ltibia": "calf_l",
    "lfoot": "foot_l",
    "rfemur": "thigh_r",
    "rtibia": "calf_r",
    "rfoot": "foot_r",
    "lthumb": "thumb_01_l",
    "lfingers": "index_01_l",
    "rthumb": "thumb_01_r",
    "rfingers": "index_01_r",
}

# The hero contract (hero-glb-live SPEC_MH) must stay a subset of this rig.
HERO_SPEC_BONES = (
    "spine_01", "spine_02", "spine_03", "neck_01", "head",
    "upperarm_l", "lowerarm_l", "upperarm_r", "lowerarm_r",
    "thigh_l", "calf_l", "foot_l", "thigh_r", "calf_r", "foot_r",
)


def yup_to_blender(v: Vec) -> Vec:
    """ASF Y-up, Z forward -> Blender Z-up, same map the hero builder uses for the CC0 mesh: (x, -z, y)."""
    return (v[0], -v[2], v[1])


def clip_directions(asf: str, amc: str, stride: int = 4, limit: int = 48) -> list[dict[str, Vec]]:
    bones, _ = parse_asf(Path(asf).read_text(encoding="utf-8", errors="replace"))
    frames = parse_amc(Path(amc).read_text(encoding="utf-8", errors="replace"))
    names = list(CMU_TO_MH)
    out = []
    frozen = None
    for fr in frames[::stride][:limit]:
        fr = dict(fr)
        root = list(fr.get("root", [0, 0, 0, 0, 0, 0]))
        if frozen is None:
            frozen = root[3:6]
        else:
            root[3:6] = frozen
        fr["root"] = root
        d = frame_directions(bones, fr, names)
        out.append({CMU_TO_MH[k]: yup_to_blender(v) for k, v in d.items()})
    return out

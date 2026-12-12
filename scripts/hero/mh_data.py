"""Clean-room reader of the MakeHuman / MPFB2 **CC0 data** (base mesh, macro targets, game_engine rig and weights).

No MPFB / MakeHuman CODE is used or imported (it is GPL); only the data files, which their authors released as CC0
(mpfb2 LICENSE.ASSETS.md, base.obj header: «explicitly released as CC0 in september 2020»: Data Collection AB, Joel Palmius, Jonas Hauquier).
The blending rules below are re-implemented from the data itself (targets/macrodetails/macro.json) so the result is ours.

Default = the vendored CC0 subset art-src/hero-v2/mh-cc0/data (PROVENANCE.md, commit 3dd4b202); HERO_MH_DATA = `src/mpfb/data` of a full checkout
of github.com/makehumancommunity/mpfb2 for targets outside the subset.
"""
import collections
import gzip
import json
import os
from pathlib import Path

DM = 0.1  # the base mesh is in decimetres


def data_dir():
    vendored = Path(__file__).resolve().parents[2] / "art-src" / "hero-v2" / "mh-cc0" / "data"  # CC0 subset kept in the repo (PROVENANCE.md)
    p = Path(os.environ.get("HERO_MH_DATA", str(vendored)))
    if not (p / "3dobjs" / "base.obj").is_file():
        raise RuntimeError(f"HERO_MH_DATA does not point at the MPFB data dir: {p}")
    return p


def load_obj(path):
    V, VT, groups = [], [], collections.OrderedDict()
    cur = None
    for line in open(path, encoding="utf-8"):
        p = line.split()
        if not p:
            continue
        if p[0] == "v":
            V.append((float(p[1]), float(p[2]), float(p[3])))
        elif p[0] == "vt":
            VT.append((float(p[1]), float(p[2])))
        elif p[0] == "g":
            cur = p[1]
            groups.setdefault(cur, [])
        elif p[0] == "f":
            face = []
            for t in p[1:]:
                a = t.split("/")
                face.append((int(a[0]) - 1, int(a[1]) - 1 if len(a) > 1 and a[1] else -1))
            groups[cur].append(face)
    return V, VT, groups


def load_target(path):
    out = {}
    with gzip.open(path, "rt") as f:
        for line in f:
            if not line.strip() or line[0] == "#":
                continue
            a = line.split()
            out[int(a[0])] = (float(a[1]), float(a[2]), float(a[3]))
    return out


# ---- macro weights (hat functions, as in macro.json: baby 0 / child .1875 / young .5 / old 1) ----
def tri(v, a, b, c):
    """1 at b, 0 at a and c, linear between."""
    if v <= a or v >= c:
        return 0.0 if v != b else 1.0
    return (v - a) / (b - a) if v < b else (c - v) / (c - b)


def age_weights(a):
    return {
        "baby": max(0.0, 1 - a / 0.1875),
        "child": tri(a, 0.0, 0.1875, 0.5) if a > 0 else 0.0,
        "young": tri(a, 0.1875, 0.5, 1.0) if a < 1 else 0.0,
        "old": max(0.0, (a - 0.5) / 0.5),
    }


def three(v, lo, mid, hi):
    return {lo: max(0.0, 1 - 2 * v), mid: 1 - abs(2 * v - 1), hi: max(0.0, 2 * v - 1)}


def blend_targets(gender=1.0, age=0.5, muscle=0.5, weight=0.5, height=0.5, proportions=0.5, race=(1 / 3, 1 / 3, 1 / 3)):
    """-> list of (relative target path, weight). gender 1 = male, 0 = female; age 0..1 = baby .. old (0.5 = young adult)."""
    G = {"female": 1 - gender, "male": gender}
    A = age_weights(age)
    M = three(muscle, "minmuscle", "averagemuscle", "maxmuscle")
    W = three(weight, "minweight", "averageweight", "maxweight")
    H = {"minheight": max(0.0, 1 - 2 * height), "maxheight": max(0.0, 2 * height - 1)}
    P = {"uncommonproportions": max(0.0, 1 - 2 * proportions), "idealproportions": max(0.0, 2 * proportions - 1)}
    R = dict(zip(("african", "asian", "caucasian"), race))
    out = []
    for g, wg in G.items():
        for a, wa in A.items():
            if wg * wa <= 0:
                continue
            for r, wr in R.items():
                if wr > 0:
                    out.append((f"macrodetails/{r}-{g}-{a}.target.gz", wr * wg * wa))
            for m, wm in M.items():
                for w, ww in W.items():
                    base = wg * wa * wm * ww
                    if base <= 0:
                        continue
                    out.append((f"macrodetails/universal-{g}-{a}-{m}-{w}.target.gz", base))
                    for h, wh in H.items():
                        if wh > 0:
                            out.append((f"macrodetails/height/{g}-{a}-{m}-{w}-{h}.target.gz", base * wh))
                    for p, wp in P.items():
                        if wp > 0:
                            out.append((f"macrodetails/proportions/{g}-{a}-{m}-{w}-{p}.target.gz", base * wp))
    return [(p, w) for p, w in out if w > 1e-6]


def deformed_vertices(V, blends, extra=()):
    """Base + weighted target offsets (dm). `extra` = more (relative path, weight) pairs, e.g. detail targets for the face."""
    roots = [data_dir() / "targets"]
    full = os.environ.get("HERO_MH_DATA_FULL")  # optional full checkout of mpfb2/src/mpfb/data for targets outside the vendored subset
    if full:
        roots.append(Path(full) / "targets")
    out = [list(v) for v in V]
    used = []
    for rel, w in list(blends) + list(extra):
        rel = rel if rel.endswith(".target.gz") else rel + ".target.gz"
        p = next((r / rel for r in roots if (r / rel).is_file()), None)
        if p is None:
            used.append((rel, w, "MISSING"))
            continue
        t = load_target(p)
        for i, d in t.items():
            o = out[i]
            o[0] += d[0] * w
            o[1] += d[1] * w
            o[2] += d[2] * w
        used.append((rel, round(w, 4), len(t)))
    return out, used


def cube_center(V, groups, name):
    idx = sorted({i for f in groups[name] for i, _ in f})
    n = len(idx)
    return tuple(sum(V[i][k] for i in idx) / n for k in range(3))


def rig_json(name="game_engine"):
    return json.loads((data_dir() / "rigs" / "standard" / f"rig.{name}.json").read_text(encoding="utf-8"))


def weights_json(name="game_engine"):
    return json.loads((data_dir() / "rigs" / "standard" / f"weights.{name}.json").read_text(encoding="utf-8"))["weights"]


def target_magnitudes(rel):
    """{vertex index: |offset| in dm} of one target, e.g. 'mouth/mouth-lowerlip-volume-incr': a data-driven mask of the region it moves (lips, brows, cheeks)."""
    roots = [data_dir() / "targets"] + ([Path(os.environ["HERO_MH_DATA_FULL"]) / "targets"] if os.environ.get("HERO_MH_DATA_FULL") else [])
    p = next(r / f"{rel}.target.gz" for r in roots if (r / f"{rel}.target.gz").is_file())
    t = load_target(p)
    return {i: (d[0] ** 2 + d[1] ** 2 + d[2] ** 2) ** 0.5 for i, d in t.items()}

"""H14: pinned CC0 macro-only age source. Internal authoring coordinates, not render art.
Run from checkout: python art-src/hero-v2/variants/age-source/stage_age.py --gender male --age 42 --mature-macro 0.65 --out /tmp/new-age.json
0.65 is illustrative only; choose a reviewed coefficient. Never apply to an already merged or posed mesh.
"""
import argparse
import gzip
import hashlib
import json
import math
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
PINS = json.loads((HERE / "PINS.json").read_text())
N = PINS["vertexCount"]
BODY = PINS["bodyCount"]

def checked(path, sha, size=None):
    data = path.read_bytes()
    if size is not None and len(data) != size:
        raise ValueError(f"size mismatch {path}")
    if hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest() != sha:
        raise ValueError(f"blob mismatch {path}")
    return data

def smooth(t):
    return t*t*(3-2*t)

def macro_age(age, mature):
    if not math.isfinite(age) or not 14 <= age <= 42 or not math.isfinite(mature) or not .5 < mature < 1:
        raise ValueError("explicit visual age 14..42 and reviewed mature coefficient .5..1 required")
    starter = .2708333333333333  # H01 review macro, not validated biological age
    if age <= 25:
        return starter + (.5-starter)*smooth((age-14)/11)
    return .5 + (mature-.5)*smooth((age-25)/17)

def weights(a):
    if not .1875 <= a <= 1:
        raise ValueError("age outside child-to-old source domain")
    if a <= .5:
        young = (a-.1875)/(.5-.1875)
        return {"child": 1-young, "young": young, "old": 0.0}
    old = (a-.5)/.5
    return {"child": 0.0, "young": 1-old, "old": old}

def parse_target(data):
    rows = {}
    for line in gzip.decompress(data).decode("utf-8").splitlines():
        s = line.strip()
        if not s or s.startswith("#"):
            continue
        i, *xyz = s.split()
        i = int(i); xyz = tuple(map(float, xyz))
        if not 0 <= i < N or i in rows or len(xyz) != 3 or not all(map(math.isfinite, xyz)):
            raise ValueError("invalid sparse target row")
        rows[i] = xyz
    return rows

def stage(gender, age, mature):
    if gender not in ("male", "female"):
        raise ValueError("gender must be explicit")
    a = macro_age(age, mature)
    coords = [list(map(float, x.split()[1:4])) for x in checked(ROOT / PINS["basePath"], PINS["baseBlob"]).decode("utf-8").splitlines() if x.startswith("v ")]
    if len(coords) != N or not all(len(v)==3 and all(map(math.isfinite,v)) for v in coords):
        raise ValueError("base source correspondence mismatch")
    applied = []
    for phase, w in weights(a).items():
        if w <= 0:
            continue
        for name, factor in [(f"{r}-{gender}-{phase}.target.gz", w/3) for r in ("african","asian","caucasian")] + [(f"universal-{gender}-{phase}-averagemuscle-averageweight.target.gz",w)]:
            p = next(x for x in PINS["inputs"] if x["name"] == name)
            rows = parse_target(checked(ROOT / p["path"], p["sha"], p["bytes"]))
            for i, xyz in rows.items():
                for k in range(3):
                    coords[i][k] += xyz[k]*factor
            applied.append({"name":name,"sha":p["sha"],"weight":factor,"rows":len(rows)})
    foot = min(v[1] for v in coords[:BODY])
    height = (max(v[1] for v in coords[:BODY])-foot)*.1
    return {"schema":1,"baseBlob":PINS["baseBlob"],"visualAge":age,"macroAge":a,"matureMacro":mature,"gender":gender,
            "sourceUnits":"decimetres Y-up +Z forward; no rest bake or floor transform",
            "status":"MACRO_ONLY_UNAPPROVED_AGE_CALIBRATION","applied":applied,"bodyHeightM":height,"sourceOrderPositions":coords}

if __name__ == "__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--gender", choices=["male","female"],required=True)
    p.add_argument("--age",type=float,required=True)
    p.add_argument("--mature-macro",type=float,required=True)
    p.add_argument("--out",type=Path,required=True)
    a=p.parse_args()
    result=stage(a.gender,a.age,a.mature_macro)
    with a.out.open("x",encoding="utf-8") as f:
        json.dump(result,f,allow_nan=False,separators=(",",":"))
    print("H14 source stage",len(result["sourceOrderPositions"]),result["bodyHeightM"],"m; not a render or approved age")

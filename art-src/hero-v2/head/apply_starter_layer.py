"""Explicit H03 authoring input; never load automatically or on the exported GLB."""
import hashlib
import json
import math
from pathlib import Path

BASE = "d26635e9326e3cca30778fd7b9c00062b03cce09"
LAYER = "16e135352df304bd4bc40f48f583f5e8a82a5ac8"
PRESET = dict(gender=1.0, age=13/48, muscle=.5, weight=.5, height=.5, proportions=.5)
MACRO = {
    "macrodetails/african-male-child.target.gz": "99c27a03254f5ff2b24e5dde039f07506ffa0477",
    "macrodetails/asian-male-child.target.gz": "c60c929032298fb12e3254b0bf14cd32aee03d3c",
    "macrodetails/caucasian-male-child.target.gz": "2e2d044806fe6200cd94995a58ae559b1cf68250",
    "macrodetails/universal-male-child-averagemuscle-averageweight.target.gz": "5dc1292e32c74fc5ca4817eb0c88bb87ea3e3a0f",
    "macrodetails/african-male-young.target.gz": "9766ea5744d25cbe5fac564ec5c2a67c2020d78e",
    "macrodetails/asian-male-young.target.gz": "bdf5b7e7c91df84ef277e312d9809ee62475f2c4",
    "macrodetails/caucasian-male-young.target.gz": "a422546d7026c93e17f04679249f5c7e2d3b7800",
    "macrodetails/universal-male-young-averagemuscle-averageweight.target.gz": "4cc4b83c564a121719ce45f0389e50b01932f358"
}

def git_blob(data):
    return hashlib.sha1(("blob %d\0" % len(data)).encode() + data).hexdigest()

def require(ok, msg):
    if not ok:
        raise ValueError(msg)

def build_review_source(mh, preset, layer_path):
    """Return fresh full source, never mutate or reapply to an existing Vd."""
    require(preset == PRESET, "H03 layer requires exact starter-review macro preset")
    base = mh.data_dir() / "3dobjs" / "base.obj"
    require(git_blob(base.read_bytes()) == BASE, "wrong source base")
    raw = Path(layer_path).read_bytes()
    require(git_blob(raw) == LAYER, "wrong H03 layer bytes")
    layer = json.loads(raw)
    blends = mh.blend_targets(**preset)
    expected = {p: ((11/15 if "-child" in p else 4/15) /
                     (1 if p.startswith("macrodetails/universal-") else 3))
                for p in MACRO}
    require(len(blends) == len(MACRO) and {p for p, _ in blends} == set(MACRO),
            "unexpected macro target set")
    require(all(abs(w - expected[p]) < 1e-12 for p, w in blends),
            "unexpected macro weights")
    for path, pin in MACRO.items():
        require(git_blob((mh.data_dir() / "targets" / path).read_bytes()) == pin,
                "macro pin mismatch: " + path)
    V, VT, groups = mh.load_obj(base)
    require(len(V) == 19158 and {i for f in groups["body"] for i, _ in f} == set(range(13380)),
            "source ID layout mismatch")
    Vd, used = mh.deformed_vertices(V, blends)
    require(len(Vd) == 19158 and len(used) == len(MACRO)
            and all(u[2] != "MISSING" for u in used), "incomplete macro source")
    require(all(len(v) == 3 and all(math.isfinite(x) for x in v) for v in Vd),
            "invalid macro coordinates")
    rows = layer["rows"]
    require(len(rows) == 3018 and sum(row[0] < 13380 for row in rows) == 2752,
            "unexpected layer support")
    last = -1
    result = [list(v) for v in Vd]
    for row in rows:
        require(len(row) == 4, "invalid layer row")
        i, *d = row
        require(type(i) is int and last < i < len(result), "bad/duplicate source ID")
        require(all(type(v) in (float, int) and math.isfinite(v) for v in d),
                "invalid delta")
        require(math.hypot(*d) <= .045, "delta outside reviewed bound")
        result[i] = [x + dx for x, dx in zip(result[i], d)]
        last = i
    require(all(math.isfinite(x) for p in result for x in p), "nonfinite candidate")
    info = {"name": layer["name"], "layerGitBlob": LAYER, "baseGitBlob": BASE,
            "macroGitBlobs": MACRO, "bodyRows": 2752, "helperRows": 266,
            "unit": "decimetres", "status": "PROVISIONAL_ART_REVIEW_ONLY"}
    return V, VT, groups, result, used, info

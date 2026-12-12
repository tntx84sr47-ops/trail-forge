"""Exact source-ID / UV guard for the first H01 locked starter material review."""
from collections import Counter
import hashlib
import math
import struct

RECIPE = "c627aa4e1985f0dc46a69ebfc733bb2e22e24491"
LOCK = "a914ff6b"
BASE = "d26635e9326e3cca30778fd7b9c00062b03cce09"
LOCKED_MAPS = {
    "baseColor": "41c3e4b96336b51d07f4cb971294f7ddd9f3713f",
    "orm": "379c5e60bbd469237e37f5e25a7a1f061eb690d6",
    "height": "6a489307565a8886d7569c34aeb640de93fcec64",
}


def git_blob(data):
    return hashlib.sha1(b"blob " + str(len(data)).encode("ascii") + b"\0" + data).hexdigest()


def corner(source_id, uv):
    x, y = uv
    if not (0 <= source_id < 13380 and math.isfinite(x) and math.isfinite(y)):
        raise ValueError("invalid source ID or UV")
    return struct.pack("<Iff", source_id, x, y)


def face_key(corners):
    if len(corners) != 4:
        raise ValueError("expected original source quad")
    c = tuple(corners)
    return min(c[i:] + c[:i] for i in range(4))


def source_faces(data):
    uv, faces, group = [], Counter(), None
    for line in data.decode("utf-8").splitlines():
        p = line.split()
        if not p:
            continue
        if p[0] == "vt":
            uv.append(tuple(map(float, p[1:3])))
        elif p[0] == "g":
            group = p[1]
        elif p[0] == "f" and group == "body":
            keys = []
            for t in p[1:]:
                v, u = (int(x) - 1 for x in t.split("/")[:2])
                if not 0 <= u < len(uv):
                    raise ValueError("invalid OBJ UV index")
                keys.append(corner(v, uv[u]))
            faces[face_key(keys)] += 1
    return faces


def mesh_faces(mesh, slot, uv):
    ids = mesh.attributes.get("source_id")
    if ids is None or ids.domain != "POINT" or ids.data_type != "INT":
        raise ValueError("missing POINT INT source_id; cannot infer original indices")
    faces = Counter()
    for p in mesh.polygons:
        if p.material_index == slot:
            faces[face_key([corner(ids.data[mesh.loops[i].vertex_index].value, uv.data[i].uv)
                            for i in p.loop_indices])] += 1
    return faces


def verify_source_uv(data, mesh, slot, uv):
    if git_blob(data) != BASE:
        raise ValueError("wrong CC0 base OBJ blob")
    expected = source_faces(data)
    actual = mesh_faces(mesh, slot, uv)
    if sum(expected.values()) != 13378 or expected != actual:
        raise ValueError(f"source-ID UV mismatch: missing={sum((expected-actual).values())}, extra={sum((actual-expected).values())}")
    return sum(actual.values())


def validate_height_review(manifest, map_bytes):
    if (manifest.get("status") != "LOCKED_STARTER_HEIGHT_REVIEW" or
            manifest.get("reviewKind") != "starter-review" or
            manifest.get("recipeCommit") != RECIPE or manifest.get("inputLock") != LOCK or
            manifest.get("tier") != "medium" or "normalConvention" in manifest or
            manifest.get("heightEncoding") != "linear:-0.08mm:+0.08mm" or
            set(manifest.get("maps", {})) != set(LOCKED_MAPS) or
            set(map_bytes) != set(LOCKED_MAPS)):
        raise ValueError("not the locked first starter height review")
    for role, pin in LOCKED_MAPS.items():
        if git_blob(map_bytes[role]) != pin:
            raise ValueError("locked map mismatch: " + role)

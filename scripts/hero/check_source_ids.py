"""I01: in-repo check of the H04 source-ID provenance contract on a built hero .blend (real Blender, no third-party code).
`python check_source_ids.py -- SOURCE.blend [base.obj]` prints one JSON line `SOURCE_IDS {...}`; exit 1 on FAIL.
Contract (same as H04 starter_uv.verify_source_uv, independent implementation): H_Body has a POINT INT attribute `source_id`; every H_Skin quad,
read as (source_id, UV) per corner, equals an original CC0 base.obj `body` quad (cyclic rotation allowed, no reversed winding, no triangles);
nothing but original vertices carries an id >= 0 (new geometry = -1). IDs are written by build_hero_g1.py at mesh creation, never after edits."""
import json
import struct
import sys
from collections import Counter
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mh_data as mh  # noqa: E402


def key(corners):
    return min(tuple(corners[i:]) + tuple(corners[:i]) for i in range(len(corners)))


def corner(i, uv):
    return struct.pack("<Iff", i, uv[0], uv[1])  # float32 like the H04 guard


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    source = Path(args[0]).resolve()
    base = Path(args[1]).resolve() if len(args) > 1 else mh.data_dir() / "3dobjs" / "base.obj"
    _V, VT, groups = mh.load_obj(base)
    expected = Counter(key([corner(v, VT[t]) for v, t in f]) for f in groups["body"])
    bpy.ops.wm.open_mainfile(filepath=str(source))
    me = bpy.data.objects["H_Body"].data
    out = {"source": source.name, "expected_faces": sum(expected.values())}
    ids = me.attributes.get("source_id")
    if ids is None or ids.domain != "POINT" or ids.data_type != "INT":
        out.update(verdict="FAIL", reason="missing POINT INT source_id")
    else:
        slot = [i for i, m in enumerate(me.materials) if m and m.name == "H_Skin"][0]
        uv = me.uv_layers["UVMap"]
        got = Counter()
        bad_tri = 0
        for p in me.polygons:
            if p.material_index == slot:
                if len(p.vertices) != 4:
                    bad_tri += 1
                got[key([corner(ids.data[me.loops[i].vertex_index].value, uv.data[i].uv) for i in p.loop_indices])] += 1
        orig = sum(1 for d in ids.data if d.value >= 0)
        dup = len([k for k, c in Counter(d.value for d in ids.data if d.value >= 0).items() if c > 1])
        ok = got == expected and not bad_tri and not dup
        out.update(verdict="PASS" if ok else "FAIL", skin_faces=sum(got.values()), non_quad_skin_faces=bad_tri, missing=sum((expected - got).values()),
                   extra=sum((got - expected).values()), original_vertices=orig, duplicated_ids=dup, new_geometry_vertices=sum(1 for d in ids.data if d.value < 0))
    print("SOURCE_IDS", json.dumps(out))
    sys.exit(0 if out["verdict"] == "PASS" else 1)


if __name__ == "__main__":
    main()

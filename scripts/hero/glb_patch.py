"""Tiny GLB JSON patcher (stdlib only): the Blender exporter writes alpha-cut cards as alphaMode BLEND (order-dependent in a real-time renderer); hair cards
and brows must be alphaMode MASK (alpha test, writes depth). `python glb_patch.py FILE.glb H_HairCards,H_Brows 0.4` or import `set_alpha_mask`."""
import json
import struct
import sys


def set_alpha_mask(path, names, cutoff=0.4):
    data = open(path, "rb").read()
    magic, version, _length = struct.unpack("<4sII", data[:12])
    if magic != b"glTF" or version != 2:
        raise ValueError("not a GLB 2.0")
    jlen, jtype = struct.unpack("<II", data[12:20])
    if jtype != 0x4E4F534A:
        raise ValueError("first chunk is not JSON")
    doc = json.loads(data[20:20 + jlen])
    rest = data[20 + jlen:]
    n = 0
    for m in doc.get("materials", []):
        if m.get("name") in names:
            m["alphaMode"] = "MASK"
            m["alphaCutoff"] = cutoff
            n += 1
    body = json.dumps(doc, separators=(",", ":")).encode("utf-8")
    body += b" " * (-len(body) % 4)
    out = struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(body) + len(rest)) + struct.pack("<II", len(body), 0x4E4F534A) + body + rest
    open(path, "wb").write(out)
    return n


if __name__ == "__main__":
    print("patched", set_alpha_mask(sys.argv[1], set(sys.argv[2].split(",")), float(sys.argv[3]) if len(sys.argv) > 3 else 0.4))

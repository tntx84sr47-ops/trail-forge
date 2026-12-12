#!/usr/bin/env python3
"""Reconstruct exact reference PNG outside repository; no production art."""
import base64, hashlib, json, pathlib, struct, sys
root = pathlib.Path(__file__).resolve().parent
m = json.loads((root / "SOURCE-PINS.json").read_text())
def git_blob(b):
    return hashlib.sha1(b"blob " + str(len(b)).encode() + b"\0" + b).hexdigest()
def require(ok, message):
    if not ok:
        raise ValueError(message)
if len(sys.argv) != 2:
    raise SystemExit("usage: python reconstruct.py /absolute/new/output.png")
out = pathlib.Path(sys.argv[1]).resolve()
require(not out.is_relative_to(root), "output must be outside source intake")
require(not out.exists(), "refusing overwrite")
parts = []
for p in m["parts"]:
    raw = (root / p["file"]).read_bytes()
    require(git_blob(raw) == p["git_blob"], "part hash mismatch: " + p["file"])
    parts.append(raw.strip())
data = base64.b64decode(b"".join(parts), validate=True)
require(len(data) == m["bytes"], "length mismatch")
require(git_blob(data) == m["git_blob"], "PNG blob mismatch")
require(data[:8] == b"\x89PNG\r\n\x1a\n" and data[12:16] == b"IHDR", "invalid PNG header")
require(list(struct.unpack(">II", data[16:24])) == m["dimensions"], "dimension mismatch")
with out.open("xb") as f:
    f.write(data)
print("PASS", len(data), git_blob(data), hashlib.sha256(data).hexdigest())

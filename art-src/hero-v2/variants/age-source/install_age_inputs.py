"""Stage H14's eight pinned MPFB2 inputs for the existing LEAD reader.
No Blender invocation, preset changes, or writes to the vendored source.
"""
import argparse
import hashlib
import json
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]


def verify(path, blob, size=None):
    raw = path.read_bytes()
    if size is not None and len(raw) != size:
        raise ValueError(f"size mismatch: {path}")
    digest = hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()
    if digest != blob:
        raise ValueError(f"blob mismatch: {path}")


def install(root, dest, pins):
    root, dest = Path(root).resolve(), Path(dest).resolve()
    vendor = root / "art-src/hero-v2/mh-cc0/data"
    if dest.exists() or dest.is_relative_to(root) or root.is_relative_to(dest):
        raise ValueError("fresh output outside checkout required")
    verify(root / pins["basePath"], pins["baseBlob"])
    names = set()
    old = []
    for item in pins["inputs"]:
        name = item["name"]
        if Path(name).name != name or name in names:
            raise ValueError("invalid or duplicate target name")
        names.add(name)
        verify(root / item["path"], item["sha"], item["bytes"])
        if item["source"] == "mpfb2":
            if (vendor / "targets/macrodetails" / name).exists():
                raise ValueError(f"unexpected existing mature target: {name}")
            old.append(item)
    if len(names) != 24 or len(old) != 8:
        raise ValueError("expected 24 pinned inputs including eight mature files")
    # Copy rather than symlink so an executor cannot accidentally edit main's data.
    shutil.copytree(vendor, dest, symlinks=False)
    for item in old:
        target = dest / "targets/macrodetails" / item["name"]
        with target.open("xb") as out:
            out.write((root / item["path"]).read_bytes())
        verify(target, item["sha"], item["bytes"])
    return dest


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--out", type=Path, required=True)
    args = p.parse_args()
    print(install(ROOT, args.out, json.loads((HERE / "PINS.json").read_text())))

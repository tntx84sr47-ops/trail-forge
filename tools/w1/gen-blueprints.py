#!/usr/bin/env python3
"""Generates data/blueprints/blueprints.json — every village building as a footprint of PLAYER blocks (W1).
Grid: 2 m; a piece never shares a grid point with another (the placement overlap rule is 1.2 m). Run from the repo root."""
import json

def tiles(w, d, x0=0, z0=0):
    return [("foundation", x0 + 2*i, z0 + 2*j, 0) for i in range(w) for j in range(d)]

def ring(w, d, x0=0, z0=0, door=None, windows=(), skip=()):
    """Walls on the grid points around a w×d block of foundation tiles."""
    pts = []
    for i in range(-1, w + 1):
        for j in range(-1, d + 1):
            if 0 <= i < w and 0 <= j < d: continue
            if (i in (-1, w) and j in (-1, d)): continue  # corners are not needed, support reaches 2.3 m
            pts.append((i, j))
    out = []
    for (i, j) in pts:
        if (i, j) in skip: continue
        kind = "wall"
        if door == (i, j): kind = "door"
        elif (i, j) in windows: kind = "window"
        out.append((kind, x0 + 2*i, z0 + 2*j, 1 if i in (-1, w) else 0))
    return out

B = {}
B["house"] = tiles(2, 2) + ring(2, 2, door=(0, -1), windows={(2, 0), (0, 2)})
B["warehouse"] = tiles(3, 2) + ring(3, 2, door=(1, -1)) + [("crate", 1, 1, 0), ("crate", 3, 1, 0)]
B["field"] = [("farm_plot", 2*i, 2*j, 0) for i in range(2) for j in range(2)]
B["well"] = tiles(1, 1) + [("wall", -2, 0, 1), ("wall", 2, 0, 1), ("wall", 0, -2, 0), ("wall", 0, 2, 0)]
B["workshop"] = tiles(2, 2) + ring(2, 2, door=(1, -1), windows={(-1, 0)}) + [("workbench", 1, 1, 0), ("workbench", 3, 3, 0)]
B["forge"] = tiles(2, 2) + ring(2, 2, door=(1, -1)) + [("furnace", 1, 1, 0), ("workbench_2", 3, 1, 0)]
B["palisade"] = [("foundation", 0, 2, 0)] + [("wall", 2*i, 0, 0) for i in range(6)]
B["gate"] = [("foundation", 2, 2, 0), ("foundation", -2, 2, 0), ("gate", 0, 0, 0), ("wall", -2, 0, 0), ("wall", 2, 0, 0)]
B["tower"] = tiles(2, 2) + ring(2, 2, skip={(-1, 0), (2, 1), (0, 2), (1, -1)}) + [("stairs", 1, -3, 0)]
B["market"] = tiles(3, 3) + [("crate", 1, 1, 0), ("crate", 5, 1, 0), ("crate", 1, 5, 0)] + ring(3, 3, door=(1, -1))
B["hall"] = tiles(3, 3) + ring(3, 3, door=(1, -1), windows={(-1, 1), (3, 1), (1, 3)}) + [("bed", 1, 1, 0)]
B["hearth"] = [("campfire", 0, 0, 0), ("foundation", 2, 0, 0), ("foundation", -2, 0, 0), ("foundation", 0, 2, 0), ("foundation", 0, -2, 0)]
B["shrine"] = tiles(1, 1) + [("wall", -2, 0, 1), ("wall", 2, 0, 1), ("wall", 0, 2, 0), ("door", 0, -2, 0)]
B["pier"] = [("foundation", 2*i, 0, 0) for i in range(5)]
out = {"version": 1, "grid": 2,
       "note": "x, z in metres in the building's local frame (+x right, +z forward); rotated by `rot` in 90° steps. Footprint only: roofs need a stacking level (future).",
       "blueprints": {k: [{"id": a, "x": x, "z": z, **({"r": 1} if r else {})} for (a, x, z, r) in v] for k, v in B.items()}}
json.dump(out, open("data/blueprints/blueprints.json", "w"), indent=1)
print({k: len(v) for k, v in B.items()})

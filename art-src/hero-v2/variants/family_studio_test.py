"""Run with python family_studio_test.py; actual projected GLB bounds from receipt."""
import json
import math
from pathlib import Path
from family_studio import VIEWS, plan, project_bounds
r=json.loads(Path(__file__).with_name("family-framing-receipt.json").read_text())
checks=0
for record in r["records"]:
    for view,p in record["plans"].items():
        for scale in (None,r["commonHorizontalOrthoScaleM"]):
            f=plan(p["boundsProjectedM"],VIEWS[view],r["aspect"],r["margin"],scale)
            assert f["margin_x"] >= r["margin"]-1e-10
            assert f["margin_y"] >= r["margin"]-1e-10
            assert math.isclose(f["ortho_scale"],scale if scale is not None else p["horizontalOrthoScaleM"],abs_tol=1e-10)
            checks+=3
assert project_bounds([(1.,2.,3.),(-1.,-2.,0.)],(0.,-1.))==(-1.,1.,0.,3.,-2.,2.)
checks+=1
for fn in (lambda: project_bounds([], (0.,-1.)),
           lambda: plan((0,1,0,1,0,1),(0,-1),2/3,common_scale=.1),
           lambda: project_bounds([(math.nan,0,0)],(0,-1))):
    try:
        fn()
    except ValueError:
        checks+=1
    else:
        raise AssertionError("invalid frame accepted")
print("H14 family studio:",checks,"assertions passed (pure math, not Blender)")

"""H08 STARTER OUTFIT for the realistic family body (LEAD executor, 2026-12-12; G1 prototype, not final art).

Historic-frontier starter clothes, all made from the body's own faces so they follow every bone and never leave holes:
  shirt   — linen, long sleeves to the wrist, hip length, loose (flare below the belt);
            open neckline + thin standing collar band; cuff thickening at the wrist
  trousers — wool, waist to ankle
  sash    — dark wool wrap band just above the belt (layered cloth over the shirt)
  belt    — leather band at the waist + a small metal buckle
  boots   — leather, sole to mid-calf (trousers tucked in); top cuff strap + front lace strip
Method (same as the underlayer in build_hero_g1.py): duplicate the nude faces of a region, cut the hems with EXACT planes (clean edges), push the shell
out along its normals (loose fit), relax the interior, keep every vertex >= 5 mm clear of the skin (BVH), straighten the hems. Weights, UV and
the skin's vertex data are copied with the faces. Materials are greyscale detail textures x a colour factor (glTF baseColorFactor), so one 1k weave
serves the shirt and the trousers and one 512 grain serves belt and boots.
Everything here is plain bmesh / numpy; no third-party code.
"""
import math

import bmesh
import numpy as np
from mathutils import Vector

ARM_PREFIXES = ("upperarm_", "lowerarm_", "hand_", "thumb_", "index_", "middle_", "ring_", "pinky_")
HAND_PREFIXES = ("hand_", "thumb_", "index_", "middle_", "ring_", "pinky_")


def smooth_boundary(verts, passes=6, factor=0.6):
    bverts = [v for v in verts if v.is_boundary]
    for _ in range(passes):
        moved = {}
        for v in bverts:
            nb = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
            if len(nb) == 2:
                moved[v] = (nb[0].co + nb[1].co) / 2
        for v, c in moved.items():
            v.co = v.co.lerp(c, factor)


def smoothstep(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


# ---------------------------------------------------------------- textures (greyscale detail, mean ~0.86)
def weave_texture(size=1024, pitch=16, seed=11):
    """Plain weave, tileable: warp and weft threads with their own brightness, round thread cross-section, a few slubs, soft mottling.
    One tile is meant to cover ~10 cm of cloth (see TILE), so a thread is ~1.5 mm."""
    rng = np.random.default_rng(seed)
    n = size // pitch
    warp = 0.84 + 0.16 * rng.random(n)
    weft = 0.84 + 0.16 * rng.random(n)
    y, x = np.mgrid[0:size, 0:size]
    cx, cy = (x // pitch) % n, (y // pitch) % n
    over = (cx + cy) % 2 == 0
    fx, fy = (x % pitch + 0.5) / pitch, (y % pitch + 0.5) / pitch
    ridge_w = 0.78 + 0.22 * np.sin(fx * math.pi)
    ridge_f = 0.78 + 0.22 * np.sin(fy * math.pi)
    base = np.where(over, warp[cx] * ridge_w, weft[cy] * ridge_f)
    slub = np.ones((size, size))
    for _ in range(90):  # slubs: a thread is a little thicker / lighter over a short stretch
        t, a0, ln = rng.integers(0, n), rng.integers(0, size), rng.integers(20, 120)
        gain = 0.88 + 0.22 * rng.random()
        if rng.random() < 0.5:
            slub[(np.arange(a0, a0 + ln) % size)[:, None], np.arange(t * pitch, t * pitch + pitch)[None, :]] *= gain
        else:
            slub[np.arange(t * pitch, t * pitch + pitch)[:, None], (np.arange(a0, a0 + ln) % size)[None, :]] *= gain
    low = rng.random((size // 128, size // 128))
    low = np.kron(low, np.ones((128, 128)))
    low = (low + np.roll(low, 64, 0) + np.roll(low, 64, 1)) / 3
    g = base * slub * (0.94 + 0.06 * low)
    g = np.clip(g / g.mean() * 0.86, 0, 1)
    return np.repeat(g[:, :, None], 3, axis=2)


def grain_texture(size=512, grid=44, seed=5):
    """Leather grain: Worley (cellular) crackle on a jittered grid + fine noise, tileable. One tile ~ 8 cm -> cells ~ 2 mm."""
    rng = np.random.default_rng(seed)
    jit = rng.random((grid, grid, 2))
    y, x = np.mgrid[0:size, 0:size] / size * grid
    gx, gy = np.floor(x).astype(int), np.floor(y).astype(int)
    d1 = np.full((size, size), 9.0)
    d2 = np.full((size, size), 9.0)
    for ox in (-1, 0, 1):
        for oy in (-1, 0, 1):
            cx, cy = (gx + ox) % grid, (gy + oy) % grid
            px, py = gx + ox + jit[cy, cx, 0], gy + oy + jit[cy, cx, 1]
            dd = np.hypot(x - px, y - py)
            closer = dd < d1
            d2 = np.where(closer, d1, np.minimum(d2, dd))
            d1 = np.where(closer, dd, d1)
    edge = np.clip((d2 - d1) / 0.18, 0, 1)  # 0 on the crack lines, 1 inside the cells
    g = 0.70 + 0.30 * edge * (0.85 + 0.15 * (1 - d1)) + 0.04 * rng.standard_normal((size, size))
    g = np.clip(g / g.mean() * 0.86, 0, 1)
    return np.repeat(g[:, :, None], 3, axis=2)


TILE = {"weave": 0.10, "grain": 0.08}  # metres of cloth / leather covered by one texture tile


def project_uv(bm, faces, tile):
    """Triplanar-by-face UV in metres / tile (UV > 1 repeats: the glTF sampler wraps), so the detail has real-world size on every garment."""
    uvl = bm.loops.layers.uv.active
    for f in faces:
        if not f.is_valid:
            continue
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for lp in f.loops:
            c = lp.vert.co
            u, v = ((c.y, c.z), (c.x, c.z), (c.x, c.y))[ax]
            lp[uvl].uv = (u / tile, v / tile)


# ---------------------------------------------------------------- shells
def shell(bm, bvh, faces, *, thick, mat_index, cuts=(), flare=None, relax=8, clearance=0.006, clear_dist=0.005, tile=None, post=None, pre=None, clear_rule=None):
    """Duplicate `faces`, cut, offset (thick: float or f(vertex)->float), relax, clear of the skin. Returns the new faces."""
    before = set(bm.faces)
    res = bmesh.ops.duplicate(bm, geom=list(faces))
    geom = list(res["geom"])
    for cut in cuts:
        if cut[0] == "z":
            _, z, keep_below = cut
            geom = [g for g in geom if g.is_valid]
            r = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, z), plane_no=(0, 0, 1), clear_outer=keep_below, clear_inner=not keep_below)
            geom = [g for g in r["geom"] if g.is_valid]
        elif cut[0] == "plane":  # exact plane cut, then delete the far side of the faces the predicate selects (one sleeve, not the whole shell)
            _, co, no, doomed = cut
            geom = [g for g in geom if g.is_valid]
            r = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no)
            geom = [g for g in r["geom"] if g.is_valid]
            far = [f for f in bm.faces if f not in before and f.is_valid and (f.calc_center_median() - Vector(co)).dot(Vector(no)) > 0 and doomed(f)]
            if far:
                bmesh.ops.delete(bm, geom=far, context="FACES")
            geom = [g for g in geom if g.is_valid]
    bm.normal_update()
    newf = [f for f in bm.faces if f not in before and f.is_valid]
    if len(newf) < 30:
        raise RuntimeError(f"shell {mat_index}: only {len(newf)} faces left after the cuts")
    newv = {v for f in newf for v in f.verts}
    if pre:  # smooth the BASE surface before it is offset (an offset of toes / grooves self-intersects)
        pre(newv)
    for v in newv:
        t = thick(v) if callable(thick) else thick
        v.co += v.normal * t
        if flare:  # horizontal push (along the normal it would also drop the hem at the groin)
            hn = Vector((v.normal.x, v.normal.y, 0.0))
            if hn.length > 1e-6:
                v.co += hn.normalized() * flare(v) * abs(hn.normalized().y)  # front / back only: at the sides the sleeves hang there
    interior = [v for v in newv if not v.is_boundary]
    for _ in range(relax):
        moved = {}
        for v in interior:
            nb = [e.other_vert(v) for e in v.link_edges]
            if nb:
                moved[v] = sum((n.co for n in nb), Vector()) / len(nb)
        for v, c in moved.items():
            v.co = v.co.lerp(c, 0.5)
    smooth_boundary(newv)
    if post:
        post(newv)
    for v in newv:
        dist, clr = clear_rule(v) if clear_rule else (clear_dist, clearance)
        loc, nrm, _i, _d = bvh.find_nearest(v.co)
        if loc is not None and (v.co - loc).dot(nrm) < dist:
            v.co = loc + nrm * clr
    bm.normal_update()
    for f in newf:
        f.material_index = mat_index
    if tile:
        project_uv(bm, newf, tile)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    return newf


def starter_outfit(bm, nude, bvh, deform, arm, names, mats):
    """mats: dict name -> material index {shirt, trousers, belt, boots, metal}. `nude` = set of the nude body faces, `names` = {vertex group index: name}.
    Returns a dict of shell names -> face counts."""
    group_idx = {n: i for i, n in names.items()}
    arm_g = {i for i, n in names.items() if n.startswith(ARM_PREFIXES)}
    hand_g = {i for i, n in names.items() if n.startswith(HAND_PREFIXES)}

    def wavg(f, gset):
        return sum(w for v in f.verts for gi, w in v[deform].items() if gi in gset) / len(f.verts)

    def is_hand(f):
        return wavg(f, hand_g) > 0.5

    def is_arm(f):
        return wavg(f, arm_g) > 0.5

    bz = lambda n: arm.data.bones[n].head_local.z  # noqa: E731
    z_hip, z_knee, z_ankle, z_neck = bz("thigh_l"), bz("calf_l"), bz("foot_l"), bz("neck_01")
    Lt = z_neck - z_hip
    z_waist = z_hip + 0.17 * Lt                      # trouser top
    z_belt = z_hip + 0.13 * Lt                       # belt centre
    z_hem = z_hip - 0.095                            # shirt hem: a touch longer (historic tunic cue)
    z_collar = z_neck - 0.055 * Lt                   # deeper open neckline (was nearly choked at neck)
    z_collar_band = z_collar + 0.028                 # thin standing collar above the open neckline
    z_boot = z_ankle + 0.55 * (z_knee - z_ankle)     # boot top: mid-calf
    out = {}

    # ---- trousers (under everything): wool, waist to just inside the boots
    tr = [f for f in nude if z_ankle - 0.05 < f.calc_center_median().z < z_waist + 0.03 and not is_arm(f)]
    def thick_trousers(v):  # fitted at the hip and the calf, roomy on the thigh
        z = v.co.z
        return 0.011 + 0.013 * smoothstep((z - z_knee) / 0.26) * (1 - smoothstep((z - (z_hem - 0.10)) / 0.10))
    shell(bm, bvh, tr, thick=thick_trousers, mat_index=mats["trousers"], cuts=[("z", z_waist, True), ("z", z_ankle + 0.02, False)], tile=TILE["weave"])
    out["trousers"] = len(tr)

    # ---- boots: sole to mid-calf, outside the trousers (13 mm clear of the skin vs the trousers' 11 mm); the sole stays on the ground (z >= 0)
    bt = [f for f in nude if f.calc_center_median().z < z_boot + 0.03 and not is_arm(f)]
    ball_y = arm.data.bones["ball_l"].head_local.y

    def thick_boot(v):  # a toe cap: thicker toward the toes so the toes (and the grooves between them) vanish inside one smooth shape
        low = 1 - smoothstep((v.co.z - 0.09) / 0.05)
        return 0.0145 + low * (0.014 * smoothstep((ball_y + 0.06 - v.co.y) / 0.10) + 0.008 * smoothstep((v.co.y + 0.02) / 0.05))  # toe cap + heel cup

    def smooth_foot(newv):  # a boot is a smooth envelope. Fore-foot: plain Laplacian (toes and the grooves between them must vanish; the toe cap pays back the
        # shrink); heel and instep: Taubin (shrink / un-shrink keeps the volume). Below the ankle only, the shaft keeps its relax.
        foot = [v for v in newv if v.co.z < z_ankle + 0.05 and not v.is_boundary]
        fore = [v for v in foot if v.co.y < ball_y + 0.07]
        rest = [v for v in foot if v.co.y >= ball_y + 0.07]
        def lap(vs, lam):
            moved = {v: sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges) for v in vs if v.link_edges}
            for v, c in moved.items():
                v.co = v.co.lerp(c, lam)
        for _ in range(45):
            lap(fore, 0.5)
        for _ in range(25):
            lap(rest, 0.5)
            lap(rest, -0.53)

    boot_faces = shell(bm, bvh, bt, thick=thick_boot, mat_index=mats["boots"], cuts=[("z", z_boot, True)], clearance=0.013, clear_dist=0.012, tile=TILE["grain"],
                       pre=smooth_foot, clear_rule=lambda v: (0.004, 0.005) if v.co.z < z_ankle + 0.03 else (0.012, 0.013))  # the foot only has to stay outside the skin
    for f in boot_faces:
        for v in f.verts:
            v.co.z = max(v.co.z, 0.0)
    # a dark sole band, cut with an exact plane (a clean line, not a staircase of faces): the clearest cue that this is a boot and not a foot
    sole_z = 0.016
    geom = [g for f in boot_faces if f.is_valid for g in ([f] + list(f.edges) + list(f.verts))]
    bmesh.ops.bisect_plane(bm, geom=list(set(geom)), plane_co=(0, 0, sole_z), plane_no=(0, 0, 1))
    bm.faces.ensure_lookup_table()
    for f in bm.faces:
        if f.material_index == mats["boots"] and f.calc_center_median().z < sole_z:
            f.material_index = mats["sole"]
    out["boots"] = len(bt)

    # ---- boot top cuff + front lace strip (shoe closure cue without a second footwear system)
    cuff = [f for f in nude if z_boot - 0.045 < f.calc_center_median().z < z_boot + 0.01 and not is_arm(f)]
    shell(bm, bvh, cuff, thick=0.022, mat_index=mats["belt"], cuts=[("z", z_boot + 0.006, True), ("z", z_boot - 0.038, False)],
          clearance=0.018, clear_dist=0.016, tile=TILE["grain"])
    out["boot_cuff"] = len(cuff)
    lace = [f for f in nude if z_ankle - 0.01 < f.calc_center_median().z < z_boot - 0.02
            and abs(f.calc_center_median().x) > 0.02 and f.calc_center_median().y < 0.02 and not is_arm(f)]
    if lace:
        shell(bm, bvh, lace, thick=0.019, mat_index=mats["belt"],
              cuts=[("z", z_boot - 0.02, True), ("z", z_ankle + 0.01, False)],
              clearance=0.016, clear_dist=0.014, tile=TILE["grain"], relax=4)
        out["boot_lace"] = len(lace)

    # ---- shirt: torso + arms to the wrist, hip length, loose below the belt. Arms hang lower than the hem, so the hem is a plane cut that
    # deletes only the faces that are NOT arm faces; each sleeve has its own plane at the wrist (perpendicular to the forearm).
    sh = []
    for f in nude:
        if is_hand(f):
            continue
        z = f.calc_center_median().z
        if is_arm(f) or z_hem - 0.03 < z < z_collar + 0.03:
            sh.append(f)
    cuts = [("z", z_collar, True), ("plane", (0, 0, z_hem), (0, 0, -1), lambda f: not is_arm(f))]
    for side in ("l", "r"):
        a, b = arm.data.bones[f"lowerarm_{side}"].head_local, arm.data.bones[f"hand_{side}"].head_local
        axis = (b - a).normalized()
        gset = {group_idx[f"lowerarm_{side}"]} | {i for i, n in names.items() if n.endswith("_" + side) and n.startswith(HAND_PREFIXES)}
        cuts.append(("plane", tuple(b - axis * 0.012), tuple(axis), lambda f, gset=gset: wavg(f, gset) > 0.35))

    z_elbow, z_wrist = bz("lowerarm_l"), bz("hand_l")

    def thick_shirt(v):
        w_arm = min(1.0, sum(w for gi, w in v[deform].items() if gi in arm_g))
        # 12 mm at upper arm → ~9 mm mid → cuff thickens again near the wrist (rolled hem cue)
        along = smoothstep((z_elbow - v.co.z) / max(1e-4, z_elbow - z_wrist))
        sleeve = 0.012 - 0.004 * along + 0.005 * smoothstep((along - 0.72) / 0.28)
        body = 0.018 + 0.005 * smoothstep((z_belt - v.co.z) / 0.06)  # hip contact: trousers must never show through
        return sleeve * w_arm + body * (1 - w_arm)

    def flare_shirt(v):
        w_arm = min(1.0, sum(w for gi, w in v[deform].items() if gi in arm_g))
        return 0.048 * (1 - w_arm) * smoothstep((z_belt - v.co.z) / (z_belt - z_hem)) if v.co.z < z_belt else 0.0

    shell(bm, bvh, sh, thick=thick_shirt, mat_index=mats["shirt"], cuts=cuts, flare=flare_shirt, tile=TILE["weave"], relax=16)
    out["shirt"] = len(sh)

    # ---- standing collar band (linen rim above the open neckline; same shirt material)
    col = [f for f in nude if z_collar - 0.01 < f.calc_center_median().z < z_collar_band + 0.02
           and not is_arm(f) and abs(f.calc_center_median().x) < 0.12]
    if col:
        shell(bm, bvh, col, thick=0.014, mat_index=mats["shirt"],
              cuts=[("z", z_collar_band, True), ("z", z_collar - 0.004, False)],
              clearance=0.010, clear_dist=0.008, tile=TILE["weave"], relax=6)
        out["collar"] = len(col)
    out["_z"] = {"z_hip": z_hip, "z_belt": z_belt, "z_hem": z_hem, "z_waist": z_waist,
                 "z_boot": z_boot, "z_collar": z_collar, "z_collar_band": z_collar_band}

    # ---- sash: layered dark wool wrap just above the belt (over shirt, under belt); reuses trousers weave slot
    z_sash = z_belt + 0.055 * Lt
    sa = [f for f in nude if z_sash - 0.038 < f.calc_center_median().z < z_sash + 0.038
          and not is_arm(f) and abs(f.calc_center_median().x) < 0.22]
    if sa:
        shell(bm, bvh, sa, thick=0.026, mat_index=mats["trousers"],
              cuts=[("z", z_sash + 0.034, True), ("z", z_sash - 0.034, False)],
              clearance=0.022, clear_dist=0.020, tile=TILE["weave"], relax=8)
        out["sash"] = len(sa)
        out["_z"]["z_sash"] = z_sash

    # ---- belt: a band of torso faces around the waist, outside the shirt; buckle = a small metal frame in front
    bl = [f for f in nude if z_belt - 0.032 < f.calc_center_median().z < z_belt + 0.032 and not is_arm(f) and abs(f.calc_center_median().x) < 0.25]
    belt_faces = shell(bm, bvh, bl, thick=0.034, mat_index=mats["belt"], cuts=[("z", z_belt + 0.028, True), ("z", z_belt - 0.028, False)], clearance=0.030, clear_dist=0.028, tile=TILE["grain"])
    out["belt"] = len(bl)
    yb = min(v.co.y for f in belt_faces for v in f.verts if abs(v.co.x) < 0.02)
    spine = group_idx["spine_01"]
    W, H, T = 0.046, 0.036, 0.007  # frame outer width / height, bar width
    bars = [((0, 0, +(H - T) / 2), (W, 0.008, T)), ((0, 0, -(H - T) / 2), (W, 0.008, T)),
            ((+(W - T) / 2, 0, 0), (T, 0.008, H)), ((-(W - T) / 2, 0, 0), (T, 0.008, H)), ((0.004, 0, 0), (0.004, 0.006, H - 2 * T))]  # last = the prong
    for (cx, cy, cz), (sx, sy, sz) in bars:
        res = bmesh.ops.create_cube(bm, size=1.0, calc_uvs=True)
        for v in res["verts"]:
            v.co = Vector((v.co.x * sx + cx, v.co.y * sy + cy + yb - 0.002, v.co.z * sz + cz + z_belt))
            v[deform][spine] = 1.0
        for f in {f for v in res["verts"] for f in v.link_faces}:
            f.material_index = mats["metal"]
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    return out


# ---------------------------------------------------------------- materials (made by the builder; names / factors live here)
FACTORS = {  # name: (base colour factor, roughness, detail kind)
    "H_Shirt": ((0.80, 0.72, 0.56), 0.92, "weave"),
    "H_Trousers": ((0.27, 0.22, 0.16), 0.95, "weave"),
    "H_Belt": ((0.20, 0.12, 0.07), 0.55, "grain"),
    "H_Boots": ((0.27, 0.16, 0.09), 0.60, "grain"),
    "H_Sole": ((0.075, 0.055, 0.04), 0.85, "grain"),
    "H_Metal": ((0.55, 0.50, 0.40), 0.35, None),
}

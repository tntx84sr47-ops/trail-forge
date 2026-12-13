"""H06 HAIR CARDS + BROWS for the realistic family heads (LEAD executor, 2026-12-12; G1 prototype).

The game-industry way to get hair a phone can draw: a thin dark scalp shell (roots, density) + a few hundred alpha-cut "cards" (curved ribbons with a strand
texture) that follow the head, lie in the flow of the hair (radial from the crown with a side sweep, front lifted), and give the silhouette and the strand detail.
Brows are two short ribbons on the face with their own stroke texture. All made here with plain bmesh / numpy (no third-party code); the strand textures are
procedural. Direction, length and lift are functions of the position on the head, so the same code grows the cut of any head (a style = a few numbers).
"""
import math
import random

import bmesh
import numpy as np
from mathutils import Matrix, Vector


def smoothstep(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


# ---------------------------------------------------------------- textures
def strand_card(rgb, seed=21, w=256, h=512, strands=72):
    """RGBA float image (h, w, 4) for a hair card."""
    rng = np.random.default_rng(seed)
    base = np.array(rgb)
    y, x = np.mgrid[0:h, 0:w]
    v, u = (y + 0.5) / h, (x + 0.5) / w
    acc = np.zeros((h, w, 3))
    wsum = np.zeros((h, w))
    alpha = np.zeros((h, w))
    for _ in range(strands):
        u0 = 0.07 + 0.86 * rng.random()
        ve = 1.0 - 0.60 * abs(2 * u0 - 1) ** 1.5 * (0.7 + 0.3 * rng.random())
        ve = max(0.35, ve - 0.08 * rng.random())
        amp, fr, ph = 0.022 * rng.random(), 0.5 + 1.2 * rng.random(), rng.random() * 6.28
        uc = u0 + amp * np.sin(2 * math.pi * fr * v + ph)
        wpx = 3.4 - 2.4 * np.clip(v / ve, 0, 1) ** 1.3
        a = np.clip((wpx / 2 - np.abs(u - uc) * w) + 0.5, 0, 1) * (v < ve)
        tone = 0.78 + 0.45 * rng.random()
        shade = tone * (0.55 + 0.45 * np.clip(v / 0.35, 0, 1)) * (1 + 0.10 * np.clip((v - 0.7) / 0.3, 0, 1))
        acc += a[..., None] * (base[None, None, :] * shade[..., None])
        wsum += a
        alpha = np.maximum(alpha, a)
    col = acc / np.maximum(wsum, 1e-6)[..., None]
    col = np.where(alpha[..., None] > 0.001, col, base[None, None, :] * 0.5)
    return np.concatenate([np.clip(col, 0, 1), alpha[..., None]], axis=2)


def flat_strands(rgb, seed=9, w=256, h=512):
    """Opaque strand texture for the scalp shell (the roots under the cards): the card strands over a dark underlay."""
    a = strand_card(rgb, seed=seed, w=w, h=h, strands=90)
    base = np.array(rgb)
    under = base * 0.42
    return np.clip(a[..., :3] * a[..., 3:4] + under[None, None, :] * (1 - a[..., 3:4]), 0, 1)


def brow_card(rgb, seed=33, w=256, h=64, strokes=110):
    """Brow hairs: short strokes, rising at the inner end, flat in the middle, falling at the tail; denser along the centre line. Column 0 = inner end."""
    rng = np.random.default_rng(seed)
    base = np.array(rgb)
    y, x = np.mgrid[0:h, 0:w]
    v, u = (y + 0.5) / h, (x + 0.5) / w
    acc = np.zeros((h, w, 3))
    wsum = np.zeros((h, w))
    alpha = np.zeros((h, w))
    for _ in range(strokes):
        u0 = rng.random() ** 0.9 * 0.92
        v0 = min(0.95, max(0.05, rng.normal(0.5, 0.17)))
        slope = 0.55 * (1 - smoothstep(u0 / 0.45)) - 0.35 * smoothstep((u0 - 0.55) / 0.4)  # v change per u
        ln = 0.08 + 0.10 * rng.random()
        t = (u - u0) / ln
        vc = v0 + slope * (u - u0) * (w / h) * 0.25
        a = np.clip((1.5 - np.abs(v - vc) * h) + 0.5, 0, 1) * ((t >= 0) & (t <= 1)) * (1 - 0.8 * np.clip((t - 0.55) / 0.45, 0, 1))
        tone = 0.65 + 0.7 * rng.random()
        acc += a[..., None] * (base[None, None, :] * tone)
        wsum += a
        alpha = np.maximum(alpha, a)
    col = acc / np.maximum(wsum, 1e-6)[..., None]
    col = np.where(alpha[..., None] > 0.001, col, base[None, None, :] * 0.5)
    return np.concatenate([np.clip(col, 0, 1), alpha[..., None]], axis=2)


# ---------------------------------------------------------------- geometry
def _tris(faces):
    out = []
    for f in faces:
        vs = [v.co.copy() for v in f.verts]
        n = f.normal.copy()
        for i in range(1, len(vs) - 1):
            out.append((vs[0], vs[i], vs[i + 1], n))
    return out


def add_hair_cards(bm, bvh, shell_faces, deform, head_idx, mat_index, eye_center, seed=5, count=560, fringe=90, low=240, style=None):
    """Grow `count` cards from the hair shell. style: dict(top_len, side_len, front_len, sweep_deg, lift). Returns the number of cards made."""
    # H06 revision: less bowl-cap — more side sweep, shorter uneven fringe, lower front lift.
    st = dict(top_len=0.062, side_len=0.017, front_len=0.036, sweep_deg=44.0, lift=0.10)
    st.update(style or {})
    rng = random.Random(seed)
    tris = _tris(shell_faces)
    areas = [((b - a).cross(c - a)).length / 2 for a, b, c, _n in tris]
    tot = sum(areas)
    top = max((v.co for f in shell_faces for v in f.verts), key=lambda c: c.z)
    crown = Vector((0.0, top.y + 0.020, top.z))
    uvl = bm.loops.layers.uv.active
    z_ear = eye_center.z - 0.005
    made = 0
    # fringe: triangles of the shell that touch its FRONT boundary (the hairline over the forehead); those cards fall over the edge and hide it
    edge_v = {v for f in shell_faces for v in f.verts if v.is_boundary and v.co.y < crown.y - 0.03 and v.co.z > z_ear + 0.03}
    fr_tris = [(t_, ar) for t_, ar in zip(tris, areas) if any((t_[k] - ev.co).length < 0.012 for k in range(3) for ev in list(edge_v)[:400])] if fringe else []
    lo_tris = [(t_, ar) for t_, ar in zip(tris, areas) if (t_[0].z + t_[1].z + t_[2].z) / 3 < z_ear + 0.05]  # the sides and the nape: short cards that fall over the shell's lower rim
    n_fr = fringe if fr_tris else 0
    for it in range(count + n_fr + low):
        is_fringe = count <= it < count + n_fr
        is_low = it >= count + n_fr
        if is_fringe:
            pool, pool_ar, pool_tot = [t_ for t_, _ in fr_tris], [ar for _, ar in fr_tris], sum(ar for _, ar in fr_tris)
        elif is_low:
            pool, pool_ar, pool_tot = [t_ for t_, _ in lo_tris], [ar for _, ar in lo_tris], sum(ar for _, ar in lo_tris)
        else:
            pool, pool_ar, pool_tot = tris, areas, tot
        r = rng.random() * pool_tot
        acc = 0.0
        for (a, b, c, n), ar in zip(pool, pool_ar):
            acc += ar
            if acc >= r:
                break
        s1, s2 = math.sqrt(rng.random()), rng.random()
        p = a * (1 - s1) + b * (s1 * (1 - s2)) + c * (s1 * s2)
        n = n.normalized()
        loc, nrm, _i, _d = bvh.find_nearest(p)
        if loc is None:
            continue
        up = min(smoothstep((p.z - z_ear) / 0.07), smoothstep((nrm.z - 0.12) / 0.55))  # long only on top of the head: the sides and the nape stay short
        front = smoothstep((crown.y - p.y) / 0.11) * smoothstep((p.z - (eye_center.z + 0.02)) / 0.05)
        length = (st["side_len"] + (st["top_len"] - st["side_len"]) * up) * (1 - front) + st["front_len"] * front
        length *= 0.85 + 0.3 * rng.random()
        if is_fringe:
            # Irregular hairline: skip ~28% (gaps / peaks), hard length scatter, occasional long lock.
            if rng.random() < 0.28:
                continue
            length = st["front_len"] * (0.42 + 1.05 * rng.random())
            if rng.random() < 0.12:
                length *= 1.35  # layered lock over the brow
        if is_low:
            length = 0.022 * (0.65 + 0.70 * rng.random())
            if abs(p.x) > 0.055 and rng.random() < 0.15:
                length *= 1.45  # temple side-lock, breaks the bowl silhouette
        if length < 0.012:
            continue
        lift = st["lift"] * length * (0.50 + 0.75 * up) * (1.0 if front > 0.3 else 1.0)
        # direction: radial from the crown along the head, a side sweep that grows toward the front
        t = (Vector((0, 0, -1)) * 0.06 + (p - crown).normalized() * 0.02) if is_low else p - crown  # low cards: gravity
        t = (t - nrm * t.dot(nrm))
        if t.length < 1e-6:
            continue
        t.normalize()
        ang = 0.0 if is_low else math.radians(st["sweep_deg"]) * (0.4 + 0.6 * smoothstep((crown.y - p.y) / 0.10)) + math.radians(rng.uniform(-12, 12))
        t = (t * math.cos(ang) + nrm.cross(t) * math.sin(ang)).normalized()
        base_w = st.get("width")
        width = ((base_w if base_w else 0.020) + (0.004 if base_w else 0.010) * rng.random()) * (0.8 + 0.5 * up)
        spread = float(st.get("spread") or 0.0)
        lat = (rng.random() - 0.5) * 2.0 * spread
        u0 = 0.04 + rng.random() * 0.62
        u_span = 0.14 + 0.06 * rng.random()
        K = 3 if length < 0.03 else 5
        pts = []
        pos, tt = p.copy(), t.copy()
        step = length / K
        for k in range(K + 1):
            s = k / K
            loc, nrm_k, _i, _d = bvh.find_nearest(pos)
            # Fringe sits closer / more broken over the forehead; top cards keep shell clearance.
            h = ((0.006 + 0.006 * rng.random()) if is_fringe else 0.016 + 0.008 * rng.random()) + lift * s ** 1.4
            side_k = nrm_k.cross(tt)
            if side_k.length < 1e-6:
                side_k = Vector((1.0, 0.0, 0.0))
            else:
                side_k.normalize()
            ctr = loc + nrm_k * h + side_k * lat
            pts.append((ctr, nrm_k, tt.copy()))
            pos = loc + nrm_k * 0.004 + tt * step  # march along the head, then re-project at the next step
            tt = (tt - nrm_k * tt.dot(nrm_k)).normalized() if k < K else tt
        verts = []
        for ctr, nk, tk in pts:
            side = nk.cross(tk).normalized()
            verts.append((bm.verts.new(ctr - side * width / 2), bm.verts.new(ctr + side * width / 2)))
        for k in range(K):
            f = bm.faces.new((verts[k][0], verts[k][1], verts[k + 1][1], verts[k + 1][0]))
            f.material_index = mat_index
            f.smooth = True
            for lp in f.loops:
                vi = [verts[k][0], verts[k][1], verts[k + 1][1], verts[k + 1][0]].index(lp.vert)
                lp[uvl].uv = (u0 + (u_span if vi in (1, 2) else 0.0), (k + (vi in (2, 3))) / K)
        for a_, b_ in verts:
            for vv in (a_, b_):
                vv[deform][head_idx] = 1.0
        made += 1
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    return made


def add_brows(bm, bvh, deform, head_idx, mat_index, eyes, face_y):  # returns the number of ribbons
    """Two brow ribbons projected on the face (ray from the front), 1.2 mm off the skin. eyes: {'l': Vector, 'r': Vector} iris centres."""
    uvl = bm.loops.layers.uv.active
    for c in eyes.values():
        sign = 1.0 if c.x > 0 else -1.0
        K = 10  # H06: denser brow ribbon
        cols = []
        for k in range(K + 1):
            s = k / K
            dx = -0.022 + 0.056 * s
            zc = c.z + 0.019 + 0.006 * (1 - ((dx - 0.004) / 0.030) ** 2) - 0.004 * max(0.0, (dx - 0.018) / 0.020)
            wd = 0.011 - 0.006 * smoothstep(s)  # slightly fuller brows
            col = []
            for dz in (-wd / 2, wd / 2):
                o = Vector((c.x + sign * dx, face_y - 0.2, zc + dz))
                loc, nrm, _i, _d = bvh.ray_cast(o, Vector((0, 1, 0)), 0.5)
                if loc is None:
                    loc, nrm = Vector((o.x, c.y - 0.03, o.z)), Vector((0, -1, 0))
                col.append(loc + nrm * 0.0012)
            cols.append(col)
        verts = [(bm.verts.new(lo), bm.verts.new(hi)) for lo, hi in cols]
        for k in range(K):
            quad = (verts[k][0], verts[k + 1][0], verts[k + 1][1], verts[k][1])
            if sign < 0:
                quad = (verts[k][0], verts[k][1], verts[k + 1][1], verts[k + 1][0])
            f = bm.faces.new(quad)
            f.material_index = mat_index
            f.smooth = True
            for lp in f.loops:
                is_hi = lp.vert in (verts[k][1], verts[k + 1][1])
                is_next = lp.vert in (verts[k + 1][0], verts[k + 1][1])
                lp[uvl].uv = ((k + (1 if is_next else 0)) / K, 1.0 if is_hi else 0.0)
        for lo, hi in verts:
            for vv in (lo, hi):
                vv[deform][head_idx] = 1.0
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    return len(eyes)


def add_stubble(bm, bvh, deform, head_idx, mat_index, eye_center, seed=11, count=220):
    """H06: short jaw/chin stubble cards (reuse hair-card material / MASK). Returns card count."""
    rng = random.Random(seed)
    uvl = bm.loops.layers.uv.active
    z_lip = eye_center.z - 0.055
    z_chin = eye_center.z - 0.12
    made = 0
    for _ in range(count * 3):  # oversample; reject until `count`
        if made >= count:
            break
        x = rng.uniform(-0.055, 0.055)
        z = rng.uniform(z_chin, z_lip + 0.01)
        # cheek sides denser near jaw hinge
        if abs(x) < 0.018 and z > z_lip - 0.02 and rng.random() < 0.55:
            continue  # keep philtrum / mouth clear
        o = Vector((x, eye_center.y - 0.25, z))
        loc, nrm, _i, _d = bvh.ray_cast(o, Vector((0, 1, 0)), 0.6)
        if loc is None or nrm.y > -0.15:
            continue
        # stay on lower face / jaw (not neck, not scalp)
        if loc.z > z_lip + 0.012 or loc.z < z_chin - 0.01:
            continue
        length = 0.0045 * (0.7 + 0.6 * rng.random())
        width = 0.0032 * (0.8 + 0.5 * rng.random())
        up = Vector((0, 0, 1))
        side = nrm.cross(up)
        if side.length < 1e-5:
            continue
        side.normalize()
        flow = (side * rng.choice((-1, 1)) * 0.35 + up * 0.65 - nrm * 0.05).normalized()
        base = loc + nrm * 0.0009
        tip = base + flow * length + nrm * (0.0015 * rng.random())
        s0, s1 = side * width / 2, side * width / 2 * 0.55
        v00, v01 = bm.verts.new(base - s0), bm.verts.new(base + s0)
        v10, v11 = bm.verts.new(tip - s1), bm.verts.new(tip + s1)
        f = bm.faces.new((v00, v01, v11, v10))
        f.material_index = mat_index
        f.smooth = True
        for lp in f.loops:
            i = (v00, v01, v11, v10).index(lp.vert)
            lp[uvl].uv = (i in (1, 2), 0.0 if i < 2 else 1.0)
        for vv in (v00, v01, v10, v11):
            vv[deform][head_idx] = 1.0
        made += 1
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    return made

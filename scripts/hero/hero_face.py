"""HERO face / hair / eye helpers for build_hero_g1.py (clean-room, CC0 data only).

The three FATHER candidates (H01/H03 concept step, owner picks one): macro (age, build) + detail targets of the CC0 data + colours.
Masks for lips, brows and cheeks come from the vertex sets of the CC0 targets themselves (what moves with the lips is the lip region).
"""
import math
import random

import numpy as np

# detail targets are (relative path under targets/, weight); l-/r- pairs are listed explicitly
FATHERS = {
    "father-a": dict(  # warm oval — H02 firmer build; H03: more neutral lips/nose/cheeks/lids (provisional master pending owner A/B/C)
        macro=dict(gender=1.0, age=0.58, muscle=0.68, weight=0.50, height=0.56, proportions=0.72, race=(0.10, 0.10, 0.80)),
        face=[("head/head-oval", 0.5),
              ("mouth/mouth-angles-up", 0.22),  # less smile → nearer neutral
              ("mouth/mouth-upperlip-volume-incr", 0.22), ("mouth/mouth-lowerlip-volume-incr", 0.18),
              ("cheek/l-cheek-bones-incr", 0.18), ("cheek/r-cheek-bones-incr", 0.18),
              ("cheek/l-cheek-volume-incr", 0.18), ("cheek/r-cheek-volume-incr", 0.18),
              ("eyebrows/eyebrows-angle-up", 0.18),
              ("eyes/l-eye-height1-incr", 0.20), ("eyes/r-eye-height1-incr", 0.20),
              ("eyes/l-eye-bag-incr", 0.12), ("eyes/r-eye-bag-incr", 0.12),  # adult lid/under-eye cue
              ("nose/nose-width1-decr", 0.12), ("nose/nose-volume-incr", 0.12),
              ("chin/chin-width-decr", 0.12), ("forehead/forehead-temple-incr", 0.10)],
        skin=(0.60, 0.40, 0.30), hair=(0.22, 0.14, 0.08), iris=(0.36, 0.24, 0.10)),
    "father-b": dict(  # strong, calm, kind
        macro=dict(gender=1.0, age=0.60, muscle=0.62, weight=0.52, height=0.60, proportions=0.60, race=(0.18, 0.12, 0.70)),
        face=[("head/head-square", 0.35), ("chin/chin-prominent-incr", 0.30), ("chin/chin-width-incr", 0.20), ("cheek/l-cheek-bones-incr", 0.25),
              ("cheek/r-cheek-bones-incr", 0.25), ("mouth/mouth-angles-up", 0.35), ("eyebrows/eyebrows-angle-up", 0.15),
              ("nose/nose-volume-incr", 0.15), ("forehead/forehead-temple-incr", 0.20)],
        skin=(0.44, 0.29, 0.20), hair=(0.10, 0.07, 0.05), iris=(0.20, 0.12, 0.06)),
    "father-c": dict(  # soft, round, cheerful
        macro=dict(gender=0.95, age=0.56, muscle=0.5, weight=0.62, height=0.5, proportions=0.55, race=(0.05, 0.10, 0.85)),
        face=[("head/head-round", 0.5), ("cheek/l-cheek-volume-incr", 0.45), ("cheek/r-cheek-volume-incr", 0.45), ("mouth/mouth-angles-up", 0.65),
              ("eyes/l-eye-height1-incr", 0.15), ("eyes/r-eye-height1-incr", 0.15), ("nose/nose-scale-vert-decr", 0.10), ("chin/chin-height-decr", 0.15)],
        skin=(0.70, 0.50, 0.40), hair=(0.38, 0.26, 0.14), iris=(0.28, 0.34, 0.40)),
}


def smoothstep(x, a, b):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def mask(mags, lo=0.25, hi=0.75):
    """Normalise a target's magnitudes to 0..1 and sharpen: the region it moves, soft edge."""
    if not mags:
        return {}
    m = max(mags.values())
    return {i: smoothstep(v / m, lo, hi) for i, v in mags.items()}


def eye_texture(size, iris_rgb, center, r_iris, r_pupil, seed=1):
    """Sclera + iris (radial streaks, limbal ring, pupil, catch-light) painted around `center` (uv) with uv radii; returns float RGBA (size,size,4)."""
    rnd = random.Random(seed)
    yy, xx = np.mgrid[0:size, 0:size]
    u, v = (xx + 0.5) / size, (yy + 0.5) / size
    d = np.hypot(u - center[0], v - center[1])
    ang = np.arctan2(v - center[1], u - center[0])
    sclera = np.array([0.93, 0.91, 0.88])
    img = np.ones((size, size, 3)) * sclera
    # faint veins / shading toward the outer sclera
    img *= (1 - 0.10 * np.clip((d - r_iris * 1.6) / (r_iris * 3), 0, 1))[..., None]
    ir = np.array(iris_rgb)
    streak = 0.75 + 0.25 * np.sin(ang * 23 + rnd.random() * 6) * np.sin(ang * 7 + 1.3)
    t = np.clip(d / max(r_iris, 1e-6), 0, 1)
    iris = ir[None, None, :] * (streak * (0.65 + 0.7 * (1 - t) ** 0.7))[..., None]
    iris = iris * (1 - 0.6 * smoothstep_arr(t, 0.82, 1.0))[..., None]  # dark limbal ring
    inside = d < r_iris
    img[inside] = iris[inside]
    img[d < r_pupil] = (0.015, 0.012, 0.012)
    # soft catch-light, up-left of the pupil
    cl = np.hypot(u - (center[0] - r_iris * 0.35), v - (center[1] - r_iris * 0.35))
    img = np.where((cl < r_iris * 0.16)[..., None], np.minimum(1.0, img + 0.55), img)
    a = np.ones((size, size, 1))
    return np.concatenate([img, a], axis=2)


def smoothstep_arr(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def hair_texture(size, rgb, seed=3):
    """Short dark-to-light streaks running along V (the hair helper UV follows the head), with a lighter tip and per-strand variation."""
    rnd = np.random.RandomState(seed)
    base = np.array(rgb)
    cols = rnd.rand(size // 2)
    streak = np.repeat(cols, 2)[None, :]
    fine = rnd.rand(size, size) * 0.25
    v = np.linspace(0, 1, size)[:, None]
    shade = 0.62 + 0.55 * streak + 0.35 * fine + 0.25 * v
    img = np.clip(base[None, None, :] * shade[..., None], 0, 1)
    return np.concatenate([img, np.ones((size, size, 1))], axis=2)


def eye_color(theta, phi, iris_rgb, seed=7):
    """Colour of an eyeball for the direction (theta from the front axis, phi around it): sclera, hazel/brown iris with radial streaks, limbal ring, pupil.
    H05 polish: richer fibrils, softer pupil edge, catch-light, faint corner vessels."""
    th = np.asarray(theta)
    ph = np.asarray(phi)
    sclera = np.array([0.94, 0.92, 0.89])
    img = np.ones(th.shape + (3,)) * sclera
    # corner shading + faint warm vessels toward canthi
    corner = smoothstep_arr(th, 0.85, 1.55)
    img *= (1 - 0.12 * corner)[..., None]
    vessel = 0.04 * np.clip(np.sin(ph * 11 + seed) * np.sin(ph * 3.2), 0, 1) * corner
    img = img + np.stack([vessel * 0.35, vessel * 0.08, vessel * 0.05], axis=-1)
    ir = np.array(iris_rgb)
    r_iris, r_pupil = 0.52, 0.175
    t = np.clip(th / r_iris, 0, 1)
    streak = 0.72 + 0.18 * np.sin(ph * 19 + seed) * np.sin(ph * 7 + 1.1) + 0.12 * np.sin(ph * 31 + 0.4)
    fibril = streak * (0.55 + 0.90 * (1 - t) ** 0.75)
    iris = ir[None, :] * fibril[..., None] if th.ndim == 1 else ir * fibril[..., None]
    iris = iris * (1 - 0.72 * smoothstep_arr(t, 0.78, 1.0))[..., None]  # darker limbal ring
    # soft inner brightening near pupil
    iris = iris * (1 + 0.18 * (1 - smoothstep_arr(t, 0.15, 0.45)))[..., None]
    # the upper lid throws a soft shadow onto the top of the iris (phi +Z is up)
    lid = smoothstep_arr(np.sin(ph), 0.05, 0.9)
    iris = iris * (1 - 0.34 * lid * (th < r_iris))[..., None]
    img = np.where((th < r_iris)[..., None], iris, img)
    # soft pupil edge (not a hard disc)
    pupil_w = 1 - smoothstep_arr(th, r_pupil * 0.85, r_pupil * 1.15)
    img = img * (1 - pupil_w)[..., None] + np.array([0.012, 0.010, 0.010]) * pupil_w[..., None]
    # wet catch-light, plus a smaller one, upper-left of the pupil
    cl = np.hypot(th * np.cos(ph + 0.9) - 0.10, th * np.sin(ph + 0.9) - 0.16)
    img = np.where((cl < 0.045)[..., None], np.minimum(1.0, img + 0.9), img)
    cl2 = np.hypot(th * np.cos(ph + 0.4) - 0.16, th * np.sin(ph + 0.4) - 0.08)
    img = np.where((cl2 < 0.03)[..., None], np.minimum(1.0, img + 0.35), img)
    # tear line: a bright meniscus along the lower rim of the iris
    lower = np.clip(-np.sin(ph), 0, 1)
    tear = np.exp(-((th - r_iris * 1.02) / 0.035) ** 2) * lower
    img = np.clip(img + (tear * 0.55)[..., None] * np.array([0.85, 0.92, 1.0]), 0, 1)
    return np.clip(img, 0, 1)

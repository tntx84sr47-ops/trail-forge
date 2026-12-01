#!/usr/bin/env python3
"""Generate a rich stylized overhead ground for Moontrail Preserve (fictional MMO-grade)."""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "maps" / "moontrail-ground.jpg"
META = Path(__file__).resolve().parent / "ground-meta.json"

SIZE = 2560
HALF = 800.0


def world_grid():
    # Match game UV: u=(x+800)/1600, v=(-z+800)/1600; image y = (1-v)*SIZE
    u = (np.arange(SIZE) + 0.5) / SIZE
    v = 1.0 - (np.arange(SIZE) + 0.5) / SIZE
    uu, vv = np.meshgrid(u, v)
    x = uu * (HALF * 2) - HALF
    z = HALF - vv * (HALF * 2)
    return x, z


def fbm(x, z, octaves=5, seed=0.0):
    n = np.zeros_like(x, dtype=np.float64)
    a, f = 0.5, 1.0
    for i in range(octaves):
        n += a * (
            np.sin(x * 0.017 * f + seed + i * 1.3) * np.cos(z * 0.019 * f - seed * 0.7)
            * 0.5
            + 0.5
        )
        a *= 0.5
        f *= 2.03
    return n


def soft_disk(x, z, cx, cz, r):
    d = np.sqrt((x - cx) ** 2 + (z - cz) ** 2) / r
    w = np.clip(1.0 - d, 0, 1)
    return w * w * (3 - 2 * w)


def soft_ellipse(x, z, cx, cz, rx, rz):
    d = np.sqrt(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2)
    w = np.clip(1.0 - d, 0, 1)
    return w * w * (3 - 2 * w)


def main() -> None:
    x, z = world_grid()
    wx = x + 55 * np.sin(z * 0.011) + 28 * np.cos(x * 0.007)
    wz = z + 48 * np.cos(x * 0.01) + 22 * np.sin(z * 0.008)
    n = fbm(wx, wz, 6, 0.2)
    n2 = fbm(wx * 1.3, wz * 0.9, 4, 2.7)

    # Soft zone weights (organic, overlapping)
    w_lake = soft_disk(x, z, 0, 95, 88)
    w_shore = soft_disk(x, z, 0, 95, 125) * (1 - w_lake)
    w_gorge = soft_ellipse(x, z, -350, 25, 160, 210) * (1 - w_lake)
    w_mist = soft_ellipse(x, z, -20, -340, 320, 220) * (1 - w_lake) * (1 - w_gorge * 0.5)
    w_meadow = soft_ellipse(x, z, 340, 55, 280, 230) * (1 - w_lake)
    w_marsh = soft_ellipse(x, z, 310, 310, 210, 190) * (1 - w_lake)
    w_ruin = soft_disk(x, z, 280, -210, 85)
    w_lodge = soft_disk(x, z, 0, 0, 60)

    # Normalize leftover woodland
    occupied = np.clip(
        w_lake + w_shore + w_gorge + w_mist + w_meadow + w_marsh + w_ruin + w_lodge, 0, 1
    )
    w_wood = np.clip(1.0 - occupied, 0, 1)

    def col(r, g, b):
        return np.array([r, g, b], dtype=np.float64)

    # Base woodland
    base = (
        col(58, 96, 52)[None, None, :]
        + n[..., None] * col(35, 40, 20)
        + n2[..., None] * col(-10, 15, -5)
    )

    def blend(img, weight, c0, c1=None):
        c = c0[None, None, :] if c1 is None else (c0 + (c1 - c0) * n[..., None])
        w = weight[..., None]
        return img * (1 - w) + c * w

    img = base.copy()
    img = blend(img, w_wood * 0.35, col(48, 82, 44), col(72, 110, 58))
    img = blend(img, w_mist, col(36, 72, 48), col(28, 58, 40))
    img = blend(img, w_meadow, col(132, 148, 58), col(168, 170, 72))
    img = blend(img, w_gorge, col(98, 78, 58), col(72, 58, 46))
    img = blend(img, w_marsh, col(48, 88, 68), col(62, 100, 78))
    img = blend(img, w_ruin, col(110, 100, 78), col(90, 86, 70))
    img = blend(img, w_lodge, col(108, 122, 70), col(120, 130, 78))
    img = blend(img, w_shore, col(170, 150, 100), col(150, 130, 85))

    # Lake water with depth gradient + ripples
    deep = col(22, 68, 96)
    shallow = col(70, 140, 155)
    lake_t = soft_disk(x, z, 0, 95, 88)
    rip = 0.5 + 0.5 * np.sin(x * 0.11 + z * 0.09 + n * 3)
    depth = 1.0 - lake_t
    water = deep + (shallow - deep) * depth[..., None] * 0.9
    water = water + rip[..., None] * col(8, 18, 20)
    w = w_lake[..., None]
    img = img * (1 - w) + water * w

    # Speckle canopy (trees) — denser in mist/wood, sparse meadow
    rng = np.random.default_rng(42)
    dens = 0.08 * w_wood + 0.14 * w_mist + 0.03 * w_meadow + 0.05 * w_marsh + 0.02 * w_gorge
    dens = dens * (1 - w_lake) * (1 - w_lodge * 0.7)
    mask = rng.random(dens.shape) < dens
    # soft dark green dots via dilation-ish: just set pixels
    tree_col = col(28, 58, 34) + rng.normal(0, 8, (*dens.shape, 3))
    img = np.where(mask[..., None], tree_col, img)

    # Meadow flower tint speckles
    fl = (rng.random(dens.shape) < 0.02 * w_meadow)[..., None]
    img = np.where(fl, img * 0.7 + col(210, 180, 90) * 0.3, img)

    img = np.clip(img, 0, 255).astype(np.uint8)
    pil = Image.fromarray(img, "RGB")
    pil = pil.filter(ImageFilter.GaussianBlur(radius=0.8))
    draw = ImageDraw.Draw(pil, "RGBA")

    def to_px(wx, wz):
        u = (wx + HALF) / (HALF * 2)
        v = (-wz + HALF) / (HALF * 2)
        return int(u * (SIZE - 1)), int((1 - v) * (SIZE - 1))

    def polyline(pts, fill, width):
        xy = [to_px(a, b) for a, b in pts]
        draw.line(xy, fill=fill, width=width, joint="curve")

    # Old Watchroad ring
    road = []
    for a in range(0, 361, 3):
        rad = 215 + 22 * math.sin(math.radians(a * 2.5))
        road.append(
            (
                math.cos(math.radians(a)) * rad,
                math.sin(math.radians(a)) * rad * 0.9 + 25,
            )
        )
    polyline(road, (90, 72, 48, 200), 10)
    polyline(road, (150, 125, 85, 160), 4)

    spurs = [
        [(0, 0), (5, 50), (10, 70)],
        [(0, 0), (-90, -30), (-220, -10), (-330, 15)],
        [(0, 0), (100, 25), (230, 55), (340, 50)],
        [(0, 0), (20, -100), (0, -230), (-25, -340)],
        [(200, 80), (260, 180), (310, 290)],
        [(100, -60), (200, -140), (280, -210)],
    ]
    for s in spurs:
        polyline(s, (100, 82, 55, 170), 6)
        polyline(s, (155, 130, 90, 120), 2)

    # Moonriver
    river = []
    for t in range(0, 120):
        tt = t / 119
        river.append((-42 + math.sin(tt * 10) * 28, -370 + tt * 465))
    polyline(river, (40, 105, 130, 220), 8)
    polyline(river, (90, 160, 175, 150), 3)

    # Landmark clearings
    for cx, cz, r, col4 in [
        (0, 0, 26, (115, 130, 75, 100)),
        (-340, 20, 30, (80, 68, 52, 90)),
        (340, 50, 40, (150, 155, 70, 80)),
        (-20, -340, 34, (45, 75, 50, 90)),
        (300, 300, 38, (55, 90, 70, 80)),
        (280, -210, 28, (120, 110, 85, 100)),
    ]:
        px, py = to_px(cx, cz)
        rr = int(r / (HALF * 2) * SIZE)
        draw.ellipse((px - rr, py - rr, px + rr, py + rr), fill=col4)

    # Soft vignette atmosphere
    pil = ImageEnhance.Color(pil).enhance(1.15)
    pil = ImageEnhance.Contrast(pil).enhance(1.08)
    pil = pil.filter(ImageFilter.SMOOTH_MORE)

    # Light mist overlay on northern ridge
    mist = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    md = ImageDraw.Draw(mist)
    for i in range(18):
        cx = SIZE // 2 + int((i - 9) * SIZE * 0.04)
        cy = int(SIZE * 0.18 + (i % 5) * 12)
        md.ellipse(
            (cx - 180, cy - 60, cx + 180, cy + 60),
            fill=(210, 220, 230, 12 + (i % 4) * 3),
        )
    pil = Image.alpha_composite(pil.convert("RGBA"), mist).convert("RGB")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    pil.save(OUT, "JPEG", quality=90, optimize=True)
    META.write_text(
        json.dumps(
            {
                "id": "moontrail",
                "name": "Moontrail Preserve",
                "sizePx": SIZE,
                "halfMeters": 800,
                "uv": "u=(x+800)/1600, v=(-z+800)/1600",
                "file": "/maps/moontrail-ground.jpg",
                "fictional": True,
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print("Wrote", OUT, OUT.stat().st_size)


if __name__ == "__main__":
    main()

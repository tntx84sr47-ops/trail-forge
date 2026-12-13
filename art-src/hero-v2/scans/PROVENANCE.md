# Scan sources (CC0)

Used by `scripts/hero/build_people.py`. Shipped inside the GLBs as UASTC KTX2, not as loose JPEGs.

| file | source | licence | checked |
|---|---|---|---|
| `skin_1024.png` | [Toigo natural male skin](https://opengameart.org/content/toigo-natural-male-skin), light bronze, resized 2048→1024. MakeHuman UV. | CC0 | 2026-12-13 |
| `linen_diff.png`, `linen_nor.png` | Poly Haven `rough_linen` 1k diffuse + nor_gl | CC0 | 2026-12-13 |
| `leather_diff.png`, `leather_nor.png` | Poly Haven `brown_leather` 1k albedo + nor_gl | CC0 | 2026-12-13 |

Skin roughness is a factor (0.48), not a fourth map, so the GLB stays inside the 8-texture budget. A normal is derived from the skin albedo's high-frequency (pores), because that page has no normal map.

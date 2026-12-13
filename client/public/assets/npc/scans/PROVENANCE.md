# Villager surface scans (CC0)

Same files the hero surface work uses. Loaded at runtime onto the MakeHuman UV, not baked into the GLB, so every villager shares one set of maps.

| file | source | licence |
|---|---|---|
| `skin_1024.png` | [Toigo natural male skin](https://opengameart.org/content/toigo-natural-male-skin), light bronze, 1024. MakeHuman UV. | CC0 |
| `linen_diff.png`, `linen_nor.png` | Poly Haven `rough_linen` 1k diffuse + nor_gl | CC0 |
| `leather_diff.png`, `leather_nor.png` | Poly Haven `brown_leather` 1k albedo + nor_gl | CC0 |

Skin tone, hair colour and cloth colour are per person (`npc-surface.ts`). `skin_nor.png` is a pore normal derived here from the albedo (the Toigo pack has no normal). Roughness is packed in its alpha. The same wrap light as the hero is applied.

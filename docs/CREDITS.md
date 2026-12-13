# Trail Frontier — asset credits

Every shipped art asset used by graphics pass **G**. Prefer CC0; fonts are OFL.

| Asset | Path | Source | License |
|---|---|---|---|
| Ground grass albedo + normal 1k | `client/public/assets/ground/grass_*.jpg` | Poly Haven `forest_ground_04` | CC0 1.0 |
| Ground dirt albedo + normal 1k | `client/public/assets/ground/dirt_*.jpg` | Poly Haven `brown_mud_03` | CC0 1.0 |
| Ground rock albedo 1k | `client/public/assets/ground/rock_diff.jpg` | Poly Haven rock pack | CC0 1.0 |
| Ground sand albedo 1k | `client/public/assets/ground/sand_diff.jpg` | Poly Haven sand | CC0 1.0 |
| Nature trees / palms / bushes / rocks / plants / flowers GLB | `client/public/assets/nature/*.glb` | Quaternius Ultimate Nature Pack (trebeljahr mirror) | CC0 1.0 |
| Deer, Fox, Stag, Horse GLB | `client/public/assets/fauna/` | Quaternius Animals Pack | CC0 1.0 |
| Adventurer / casual character GLB | `client/public/assets/characters/glb/` | Quaternius Modular Women | CC0 1.0 |
| Jacqueline / Adam stylized portraits & clothes | `client/public/assets/characters/*` | Project original paint | CC0 via project |
| Procedural water, sky, fog, grass blades, reeds, lilies, undergrowth, campfire | `client/src/render/*` | Project code | CC0 via project |
| Kenney / Quaternius building kits (when present) | `client/public/assets/builds/` | Kenney / Quaternius | CC0 |
| Ambience WAV | `client/public/assets/audio/` | Procedural synthesis | CC0 via project |
| Outfit + Source Serif 4 | `client/public/fonts/` | Google Fonts | OFL |
| Style reference plate | `docs/shots/G-style-ref-land.png` | Project palette mood board (own render) | CC0 via project |
| Hero v2 base human mesh, macro targets, game_engine rig and weights (family bodies) | `art-src/hero-v2/mh-cc0/`, `client/public/assets/hero-v2/` | MakeHuman / MPFB2 data (Data Collection AB, Joel Palmius, Jonas Hauquier), github.com/makehumancommunity/mpfb2 @ 3dd4b202 | CC0 1.0 (2026-12-12; code is GPL and not used) |

Do not add Quaternius Asset License (QAL) packs. Upstream Quaternius pages historically CC0.
| G5 procedural mob geometry, shaders, telegraphs | `client/src/mobs/` | Original project code and mesh recipes | CC0 via project |
| Reused wolf/boar/bird source geometry | `client/src/actors/fauna.ts` | Existing project procedural models | Existing project CC0 via project |

| G5 bosses, weak-point geometry, world-space calm/health meter, puzzle props | `client/src/mobs/boss-*.ts` | Original procedural geometry and shaders | CC0 via project |

| G5 dialogue portraits (20) | `client/public/assets/painted/set9/portraits/` | Original generated painterly fictional portrait atlas, individually cropped and framed | CC0 via project |
| G5 quest/map/rarity icons (51) | `client/public/assets/painted/set9/icons/` | Original procedural raster artwork | CC0 via project |
| G5 NPC profiles, Moon Deer | `client/src/mobs/npc-*.ts`, `moon-deer.ts` | Original code, reuse project hero rig / boss recipe | CC0 via project |

| G5 dungeon kits, lunar lanterns, murk cards/decals and puzzle decor | `client/src/mobs/dungeon-*.ts`, `murk-field.ts` | Original procedural geometry and shader artwork | CC0 via project |
| Common 16-colour dungeon palette | `client/public/assets/painted/set9/dungeons/palette.png` | Original palette | CC0 via project |

| A3 sound recipes, acoustic modelling and original motifs | `client/src/audio/a3-*.ts` | Original procedural PCM; published acoustic papers used for model references only, no audio copied | CC0 via project |
| A3 sound manifest | `data/art-manifest/sounds.json` | Project original metadata | CC0 via project |

# G6 Stage1 credits
- `region-atlas.png`: оригинальная процедурно нарисованная графика, генератор `tools/paint-region-atlas.py` в архиве, внешних текстур нет.
- Сравнительные JPG: ранее созданные для Trail Frontier концепт-иллюстрации из предыдущих поставок (`golden_valley_village_market.png`, `golden_sunset_survival_lake.png`, `golden_dawn_forest_camp.png`, `empty_fantasy_village_marketplace_at_sunset.png`, `painterly_forest_path_to_misty_mountains.png`, `sunset_mangrove_lagoon_dock.png`) + новые атласные элементы; это art direction, не движок. Некоторые фоны повторно использованы для демонстрации палитр. В runtime не добавляются.
- WAV preview: неизменённые процедурные A2 source previews `loop-birds__v1.wav`, `loop-water__v1.wav`, `loop-wind__v1.wav`, только mixing/gain envelope. Не новый аудиобанк и не записи натуры. В runtime не добавляется.

# G6 credits
Original code, SVGs and procedural audio composed/generated for Trail Frontier. No external sound samples or third-party art copied into these stages. Existing G4/G5/W1 assets referenced by path or supplied host adapters; preserve their original credits and licenses. Procedural audio is an approximation, not a recording.

# G6 credits
Original code, SVGs and procedural audio composed/generated for Trail Frontier. No external sound samples or third-party art copied into these stages. Existing G4/G5/W1 assets referenced by path or supplied host adapters; preserve their original credits and licenses. Procedural audio is an approximation, not a recording.

# G6 credits
Original code, SVGs and procedural audio composed/generated for Trail Frontier. No external sound samples or third-party art copied into these stages. Existing G4/G5/W1 assets referenced by path or supplied host adapters; preserve their original credits and licenses. Procedural audio is an approximation, not a recording.

# G6 credits
Original code, SVGs and procedural audio composed/generated for Trail Frontier. No external sound samples or third-party art copied into these stages. Existing G4/G5/W1 assets referenced by path or supplied host adapters; preserve their original credits and licenses. Procedural audio is an approximation, not a recording.

# G6 credits
Original code, SVGs and procedural audio composed/generated for Trail Frontier. No external sound samples or third-party art copied into these stages. Existing G4/G5/W1 assets referenced by path or supplied host adapters; preserve their original credits and licenses. Procedural audio is an approximation, not a recording.

| NPC bodies, game_engine skeleton and weights (man, woman, elder, child) | `client/public/assets/npc/*.glb` | MakeHuman / MPFB2 CC0 data, same vendored subset as the hero (`art-src/hero-v2/mh-cc0`, mpfb2 @ 3dd4b202). Built by `scripts/npc/build_people.py` with Blender 5.0.1. No GPL code. | CC0 1.0 (2026-12-13) |
| NPC walk, run, turn, idle, talk | `data/npc/mocap/` and the clips inside those GLBs | Carnegie Mellon University Graphics Lab Motion Capture Database, http://mocap.cs.cmu.edu/ subjects 07, 09 and 15. Free for any use including commercial; please acknowledge CMU. | free with attribution (2026-12-13) |
| Villager skin | `client/public/assets/npc/scans/skin_1024.png`, `skin_nor.png` | Toigo natural male skin, https://opengameart.org/content/toigo-natural-male-skin , light bronze, 1024, MakeHuman UV. The normal is derived from that albedo. | CC0 (2026-12-13) |
| Villager linen and leather | `client/public/assets/npc/scans/linen_*.png`, `leather_*.png` | Poly Haven `rough_linen` and `brown_leather`, 1k diffuse and normal. https://polyhaven.com/ | CC0 (2026-12-13) |

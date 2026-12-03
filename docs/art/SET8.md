# G4 / Art Set 8 — Trail Frontier

Source main: `eb3b36a57934bfe5742e4fde8537bf6f19b1df4f`. Read `data/album.json`, `data/animals.json`, `data/pets.json`, `data/horses.json`. This is an art/FX handoff after G2; no gameplay data or UI mutations. Current main has 23 album entries, 32 distinct animals across world and type arrays, and 2 pets. Both pets are dogs in data. No horse coat table exists: the three breed IDs are trail, marsh, ridge. Do not add fictional game IDs. Existing UI album only knows 23 entries; the additional cards are assets, not new album entries. Paths below are new; UI integration is intentionally out of scope.

## Files

- `client/public/assets/painted/album/album_<id>.jpg`: 512×512, warm brass/wood frame, 34 cards.
- `client/public/assets/painted/horses/horse_<id>_portrait.jpg`: 512×512; `horse_<id>_icon.jpg`: 128×128, three breeds.
- `client/public/assets/painted/loading/loading_<id>.jpg`: 1920×1080, four scenes, no text.
- `client/public/assets/fx/g4_flame_8x8.png`, `g4_smoke_8x8.png`, `g4_splash_4x4.png`, `g4_sparks_8x8.png`, `g4_leaves_8x8.png`, `g4_stars_8x8.png`: 1024×1024, transparency, row-major, 64/16 frames, 4px clear border. Fire, smoke and leaves are periodic motion, splash and sparks one-shot. Flame/smoke connected by Stage 2; remaining atlases are standalone art ready for later binding. Original procedural sprites, no third-party textures. PNG adaptive palette with transparency, decoded as RGBA by WebGL.

## Provenance / known limitations

23 previous Set 8 animal cards reused (heron corrected with a cropped generated blue-heron illustration); 9 additional species are generated as one 3×3 atlas. Bagel reused from the earlier set; Luna is a recolored Bagel source, not an independent commissioned portrait (the earlier Luna cat conflicts with current data). Horse portraits are cropped from generated panels; detail below nominal output, some ear cropping. Loading art reused from earlier sets: night camp source is visibly softer than the other three. Cards and loading scenes have no text. Preview labels are not embedded in assets. The flipbooks are original procedural artwork, not full painterly hand animation. Ring, ropes and other point effects are stylized; GPU shader validation and benchmark pending. `client/src/assets/loader.ts` absent at source commit; stage 2 uses existing `assetUrl` read-only plus Three TextureLoader. Switch to common loader if it lands, without editing the loader itself. Do not install into main before G2. No external downloads or real people in the delivered art.

## Loading tips (RU / EN)

| # | RU | EN |
|---:|---|---|
| 1 | Собирай дерево и камень для первых построек. | Gather wood and stone for your first buildings. |
| 2 | Запасайся волокном для полезных предметов. | Stock up on fiber for useful items. |
| 3 | Проверяй требования рецепта перед крафтом. | Check recipe requirements before crafting. |
| 4 | Верстак помогает создавать новые предметы. | A workbench helps you craft new items. |
| 5 | У костра можно спокойно отдохнуть. | Take a peaceful break by the campfire. |
| 6 | Следи за запасами воды и еды. | Keep an eye on your food and water supplies. |
| 7 | Не торопись — исследуй мир вместе с семьёй. | Take your time and explore with your family. |
| 8 | Фотографируй редких животных для альбома. | Photograph rare animals for your album. |
| 9 | Наблюдай за животными с безопасного расстояния. | Watch animals from a safe distance. |
| 10 | Береги ламантинов и черепах: наблюдай, не тревожь. | Protect manatees and tortoises: watch without disturbing them. |
| 11 | У воды можно увидеть много интересных птиц. | Look for interesting birds near the water. |
| 12 | Посей семена волокна на грядке и дождись урожая. | Plant fiber seeds in a garden bed and wait for harvest. |
| 13 | Навык фермера помогает быстрее вырастить урожай. | The Farmer skill helps crops grow faster. |
| 14 | Заботься о лошади — корм и вода важны. | Care for your horse; food and water matter. |
| 15 | Проверь инвентарь перед долгой прогулкой. | Check your inventory before a long trip. |
| 16 | Посети деревню и познакомься с её торговцами. | Visit a village and meet its traders. |
| 17 | Выполняй задания постепенно, шаг за шагом. | Complete quests one step at a time. |
| 18 | Ночью исследуй окрестности лагеря в мягком свете. | Explore near camp in the gentle light at night. |
| 19 | Включи экономию батареи для долгого путешествия. | Use battery saver for a long adventure. |
| 20 | Если устал, сделай перерыв и возвращайся к игре позже. | If you feel tired, take a break and return later. |

## Exact file manifest

- `client/public/assets/fx/g4_flame_8x8.png`
- `client/public/assets/fx/g4_leaves_8x8.png`
- `client/public/assets/fx/g4_smoke_8x8.png`
- `client/public/assets/fx/g4_sparks_8x8.png`
- `client/public/assets/fx/g4_splash_4x4.png`
- `client/public/assets/fx/g4_stars_8x8.png`
- `client/public/assets/painted/album/album_alligator.jpg`
- `client/public/assets/painted/album/album_anolis_brown.jpg`
- `client/public/assets/painted/album/album_anolis_green.jpg`
- `client/public/assets/painted/album/album_armadillo.jpg`
- `client/public/assets/painted/album/album_bagel.jpg`
- `client/public/assets/painted/album/album_bird.jpg`
- `client/public/assets/painted/album/album_boar.jpg`
- `client/public/assets/painted/album/album_bobcat.jpg`
- `client/public/assets/painted/album/album_crane.jpg`
- `client/public/assets/painted/album/album_crocodile.jpg`
- `client/public/assets/painted/album/album_deer.jpg`
- `client/public/assets/painted/album/album_elk.jpg`
- `client/public/assets/painted/album/album_fish.jpg`
- `client/public/assets/painted/album/album_flamingo.jpg`
- `client/public/assets/painted/album/album_fox.jpg`
- `client/public/assets/painted/album/album_gecko.jpg`
- `client/public/assets/painted/album/album_gopher_tortoise.jpg`
- `client/public/assets/painted/album/album_heron.jpg`
- `client/public/assets/painted/album/album_ibis.jpg`
- `client/public/assets/painted/album/album_iguana.jpg`
- `client/public/assets/painted/album/album_luna.jpg`
- `client/public/assets/painted/album/album_manatee.jpg`
- `client/public/assets/painted/album/album_opossum.jpg`
- `client/public/assets/painted/album/album_osprey.jpg`
- `client/public/assets/painted/album/album_otter.jpg`
- `client/public/assets/painted/album/album_peacock.jpg`
- `client/public/assets/painted/album/album_pelican.jpg`
- `client/public/assets/painted/album/album_rabbit.jpg`
- `client/public/assets/painted/album/album_raccoon.jpg`
- `client/public/assets/painted/album/album_skink.jpg`
- `client/public/assets/painted/album/album_snook.jpg`
- `client/public/assets/painted/album/album_spoonbill.jpg`
- `client/public/assets/painted/album/album_tarpon.jpg`
- `client/public/assets/painted/album/album_wolf.jpg`
- `client/public/assets/painted/horses/horse_marsh_icon.jpg`
- `client/public/assets/painted/horses/horse_marsh_portrait.jpg`
- `client/public/assets/painted/horses/horse_ridge_icon.jpg`
- `client/public/assets/painted/horses/horse_ridge_portrait.jpg`
- `client/public/assets/painted/horses/horse_trail_icon.jpg`
- `client/public/assets/painted/horses/horse_trail_portrait.jpg`
- `client/public/assets/painted/loading/loading_camp_night.jpg`
- `client/public/assets/painted/loading/loading_forest.jpg`
- `client/public/assets/painted/loading/loading_lake.jpg`
- `client/public/assets/painted/loading/loading_village.jpg`

Validation: all 34 card IDs, dimensions, six alpha atlases, transparent border for all 336 cells, no empty frames, 20 RU/EN tips. No GPU/browser acceptance or live UI integration.

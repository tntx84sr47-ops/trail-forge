# Trail Frontier — master task checklist

Protocol: closed only with in-repo evidence. Mock ≠ done.

## P0
- [x] P0.1 Privacy — empty `git log` for photo paths; stylized textures; `.gitignore`; `P0.1-stylized-heroes.png`
- [x] P0.2 `/game/` Pages — live URL; CI build green after fog-type fix; `P0.2-pages-game.png`
- [x] P0.3 Clean start — panel null; camera boom; tutorial 30s; landscape/portrait shots

## P1
- [x] P1.1 Characters — Adventurer+Casual GLB; procedural bone anims (pack has no clips); Jacqueline cast stylized; slots
- [x] P1.2 Trees GLB instancing+wind — Moontrail pine/birch/rock/fern/bush; Florida palm/sabal/oak/bush; grass **50k** high
- [x] P1.3 Terrain 4-layer splat Poly Haven — `P1-terrain-splat.png`
- [x] P1.4 Water foam/depth/swim — `P1-lake.png`
- [x] P1.5 Atmosphere — day/sunset/night/rain/fog; god rays high; rainbow post-storm; SSAO/bloom high; fauna Deer/Fox/Stag/Horse GLB + procedural rest; Florida shots; drawCalls ≤150 medium soft-GL

## P2
- [x] `__tf` state/command/sceneInfo/tick
- [x] Playwright phone-controls (stick≥10m pointer, look-pad, hotbar, aim+path, sprint, jump, chop, swim, net/lasso)
- [x] Inventory drag/stack/hotbar — HUD drag + `invMove` + inventory tests

## P3
- [x] `shared/` createGame; mock deleted
- [x] `data/*.json` + seed determinism
- [x] IndexedDB autosave 15s + export/import
- [x] Vitest **158** passed

## P4
- [x] Vitals hunger/thirst/warmth/stamina/fatigue
- [x] Craft + workbench **1/2/3** + build mats wood/stone/metal + ward_cabinet + lockable door + furnace/crate/farm/pen/campfire/tent/cart
- [x] Labor online/offline; farms; husbandry feed; horse lasso/tame/mount; cart hitch; trade pack; NPC; guild local stub
- [x] first-15-min from start kit (vitest + Playwright) gather→campfire→tent→cabin door→dart→lasso→farm→pack→sell

## P5
- [x] Florida wet/dry season, afternoon storms, fog, breeze wind, rainbow
- [x] Lizards + alligator dart-only (family tools)
- [x] Album cards RU/EN + native/invasive/protected tags; unlock on capture

## P6
- [x] Menu, Jacqueline/Adam, quality, CC0 audio WAV, RU/EN, save export
- [x] 844×390 / 390×844 rotate gate
- [x] PWA manifest + icons (SW deferred per brief)

## Final
- Live: https://tntx84sr47-ops.github.io/trail-forge/game/
- Vitest 158 · Playwright phone+first-15 green · `docs/perf.json`
- Residual risk: device 60fps unmeasured; GLB packs lack baked clips; some Florida flora mapped from Quaternius generics; lizards/birds mostly procedural

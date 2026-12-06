# Owner next — serious proposals (UI / audio / gear / horse / graphics)

Updated 2026-12-05 after owner: UI junk vs top games + **sound/music at 1/100**.

## 1. UI / icons / chat / popups

**Shipped G158–G159:** Bag-only gear strip; panel-open clears play chrome; chat dock 3 lines; FPS `?perf=1`; painted gear placeholders.

**Still open:** full icon atlas for orbs/hotbar; PanelIds → Play/Bag/Map/Social shells; chat World/Party tabs.

## 2. Audio / music (was ~1/100)

**Root cause (not “missing bank”):** beds plan ~0.2 then ×0.5 on the bus; music pad `soundGain` 0.14; phrases then **30–60 s silence**; G6 stems ×0.45; quiet-hours soft-cap 0.25. The world whispered.

**Shipped G160 (presence pass):**
- Louder `ambiencePlan` beds; bus ×0.92; wildlife ×0.95
- Music pad gain 0.42; denser phrases (pause 8–20 s); higher mood LEVEL
- G6 stems ×0.78; default mix music/ambience up
- Quiet soft-cap 0.45; **Dash whoosh** (`horse-dash`)
- Canvas: [Audio teardown](https://cursor.com/canvas/store-8dc1f617-ce88-4ded-b69a-4204d2e99b56/26bd5f1b-4fec-40c6-a2a3-719b8d1f77d0)

**Serious next (in order):**
1. **G161 diegetic spots** — campfire crackle ≤12 m, village murmur ≤40 m, shore lap ≤20 m (teach place by ear).
2. **G162 telegraph language** — one sting per boss wind-up shape + craft-style hits (forge/sew/cook already have recipes; map styles).
3. **G163 mix panel** — Master / Music / World / SFX sliders (buses already exist) + audiolab presets.
4. **Recorded stems** — keep G6 WorldMusic path; replace thin procedural pads with 2–3 real stems per biome; procedural = offline fallback.
5. **Dialogue duck** — already partial (`musicDuck` / menuDuck); duck SFX under story cards harder so VO/text reads.

Target stack: Bed → Spot → Action → Score → UI (never invert).

## 3. Clothes + held tools

**Shipped G157:** shaped hand tools (axe/pick/…).  
**Shipped G161:** worn gear on adult hero body (`cloth_hat` / `hide_vest` / `hide_pants` / `leather_gloves` / `trail_boots` / `ranger_bag`) + more held props (wood/stone/rope/water_skin/…) + tool mesh clones for hero+Adam. Grade tint on buckles.

**Still:** off-hand lantern; finer cloth LODs; Jacqueline/Adam wardrobe gear sockets.

## 4. Horse as a living mount

**Shipped:** HP, saddlebag (8 slots / 40 kg), Dash→gallop, denser hoof (G159), Dash whoosh (G160).

**Shipped G162:** mounted jump (vy 8.6); **Сумка** sheet (put/take + weight meter); HP bar on mount chrome.

**Still:** hunger/stamina meters; Hardcore-only mount damage; pack vs saddlebag split; gallop animation blend polish.

## 5. Graphics → ArcheAge / Rust

**Shipped G157 budgets.** **Shipped G163 `ultra`:** menu + `?q=ultra`; grass fade 150 m; tree near 210 m; rain 2200; contactShadow flag; shadow span 96; auto governor still caps at `high`.

**Serious next:**
1. **Material pass** — PBR roughness/metal maps on cloth, iron tools, hide, bark.
2. **Village / camp LODs** — mid 40 m, impostors 80 m; hero/gear full to 25 m.
3. **Wetness + time-of-day** — rain darkens ground; golden/blue hour fog.
4. **Post** — mild ACES tonemap + local contrast (not bloom spam).

Studio charter: `docs/STUDIO.md` (investor mode).

## Free iPhone (no Apple $99)

Already a **PWA**: Safari → Share → **На экран «Домой»**. `manifest.webmanifest` + service worker. Plays full-screen without App Store. No paid developer account required to install *your own* web app this way.

## Suggested order (studio-driven)

1. Diegetic audio spots (fire / village / shore)  
2. PBR materials + village LODs  
3. Horse hunger/stamina + Hardcore mount damage  
4. Recorded music stems  
5. Off-hand lantern + Jac/Adam gear sockets 

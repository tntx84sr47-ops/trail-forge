# Owner next — serious proposals (UI / audio / gear / horse / graphics)

Updated 2026-12-05 after owner: UI junk vs top games + **sound/music at 1/100**.

## 1. UI / icons / chat / popups

**Shipped G158–G159:** Bag-only gear strip; panel-open clears play chrome; chat dock 3 lines; FPS `?perf=1`; painted gear placeholders.

**Shipped G169:** hotbar/orbs via `icon-atlas.ts` (painted gi, no emoji); PanelIds → bag/map/social/system shells (`data-shell`).  
**Shipped G172:** chat World/Party tabs.  
**Shipped G184:** dedicated `knife.svg` + `jump.svg` (orb jump uses jump).

## 2. Audio / music (was ~1/100)

**Root cause (not “missing bank”):** beds plan ~0.2 then ×0.5 on the bus; music pad `soundGain` 0.14; phrases then **30–60 s silence**; G6 stems ×0.45; quiet-hours soft-cap 0.25. The world whispered.

**Shipped G160 (presence pass):**
- Louder `ambiencePlan` beds; bus ×0.92; wildlife ×0.95
- Music pad gain 0.42; denser phrases (pause 8–20 s); higher mood LEVEL
- G6 stems ×0.78; default mix music/ambience up
- Quiet soft-cap 0.45; **Dash whoosh** (`horse-dash`)
- Canvas: [Audio teardown](https://cursor.com/canvas/store-8dc1f617-ce88-4ded-b69a-4204d2e99b56/26bd5f1b-4fec-40c6-a2a3-719b8d1f77d0)

**Shipped G164 diegetic spots:** `spotPlan` fire≤12 / village≤40 / shore≤20; `spot-fire|village|shore` on ambience bus; shore lifts water bed.

**Shipped G171:** Mix panel Master/Music/World/SFX + presets.  
**Shipped G173:** telegraph language — `tele-circle|cone|strip` stings on wind-up (with A3 voice when present).  
**Shipped G174:** stems scaffold + soft-load; failed themes → procedural pads.  
**Shipped G175:** dialogue duck — SFX ×0.22 under story/dialog/scenes.

**Serious next (in order):**
1. ~~Telegraph language~~ **G173**
2. ~~Mix panel~~ **G171**
3. ~~Recorded stems scaffold~~ **G174**
4. ~~Dialogue duck~~ **G175**
5. ~~Rooms / join path hardening~~ **G176**
6. ~~Seasonal / light anti-cheat~~ **G177**

Target stack: Bed → Spot → Action → Score → UI (never invert).

## 3. Clothes + held tools

**Shipped G157:** shaped hand tools (axe/pick/…).  
**Shipped G161:** worn gear on adult hero body (`cloth_hat` / `hide_vest` / `hide_pants` / `leather_gloves` / `trail_boots` / `ranger_bag`) + more held props (wood/stone/rope/water_skin/…) + tool mesh clones for hero+Adam. Grade tint on buckles.

**Shipped G178:** off-hand night lantern on adult hero (left fist; skips while rifle/gun out).  
**Shipped G179:** Jac stylized + Adam wearGear sockets (scaled meshes).  
**Shipped G188:** gear LOD — full ≤25 m, peel gloves/bag ≤60 m, far keeps vest+pants.

## 4. Horse as a living mount

**Shipped:** HP, saddlebag (8 slots / 40 kg), Dash→gallop, denser hoof (G159), Dash whoosh (G160).

**Shipped G162:** mounted jump (vy 8.6); **Сумка** sheet (put/take + weight meter); HP bar on mount chrome.

**Shipped G168:** hunger/stamina + Hardcore mount damage.  
**Shipped G183:** `hay` preferred horse feed (meat/fiber/hide/wood remain fallbacks).  
**Shipped G185:** trade_pack rejected from saddlebag; UI «Седельная сумка» ≠ market pack burden.  
**Shipped G187:** soft walk/trot/gallop leg blend + longer GLB gallop crossfade.

## 5. Graphics → ArcheAge / Rust

**Shipped G157 budgets.** **Shipped G163 `ultra`.** **Shipped G165 PBR.** **Shipped G166 LODs:** buildings full ≤40 m, mid silhouette ≤80 m, far box ≤160 m; draw max 28; `HERO_GEAR_FULL_DIST=25`.

**Shipped G167:** stronger gold + blue hour grade, fogMul, rain soak/dry + fog dew, wet darken 0.55 / roughness 0.42.

**Shipped G170:** mild local-contrast post (desktop medium+).  
**Shipped G182:** phone CSS `contrast()` fallback when ShaderPass is skipped.  
**Serious next:**
1. ~~Horse hunger/stamina + Hardcore mount damage~~ **G168**
2. ~~Post contrast~~ **G170** / phone **G182**
3. ~~**Normal maps**~~ **G186** — splat dirt always; rock/sand nors on high/ultra (`groundDetail≥2`).

Studio: `docs/STUDIO.md` · ChatGPT sync: `docs/STUDIO-CHATGPT-SYNC.md`.

## Free iPhone (no Apple $99)

Already a **PWA**: Safari → Share → **На экран «Домой»**. `manifest.webmanifest` + service worker. Plays full-screen without App Store. No paid developer account required to install *your own* web app this way.

## Suggested order (studio-driven)

1. ~~Phase B + C (G173–G189)~~ **DONE**  
2. ~~G190–G832~~ Phase D travel/audio/liveops + haul near-ready + living-mount feel + village/trade/craft phone chrome **DONE**  
3. **GX program** (owner): stop G micro; **GX1** release recovery + QA panel → GX2 mobile UX → GX3 first hour → GX4–GX8

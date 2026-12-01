# Wild Trail / Trail Frontier

## New client (Trail Frontier)

Free-world third-person client under **`client/`** (Vite + three.js). Shared rules in `shared/` + `data/*.json`. Live Pages build: **https://tntx84sr47-ops.github.io/trail-forge/game/**

```bash
cd client && npm install && npm run dev   # :4851
npm test                                  # vitest shared (≥60)
npx playwright test                       # phone + first-15-min (needs :4851)
```

Checklist + evidence: `docs/TASKS.md`, shots in `docs/shots/`, perf in `docs/perf.json`.
Owner phone pass (5×1 min): `docs/OWNER_QA.md`. Porting table: `docs/PORTING.md`.
Legacy hub: `/legacy/` («Вышка отлова», «Питомцы/Адам»). Root build (`npm run dev` → :3847) remains the old tower.

---

# Wild Trail (legacy)

A 90-second live-capture duel: climb the tower, track animals through the scope, and outscore your rival. Wind, dart drop, breath control, and licensed catch targets all matter.

This build keeps the original Three.js game and upgrades graphics, animation, and atmosphere.

## Maps

**Moontrail Preserve** is the featured fictional sanctuary (not Dania Beach): Mirror Lake, Mistpine Ridge, Amber Meadows, Wolfcut Gorge, Silverfen Marsh, Stag Crown Ruins. Pick it under **Locations**.

## Play

```bash
npm install
npm run dev
```

Open the local URL Vite prints (port **3847**).


## Trailstead & Trail Science

On **Moontrail**, open **Усадьба / Homestead** from the menu:

1. Claim a plot, gather (`G` in-world or the Gather button), craft tent / cabin.
2. **Наука / Science** tab — ranger workbench I–III, four tech branches (Capture / Camp / Pets / Field), currencies: shards · pages · tomes.
3. **Чертежи / Blueprints** — research capture samples at the research table for scrap.
4. **Открытия / Discoveries** — field journal stamps that gate some tech nodes.

Wipe resets the homestead and science season.

## Living Moontrail

Animated water, aquatic gather, timed **Keeper**-configurable events, and natives (trade / raid / hire). See `maps/moontrail/LIVING_WORLD.md`.

## Gear · Horses · Frontier (ArcheAge × Rust)

On Moontrail homestead tabs:

1. **Снаряжение / Gear** — Rust-like armor slots, vitals, hotbar crafts, combat mitigation.
2. **Лошади / Horses** — wild herds, lasso capture, husbandry / riding, mount WASD, homestead labor, meat.
3. **Рубеж / Frontier** — labor points (LT), farm beds, trade packs to POIs (`T` to deliver), plot ward with upkeep.

See `maps/moontrail/GEAR_COMBAT.md`, `HORSES.md`, `FRONTIER.md`.

## Map picker + Shared World (multiplayer)

The home menu has a **map picker** (Dania Beach / Moontrail) and a **Game on this map** block: Catch, Homestead, Pets, Adam and **Shared World**.

**Shared World** is an online build-from-zero mode (no weapons, no damage), separate from the single-player Homestead tabs (Рубеж/Frontier):
gather wood/stone/fiber → 🧭 Survey picks the best spots → plant a Camp banner (claims territory) → build foundation/walls/door/roof/chest/workbench/campfire → upgrade the banner → clans (5-letter code), gifts, quick chat → banners can be captured while their owners are online.
Each map has its own persistent world (`/coop-ws?map=dania|moontrail`). `npm run dev` starts the game and the world together; for phones on the same Wi-Fi open `http://<computer IP>:3847`. Production: `npm run build && npm run host`.

Server env: `COOP_PVP=0` (peaceful), `COOP_CONTEST_SECONDS` (90), `COOP_SHIELD_SECONDS` (600), `COOP_RESPAWN` (90), `COOP_START_RES` (0), `COOP_SAVE` (world file, default `server/data/coop.json`; other maps get `-<map>` suffix).
Files: `public/coop/shared.js` (rules; `COOPSHARED.EXCL` lists water/no-build zones per map — keep in sync with `maps/moontrail/living-world.js`), `public/coop/coop.js|css` (client), `server/coop.js`, `server/standalone.js`.

## Languages
Only **Russian and English**. Leftover Russian UI text outside the I18N tables is translated by a small RU→EN layer at the end of `index.html` (`window.__xlTranslate`).

## Also in this build
Jacqueline NPC/portrait (cast on the left leg), NPC faces now point where they walk, narrow-phone HUD layout, local three.js in `public/vendor/` (no CDN), friendly message when WebGL is missing.

## Testing note
`scripts/test-*.mjs` expect Chrome at `/usr/bin/google-chrome-stable` with `--disable-gpu`; on machines without a GPU use a wrapper that enables software WebGL.

## Handoff for another AI

Self-contained pack: folder **`handoff/`** (start with `handoff/00-START-HERE.md`).
Also `maps/moontrail/HANDOFF.md`.

## Tests

```bash
npm test
```

## Controls

**Desktop**
- Mouse — look / aim
- Right mouse / `E` / `Q` — scope
- Left mouse / `Space` — fire dart
- Wheel / `+` `-` — zoom
- `Shift` — hold breath
- `R` — reload
- `P` — pause
- `Tab` — inventory / gear
- `T` — deliver trade pack (near POI, when carrying)
- `WASD` — move / ride mounted horse

**Mobile**
- Swipe — look
- Hold — aim through the scope, release to fire a dart
- On-screen zoom and fire buttons

## What was improved

- Richer sky (layered clouds, horizon bloom, stronger sun glow)
- Directional wind on grass and foliage
- Ambient pollen / dust motes by weather
- Soft sprite impact puffs that drift with wind
- Camera breathing bob and wind-affected sway
- Filmic tone mapping and sharper shadows on high graphics
- UI motion (menu fade-in, Catch button pulse, topo drift, atmosphere overlays)
- Local-friendly GamePix SDK stub so the game runs offline

## Home map

The default location is **Dania Beach** centered on **1464 W Dixie Highway, Dania Beach, FL 33004**. The ground uses real satellite imagery blended with OpenStreetMap streets (±800 m around the address). The capture tower sits on the home pin.

## Locations & animals

Pine Forest, Autumn Taiga, African Savanna, Winter Pass — with deer, elk, boar, wolf, bear, zebra, lion, and more.

## Notes

Settings include graphics quality (High / Low), blood FX, sound, and language. Progress (cups, coins, arsenal) is stored in `localStorage`.


## Play modes

- **Family** — photo capture, no blood, soft rival, family profiles
- **Classic** — live capture duel (tag / tranquilize framing)
- **Hardcore** — funny hardcore for two (wild wind, sneaky scope, cheeky rival)

Quests, album collections, and seasonal menu atmosphere included.


## Adam mode (toddler)

For Adam (~20 months): big-touch mini-games — tap animals, pop bubbles, finger paint. Hold the corner **hold** button to exit back to parents.

## Map beauty & NPCs

Dania Beach yard gets palms, fence, mailbox, street lamps, picnic table, lawn and flowers. Walking family/neighbor NPCs and birds animate around the tower; the satellite ground gets a warmer Florida grade.

## MMORPG-style HUD

During capture runs and yard pet training the HUD adds party frames, a target frame, quest tracker, minimap, XP bar, nameplates and an ability-style hotbar (keys 1–5 in pet training).

## UX notes

The home menu groups Catch, family shortcuts (Adam / Pets), and a compact nav grid. HUD mission text wraps on small screens; touch targets stay large. Language strings cover the new family buttons.

## Pets training (on the map)

Pet training runs **in the Dania Beach yard from the capture tower**, not as menu toys.

- **Couple** — Come / Sit / Fetch / Free from the tower; better score when the dog faces you and is in view; partner-turn handoff
- **Jacqueline (~9)** — call Luna, feed at the picnic table, pet
- **Teens** — command combos on the dog in the yard
- **Little kids** — big Come / Pet buttons with the puppy in the yard

XP per age lane stays in local save.

## Trailstead (family “Rust” loop)

On **Moontrail**, open **Homestead / Усадьба**:
1. Claim a plot (start nearly empty).
2. Gather resources (button or **G** in-round).
3. Craft campfire → tent → cabin, stash, pet treats.
4. Capture animals for hide/bait; level skills; feed pets.
5. **Start over** wipes the homestead.

## Tests

```bash
npm test
```

Runs static checks + Puppeteer smoke (map picker, height zones, landmarks, capture HUD). Dev server must be on port **3847**.

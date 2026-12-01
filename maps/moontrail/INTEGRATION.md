# Integrate Moontrail into Wild Trail

**Do not rebuild the game.** This package is a drop-in map for the existing `index.html` + Vite app.

## Files

```
maps/moontrail/
  DESIGN.md          — fantasy & zone bible
  INTEGRATION.md     — this file
  map.json           — data + ready MAPS[] fields
  height.js          — moontrailHraw / moontrailZone
  life.js            — landmarks + ambient motion
  generate_ground.py — regenerates ground JPEG
  ground-meta.json   — UV contract
public/maps/
  moontrail-ground.jpg
```

## 1. Copy asset

Ensure `public/maps/moontrail-ground.jpg` is served (already in repo). UV contract matches Dania realMap:

`u = (x+800)/1600`, `v = (-z+800)/1600` after `PlaneGeometry` `rotateX(-PI/2)`.

## 2. Add MAPS entry

Insert **before or after** `dania` (recommend after dania, or replace default if product wants fantasy home).

Use object in `map.json` → `wildTrailMapEntry`. Hex colors there are decimals (JS number form).

Example shape (already filled in JSON):

```js
{id:'moontrail', name:'Moontrail Preserve', need:0,
 desc:'A living catch sanctuary — Mirror Lake, Mistpine Ridge, Amber Meadows, Wolfcut Gorge.',
 sky:0x68a06a /* see map.json */, fog:[100,580], ...
 realMap:'/maps/moontrail-ground.jpg',
 animals:{deer:.34,boar:.28,wolf:.22,moose:.16}, ...}
```

Safer: **read `wildTrailMapEntry` from `map.json` at build/patch time** and stringify into `MAPS`.

## 3. i18n (RU/EN/ES/TR)

Add keys (names from `map.json` → `name` / `tagline`):

- `map.moontrail`
- `map.moontrail.d`

## 4. Height override

In `Hraw` (or immediately inside `H`):

```js
function Hraw(x,z){
  if(M && M.id==='moontrail' && window.MoontrailHeight)
    return window.MoontrailHeight.moontrailHraw(x,z);
  // existing noise…
}
```

Load script once (Vite public or inline):

```html
<script src="/maps/../ wait — serve from /moontrail/height.js OR bundle">
```

Practical options:

- Copy `height.js` into a `<script>` before game code, **or**
- `public/moontrail/height.js` + `<script src="/moontrail/height.js">`, **or**
- Paste `moontrailHraw` into `index.html` near `Hraw`.

## 5. Weather pool

```js
POOLS.moontrail = {clear:.35,fog:.28,rain:.2,storm:.1,frost:.07};
```

(from `map.json` → `weatherPool`)

## 6. Living landmarks

After `buildYardDecor` / `buildMapNpcs` in `buildWorld`:

```js
if(map.id==='moontrail' && window.MoontrailLife){
  try{ MoontrailLife.buildMoontrailLife(world,rng,SH); }catch(e){ reportErr('Moontrail',e); }
}
```

In the main `upd` loop next to `updMapNpcs`:

```js
if(window.MoontrailLife) MoontrailLife.updMoontrailLife(dt);
```

On `disposeWorld` / `clearMapLife`, also call `MoontrailLife.clearMoontrailLife()`.

## 7. Optional upgrades (worth doing)

1. **Zone-aware spawns** — use `MoontrailHeight.moontrailZone(x,z)` + `map.json` `spawnRules`.
2. **MMO tracker POIs** — feed `pois[]` into existing quest tracker / minimap dots.
3. **NPC lines** — show `npcs[].line[LANG]` when player aims near NPC (nameplates already exist).
4. **Quests** — append `questsHooks` into the family quest list.
5. **Disable Florida-only yard props** on moontrail (palm / mailbox) if they fight the fantasy — gate `buildYardDecor` with `map.id!=='moontrail'` or add a `map.yard:'ranger'` flag.

## 8. Default map choice

Product call:

- Keep `dania` as home **or**
- `save.map='moontrail'` for new players who want the fantasy sanctuary.

Do **not** delete Dania unless the owner asks.

## 9. Regenerate ground art

```bash
python3 maps/moontrail/generate_ground.py
```

## 10. Smoke test

1. Select Moontrail in location list (or force `save.map='moontrail'`).
2. Confirm ground texture loads (lake south of tower, meadows east).
3. Confirm terrain dips at lake / rises at mistpine / trenches at gorge.
4. Confirm cabin, arch, blind, bridge, shrine, flag visible.
5. Confirm animals still spawn; menu still says **Отлов / Catch**.

## Out of scope for this package

- Rewriting combat / dart code
- Replacing Dania files
- Auth, database, new engine

This is **map content + hooks only**.

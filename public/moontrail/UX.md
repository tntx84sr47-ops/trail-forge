# Moontrail UX / UI

Shipped in `index.html` (not a separate app).

## Map select (`#maps`)

- Moontrail is **featured** at the top of Locations.
- Hero card: atlas thumbnail, gold **Featured sanctuary** badge, zone chips (Lake / Ridge / Meadows / Gorge / Marsh / Ruins), orange **Choose**.
- Mobile: thumbnail full-width, CTA full-width (`@media max-width 720px`).

## Entering a round

- **Zone toast** (center): map title + “Living catch sanctuary” + chip *ENTER THE SANCTUARY*.
- **Compass chip** (`#mtCompass`, top-right): live sub-zone name + nearest POI while you look around.
- Combat log notes zone changes (`Zone: Mirror Lake`).

## Minimap

- Wider scale for the sanctuary.
- Soft zone washes + Old Watchroad ring + gold POI dots.
- Animals visible farther than on Dania.

## HUD language

All Moontrail-facing strings use **capture / отлов**, not hunt.

## Integration touchpoints

| Piece | Where |
|-------|--------|
| Featured card CSS | `/* === Moontrail map UX === */` |
| Compass DOM | `#mtCompass` |
| Zone tick | `moontrailZoneTick()` in `mmoTick` |
| Landmarks | `MoontrailLife.buildMoontrailLife` (no Florida yard on this map) |
| Height | `Hraw` → `MoontrailHeight.moontrailHraw` |

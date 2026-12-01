# Moontrail Preserve — design bible

**Fictional** catch sanctuary for Wild Trail. Not Dania Beach. Built so another AI can wire it into the existing Three.js game without redesigning the fantasy.

## Fantasy

A protected valley where rangers run **live capture** (дротики / отлов), not hunts. The player starts on **Lodge Cliff** above **Mirror Lake**. Roads, NPCs, herds and landmarks make the place feel like a small MMO zone (think: readable landmarks, named sub-areas, routes that teach the map).

## Scale

Same as current game: **±800 m**, tower at `(0,0)`, ground plane 1600×1600.

## Zones (read left → right like an MMO map)

| Zone | Center | Feel | Fauna bias |
|------|--------|------|------------|
| Lodge Cliff | 0, 0 | Safe hub, tower, cabin, flag | none (safe) |
| Mirror Lake | 0, 90 | Calm water bowl, dock, herons | deer, moose |
| Mistpine Ridge | 0, −320 | Tall mixed pines, fog, shrine | deer, moose, wolf |
| Amber Meadows | 320, 50 | Open gold fields, long darts | boar, deer |
| Wolfcut Gorge | −340, 20 | Echo canyon, rope bridge | wolf |
| Silverfen Marsh | 300, 300 | Rare dusk moose, fireflies | moose, deer |
| Stag Crown Ruins | 280, −210 | Quest landmark, arch, totem | deer |

## Circulation

- **Old Watchroad** — ring ~210 m, teaches the whole preserve.
- **Moonriver** — mistpine → lake channel (visual + height cut).
- Spur paths from lodge to each major POI (encoded in `map.json` + painted on ground texture).

## Living feel (MMO bar)

1. **Named POIs** with icons for minimap / MMO tracker.
2. **Authored NPCs** with lines about capture (not kill) and zone tips.
3. **Herd schedules** (morning lake drink, afternoon meadow graze, dusk gorge / marsh).
4. **Ambient events** (fog bank, howl, eagle pass).
5. **Landmark props** that move slightly (flag, mill) so the world is not static.

## Visual direction

- Ground: stylized painted atlas (`moontrail-ground.jpg`), not satellite Earth.
- Height: authored bowls / ridges / canyon (`height.js`) — more intentional than pure noise.
- Palette: teal lake, deep pine greens, amber meadows, cool stone ruins.
- Weather pool: clear / fog / rain / storm / frost — fog-heavy to sell Mistpine.

## Tone vs Dania

| Dania Beach | Moontrail |
|-------------|-----------|
| Real home address | Invented preserve |
| Flat satellite yard | Sculpted fantasy terrain |
| Family Florida props | Ranger lodge + ruins + marsh blind |
| “Our street” fantasy | “Our sanctuary” fantasy |

## Capture theme

All copy in `map.json` uses catch / license / dart language. Quests ask to **catch**, never bag or kill.

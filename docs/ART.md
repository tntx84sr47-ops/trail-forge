# Trail Frontier — art direction (G)

Style target: stylized low-poly close to **Valheim / Sea of Thieves-lite / ArcheAge low** — juicy but soft color, warm light, dense vegetation, atmospheric haze, readable silhouettes. Never grey mush or brown dirt fields.

## Palette — Moontrail meadow / forest

| Role | Hex | Use |
|---|---|---|
| Sky zenith | `#5AA0E8` | Day sky top |
| Sky horizon | `#E8F0D8` | Soft green haze |
| Fog / air | `#D2E4C8` | Exponential fog tint |
| Meadow grass | `#58A040` → `#C4D898` | Blade instances + terrain tint |
| Deep leaf | `#3D7A38` | Bushes / understory |
| Crown bright | `#45C858` / `#58D068` | Readable tree silhouettes |
| Trunk | `#6A4A34` | Bark |
| Warm sun | `#FFF0C8` | Directional key |
| Sunset fill | `#FFC090` / `#E09060` | Late-day grade |
| Water shallow | `#2F88A0` | Lake surface |
| Water deep | `#0A3040` | Depth disc |
| Foam / cloud | `#E8F6F8` / `#F2F6FA` | Shore + billboards |
| Fire | `#FFA028` | Campfire glow |

## Palette — Florida wet prairie

| Role | Hex | Use |
|---|---|---|
| Palm crown | `#52C862` / `#68D870` | Spherical canopies |
| Grass | `#72C050` | Warmer blades |
| Water | `#3AB0C8` | Brighter shallows |
| Sand fringe | Poly Haven sand map | y < ~6.8 |

## Light rules

1. **ACESFilmic** tone map + **sRGB** output; exposure ~1.12 (low) / 1.16 (med) / 1.20 (high).
2. **HemisphereLight** sky `#B8D8FF` / ground `#6E8A48` — bounce greens into the frame.
3. **Warm DirectionalLight** with **PCF** soft-filtered shadows (Three r16x+); one tight cascade (~±28 m) locked to the player.
4. **SSAO** only on high (desktop); bloom subtle for fire/sun.
5. **FogExp2** colored like the sky horizon — haze, not grey soup.
6. Sky gradient + sun disc + soft cloud billboards; sunset shifts hemi/fog toward peach.

## Density & scale

| Element | Low | Medium | High |
|---|---|---|---|
| Grass blades | ~10k | ~28k | ~85k near player |
| Undergrowth bushes | 60 | 180 | 420 |
| Flowers | 80 | 320 | 900 |
| Reeds | 180 | 400 | 700 |
| GLB forest | off | off | on (Quaternius) |
| Shadows | off | PCF | PCF + AO |
| Terrain segs | 80 | 120 | 180 |

- Hero-relative grass bias (~65% in play ring).
- Trees: 4–6 crown variants via scale/yaw/tint; understory bushes + fallen logs.
- Characters: soft **blob shadows** under feet (no cubes/cones as people).
- Draw-call budget ≤ **150** via instancing + LOD.

## Camera (G7)

- Third person, FOV **60**, boom distance **5.5 m**, framing puts the hero in the **lower third**.
- Smooth follow; collision pull-out vs trunks/terrain/builds.

## Terrain (G2)

Four-layer splat (grass / dirt / rock / sand) with Poly Haven 1k albedo+normals. Grass dominates; dirt only on trails and worn pads; rock by slope; sand at water. Vertex micro-noise softens transitions.

## Water (G4)

Depth tint, shore foam, lily pads, physical material with clearcoat for sky Fresnel read. Reeds in shore beds.

## Quality bar

Low must stay **green and warm** — fewer blades/bushes/shadows, not desaturated. If a frame reads grey/brown, fix light/palette before shipping.

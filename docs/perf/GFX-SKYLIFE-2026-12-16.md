# GFX-SKYLIFE — life in the sky (LIVEOPS, 2026-12-16)

**S1 skeins.** Every 80 s of play there is a chance that a skein crosses the sky: by day only, in clear air (none in rain, storm or fog). The chance is ~0.32 per slot at the edges of the day (morning / evening), half that around noon, and ×1.5 in the wet season (migration).
- 7–25 birds (Low ≤11, Medium ≤17), 42–78 m up, passing 45–190 m to the side of where you stood when the slot began, at 13 m/s.
- Formation: a V with alternating arms (72 %), or an echelon line of cranes (28 %, slower wing beat).
- Wings beat in a wave that runs back down the formation, with now-and-then glides; the formation breathes (spacing ±5 %) and every bird wobbles a little.
- The skein fades in and out over the last 90 m of its 660 m path and goes paler with distance (haze).
- Each bird is a flat 11-triangle silhouette (long neck, two-part wings that bend), ×2 size, so it reads on a phone at 150 m.

**S2 murmuration.** In the last sunset light (tod 0.655–0.749; sunset is 0.75 and the sky turns to night right after), in clear air (half in fog), a cloud of starlings (Medium 160, High 300, Ultra 420, none on Low) swirls 150–230 m out toward the setting sun (±50°), 20–34 m up.
- Shape: a unit ball, stretched and flattened into a sheet that turns, with two layers of travelling sine folds on top, and the whole cloud drifting. All of it in the vertex shader.
- From tod 0.716 the birds pour down a few at a time into the land (settle), and the cloud tightens.

| | |
|---|---|
| draws | ≤ +2, only while something flies: skein 1 instanced mesh (≤25 × 11 tris); murmuration 1 Points. Measured +1 each (173→174, 159→160 …) |
| lights / shadows | 0 / none |
| CPU | uniforms per frame; a plan once per 80 s slot (≤25 attribute writes); one place per evening |
| off | `?skylife=0`; any exception → layer off (console `[skylife] disabled`) |
| QA | `window.__tfSkylife.stats` {skein, skeinS, murm, murmK, settle, slot}; `window.__tfSkylife.force({heading, offset, s, alt?, count?, kind?})` puts a skein in the sky now |

Hooks: 3 lines `// ==== LIVEOPS ==== GFX-SKYLIFE` in `client/src/main.ts`. No sound (the owner's rule: new sounds must be realistic; none added).

## Shots (iPhone UA, `?gpu=1`, world 1, same frame: skylife hidden / shown)
- `docs/shots/liveops-skylife-skein-{off,on}-956x440.png` — morning (tod 0.3), a forced V of 19 geese passing 150 m ahead, 55 m up.
- `docs/shots/liveops-skylife-murmuration-{off,on}-956x440.png` — tod 0.70, the cloud folding against the sunset.
- `docs/shots/liveops-skylife-murmuration-settle-on-956x440.png` — tod 0.735, the flock pouring down toward the horizon.

What I saw in those shots: the skein reads as a V of small dark birds (about 10 px each). The murmuration is a clear folding cloud of specks against the sunset. In the settle phase it is a small low smudge. Not checked on a real iPhone.

## Tests
`tests/liveops-skylife.test.ts` (7): day / weather / season chance, deterministic bounded plans that finish inside their slot, formation slots, leader path and fade, the murmuration window and settle, its place toward the sunset, the budget, `?skylife=0` and wiring.

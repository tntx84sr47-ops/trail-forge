# GFX-DEWWEBS — dew-covered orb spider webs at dawn (LIVEOPS, 2026-12-17)

**What you see:** at sunrise, look toward the low sun across a meadow. Round silvery discs, the dew-laden orb webs, hang in the tall grass. Up close, each one shows its radials, the capture spiral, the hub, the frame and the anchor threads, beaded with dew, and a few beads flash the sun at you as you move.
- They also show in the pre-dawn twilight, again in the evening dew, in fog and for a while after rain.
- On a dry midday only a faint silk glint is left. There are none at night, and a storm tears them.
- Seen edge-on, a web nearly vanishes, as a real one does.

| | |
|---|---|
| Files | `client/src/render/dewwebs-model.ts` (rules, pure), `client/src/render/dewwebs.ts` (one instanced mesh), 3 `LIVEOPS` lines in `main.ts` |
| Cost | 1 draw (≤48 instanced quads within 22 m, the nearest first), 0 lights, 0 textures. Additive, depth-tested, no depth write. Placement is recomputed only after the camera moves 2 m. |
| Where | The v2 world only (`cragEnv`): play area, off roads, rivers, villages and the lake bowl, not in deep woods (density ≤ 0.7), not on slopes, not in other lanes' keep circles. One web per 4.5 m world cell at most (55 % of the cells); the same web stays in the same place. |
| Size | 25–40 cm across, centre 0.45–0.85 m above the ground, within ±15° of vertical, random yaw. The first version at 0.3–0.6 m was hidden by the grass tufts. |
| Dew `dewK` | 1 from the twilight to 1.5 h after sunrise, fading by 3 h. Dry day 0.16. Evening dew 0.55 from ~1.5 h before sunset. Fog ≥ 0.95, rain ≥ 0.75, storm 0. After rain the wetness halves every 1.5 game hours. |
| Light `glintK` | Forward scatter, `0.22 + up·(0.18 + 1.6·fwd²)`: toward a low sun ≈ 2, sun at your back ≈ 0.4. Sun colour warm when low, white when high, dimmed under cloud. Grey days lift the even sky light (fog ×1.7). |
| Energy | Threads and beads are drawn ~1 px wide but weighted by their true width (≈0.03 web radii), so a far web averages into a soft silver disc instead of a white blob (seen in the first shot). |
| Off | `?dewwebs=0`; Low quality; battery saver. `window.__tfDewwebs` = {stats, force(k\|null)}. |

Shots (956×440, swiftshader): `docs/shots/liveops-dewwebs-dawn.png` (toward the rising sun), `-close.png` (one web at 1.2 m), `-noon.png` (faint), `-fog.png`.
Tests: `tests/liveops-dewwebs.test.ts` (6).

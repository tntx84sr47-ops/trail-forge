# GFX-SHADOW-KEEP: the iPhone keeps its sun shadows (2026-12-13, LIVEOPS)

## What the iPhone did
- A phone never runs the composer (`main.ts`: `wantBloomStack` / `wantContrast` are false on `mobileUa`). So the draw
  governor (`render/quality.ts DrawGovernor`, which skips composer frames) is always active on a phone.
- On High at the home camp the frame is ~150–200 calls, about 55 of them in the shadow pass. After 600 ms over 146 calls,
  the governor switches **every** shadow off, recompiles every material (a hitch), and keeps them off until the quality
  tier changes.
- Measured on the iPhone path (`?gpu=1` + iPhone user agent), sampling every 1.5 s:
  `S111 S132 S140 S141 S152 -93`. The shadows were gone ~8 s after arriving, and the camp was drawn flat.
- With a desktop user agent this never happens: the composer is on, so the governor is skipped.

## What it does now (`client/src/render/shadow-keep.ts`, 4 marked LIVEOPS lines in `main.ts`)
1. **Caster trim, one level per 150 ms over the cap** (all three fit inside the governor's 600 ms):
   - level 1: resource nodes, rocks, ground cover, small props, and NPCs/animals beyond 30 m stop casting;
   - level 2: also NPCs/animals beyond 15 m and buildings beyond 40 m;
   - level 3: only the family, trees, the tent and buildings within 25 m cast.

   `castShadow` changes need no recompile. A level is given back only when the calls it saved fit under the cap with a
   margin, so it does not flicker.
2. **Hold.** Without shadows the camp main pass alone is ~140 calls, so even level 3 cannot get under 146. Here the frame
   time decides, as AutoQuality does: at the top level, with ≥ 1 s observed and a mean frame time ≤ 18 ms (≈ 55 fps),
   the governor is shown the cap instead of the real count. The shadows stay, and the fauna is not thinned. On a slow
   device the frame time is over 18 ms and the governor acts exactly as before.
- `?shadowkeep=0` gives the old behaviour.
- `?shadowkeep=hold` fakes fast frames, for SwiftShader shots only; SwiftShader runs at 300+ ms per frame.
- `window.__tfShadowKeep` shows `{ level, off, held, frameMs }`.

## Measured (iPhone path, camp, High, SwiftShader counts)

| | calls | shadows |
|---|---|---|
| old (governor) | 199 → 141 | **off after ~1–8 s, for the session** |
| shadow-keep, slow device (SwiftShader timing) | 162 → 141 | off: the governor still decides, as intended |
| shadow-keep, fast device (`hold`) | 197 → **171** | **on**: 70 casters trimmed, shadow pass ~30 calls instead of ~58 |

**What the shadows add, measured on one frame.** Both renders come from the same scene state in one JS task, with the sun's
`castShadow` on and then off, at 3:00 pm with the camera facing the camp:
- 2.4–3.8 % of pixels change by more than 12/255;
- the fir tree and the characters cast onto the grass and soil, and the grass shades itself;
- shots: `docs/shots/liveops-shadow-keep-camp-{off,on}-956x440.png` (viewed).

It is grounding and depth, not a different picture.

**Not verified on a real iPhone.** The 18 ms threshold and the real frame time with ~170 calls must be checked by the owner
(`?bench=1` in Safari, after the deploy). If a phone turns out to be slow, it simply falls back to the old behaviour.

## Tests
- `tests/liveops-shadow-keep.test.ts` (7): categories, the keep table, level timing within 600 ms, no flicker, hold only
  when fast and ≥ 1 s observed, graph apply and restore, main.ts wiring.
- e2e green: `t29-smoke`, `lead-shadow-near`, `lead-g3-perf-budget`.
- `world-w10-draw-budget` High is still red, as before this change (see W10-HIGH-DRAWS-2026-12-13.md).

## OSS
- three.js `CSMShadowNode` / `examples/jsm/csm` (MIT): READ. Cascades would make near shadows crisper at the same map
  size, but they add a pass per cascade (more calls), which is the opposite of what the phone needs now.
- pmndrs `postprocessing` (Zlib): READ, for contact-shadow style AO. It needs a composer, which the phone does not run.

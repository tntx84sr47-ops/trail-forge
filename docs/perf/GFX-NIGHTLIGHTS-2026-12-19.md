# GFX-NIGHTLIGHTS — fires and lanterns in the wet night (LIVEOPS, 2026-12-19)

**What the player sees:** on a rainy night the rain round the camp fire, a campfire or a furnace catches its warm light
as short bright streaks, and so does the rain round anyone carrying a lantern. A hero walking through the night with
a lantern now carries a small glowing ring of rain with them. On wet ground each fire and lantern also leaves a warm
streak toward the viewer, as the lit windows already do (GFX-WETGLINT).

**How:**
- `client/src/render/nightlights-model.ts` (pure):
  - Numbers: `NL`.
  - `darkK(day)`: the lights count only in the dark.
  - `firesOf(state)`: the camp, `campfire` / `furnace` builds and the lit story lantern. This is the same set as the
    Murk's `lightSources` in shared/combat/mobs.ts, which is read-only here.
  - `fireLight`: turns a fire into an omni light at its own height over the ground.
  - `nearest`: keeps the lights within 50 m, at most 48.
- `client/src/render/nightlights.ts`:
  - Every 2 s it reads the fires and finds the `tool:lantern` objects in the scene (the lantern in any figure's hand).
  - Every frame it follows the lanterns' glass and publishes `points()` / `lit()`. A new array is published only when
    a light moved.
  - It draws nothing itself.
- `wetglint.ts` and `litrain.ts` (both mine) take an optional `lights` argument.
  - Their instances carry a new per-instance `aK`: 0 means a window, a value above 0 means an omni light of that
    strength.
  - Omni lights face every direction: no wall side for the glint, and the lit drops sit in a ring round the light
    rather than in front of a pane.
  - Same meshes, same single draw each.
- `client/src/main.ts`:
  - 3 lines `// ==== LIVEOPS ==== GFX-NIGHTLIGHTS` before GFX-WETGLINT.
  - The GFX-WETGLINT and GFX-LITRAIN update lines now pass `nightLights`.

**Cost:** 0 new draws. A ring of 44 drops and 1 glint per light, inside the existing instanced draws. Per frame it
does one bbox per carried lantern near the camera (typically 1–3). It is off by day, on Low and battery saver (through
the two effects), and with `?nightlights=0`. Debug: `__tfNightlights.stats`.

**Shots (seen, SwiftShader, the camp at night in rain):**
- `docs/shots/gfx-nightlights-night-ab.png`: top `?nightlights=0`, bottom on. Warm streaks in the rain round the camp
  fire and round the lantern carrier on the left. In the off shot the rain there is the plain grey rain.
  - The forest round the camp differs between the two loads; the camp itself is the same.
- `docs/shots/gfx-nightlights-956.png`: 956×440, on (DPR 2, scaled).
  - The probe found 1 fire and 1 carried lantern: 2 lights, 88 drops, 2 glints.

**Honest notes:**
- At this camera the ground glint of the camp fire sits behind its own flames and grass. The streak reads better from
  farther away and on bare ground. I did not take a separate shot of it.
- Village centres (r16 in `lightSources`) are not added: they are areas, not a lamp. The lamp posts in builds.ts are
  instanced in another lane and cannot be found from the scene.

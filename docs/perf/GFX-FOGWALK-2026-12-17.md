# GFX-FOGWALK — fog you walk through (LIVEOPS, 2026-12-17)

**What you see:** in fog, soft pale billows stand and drift across the ground round you, 4–40 m away and 3–8 m tall. Near ones pass between you and the land, far ones swallow the plain, so the eye reads depth in the fog.
- They drift downwind and never pop in: they wrap in a box round the camera and fade before its edge.
- They never become a wall on the screen: each one fades out before the camera reaches it.
- On a calm clear dawn (GFX-FOGSKY's mist) they are thinner and lower.
- Also in this stage: GFX-NIGHTCLOUDS is hidden under the fog veil. In the GFX-FOGSKY night shot it showed through faintly; now the night fog sky is even.

| | |
|---|---|
| Files | `client/src/render/fogwalk-model.ts` (rules, pure), `client/src/render/fogwalk.ts` (one instanced mesh), 3 `LIVEOPS` lines in `main.ts`; `fogsky.ts` (mine) hides `nightclouds` when fog > 0.3. GFX-MIST and the scene fog density are not touched. |
| Billows | 56 on High, 36 on Medium, none on Low or with the battery saver. Fixed base places in an 84 m box wrapped round the camera, drifting east (and a little north) at 0.25–2.6 m/s with the wind. Fade: 0 within 3.5 m, full from 9 m, gone by 40 m. Size 10–24 × 3–8 m (×0.4 tall in mist). Peak opacity 0.6 in fog, 0.26 in mist. |
| Shader | A camera-facing quad (about the vertical), foot slightly under the ground. A soft ellipse eaten by 3-octave value noise drifting with time. Colour = scene fog colour, brighter toward a low sun. Converted with `colorspace_fragment`. A billow out of reach is collapsed in the vertex shader, so it costs no pixels. |
| Cost | 1 draw only in fog or mist; ≤56 heightAt calls per frame; 0 lights, 0 textures. Overdraw is bounded by the near fade (none within 3.5 m). |
| Off | `?fogwalk=0`. `window.__tfFogwalk` = {stats (shown), force({fog, mist}\|null)}. |

Shots (956×440, swiftshader):
- `liveops-fogwalk-noon.png` and `-noon-off.png` (`?fogwalk=0`, the same view): the far plain hazed by billows vs clear.
- `-dawn.png` (fog toward the low sun: pale billows between the family and the horizon).
- `-mist.png` (calm clear dawn: a light haze on the far plain only).
- `-night.png` (the night fog sky now even, no cloud deck showing through).

At noon the effect is moderate. The billows haze the far plain but cannot hide the land as a denser scene fog would (WORLD/LEAD suggestion in GFX-FOGSKY).

Tests: `tests/liveops-fogwalk.test.ts` (5).

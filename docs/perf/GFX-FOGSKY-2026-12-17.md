# GFX-FOGSKY — a foggy sky in fog (LIVEOPS, 2026-12-17)

**What you see:** before this, fog weather left the painted sky as it was: a vivid pink dawn or a blue sky with clouds over a fogged land (`docs/shots/liveops-fogsky-before.png`). Now in fog the sky is the fog:
- It is bright grey-white, densest at the horizon, where the land fades into it without a line. Overhead it is nearly opaque.
- The sun is a pale silver coin in a white glow, a sun you could look at. Painted clouds, the star atlas and the moon fade out.
- On a calm clear dawn a thin grey band of mist lies along the horizon and lifts within ~2 h.
- With GFX-FOGBOW the white bow now stands on a fog sky, as it should.

| | |
|---|---|
| Files | `client/src/render/fogsky-model.ts` (rules, pure), `client/src/render/fogsky.ts` (one mesh), 3 `LIVEOPS` lines in `main.ts`; `starfinder-model.ts` (mine): `atlasK` is 0 in fog. **sky.ts is not edited.** |
| Veil | A BackSide sphere at 1100 m (inside GFX-HORIZON's nearest band, beyond the sky dome at 900 m, which writes no depth), renderOrder 1.5 (after the horizon bands, before far lights and smoke). In the scene fog colour, converted to sRGB like every lit material (without `colorspace_fragment` the sky came out darker than the land). Opacity `min(1, fog·1.25)·(1 → 0.97 over 0–35°)`. |
| Colour | In fog the scene fog colour itself (land and sky alike, so they still meet) is eased 75 % toward its own grey: fog is not peach. |
| Sun | A halo `0.55·(0.75·exp(−(d/9°)²) + 0.25·exp(−d/27°))` in a whitened fog colour. When the fog is above 0.3, sky.ts's disc is hidden for the frame and the veil draws a silver disc of the same 2.86°. The disc is fogged by the scene (MeshBasic fog), so it was a grey coin darker than its own halo. Below 0.3 the disc colour is eased toward silver. |
| Other sky | sky.ts's cloud and sun-shaft sprites: opacity × (1 − fog) each frame. Moon: `uFade × (1 − 0.85·fog)` (as GFX-NIGHTCLOUDS). Star atlas: 0 in fog. |
| Mist | Clear and calm dawn (wind < 0.55, from the twilight to ~2.2 h after sunrise): a band of opacity 0.5 at the horizon, gone by 7°. |
| Cost | 1 draw only while there is fog or mist, 0 lights, 0 textures. It eases in and out with the weather (τ 3 s). |
| Off | `?fogsky=0`. `window.__tfFogsky` = {stats, force({fog, mist}\|null)}. |

Shots (956×440, swiftshader): `liveops-fogsky-before.png` (fog before), `-dawn.png` (toward the sun: the silver sun in its glow), `-noon.png` (a grey fog sky over the plain), `-fogbow.png` (the white bow on the fog sky), `-night.png`, `-mist.png` (calm clear dawn, the mist band on the horizon).
- The noon shot also shows that the land in fog weather stays clear and green far out: scene fog density 0.0032 is not mine to change. It is a suggestion in HANDOFF.
- In `-night.png` the night fog veil is dark blue, and the painted night clouds still show faintly through it.

Tests: `tests/liveops-fogsky.test.ts` (5).

# GFX-FARSMOKE — hearth smoke over the distant hamlets by day (LIVEOPS, 2026-12-17)

## What
- **S1 the same villages.** There is one plume per GFX-FARLIGHTS hamlet, rising from its lowest house, plus 6 lone farms. A village you saw lit at night smokes by day. Plumes are 120–260 m tall, as real wood smoke rises before it disperses. They are thin at the chimney, then widen, billow and fade. They stand on the near bands only, never on the snowy range.
- **S2 the day.**
  - Breakfast fires burn just after sunrise and supper fires in the late afternoon; each plume has its own hours.
  - 30% keep a fire at midday.
  - There is no smoke at night: the windows take over.
  - In the shots, 21 of 22 plumes smoke at breakfast, 22 of 22 at supper and 9 of 22 at noon.
- **S3 the air.**
  - The wind (from the west) leans every column east, projected onto each quad's own sideways axis.
  - Rain beats plumes to 45% height and strength.
  - Fog and storm hide them.
  - The colour is blue-grey wood smoke mixed with the scene's haze: more haze on the further band and towards the top. The smoke is darker than the bright sky it rises into, as real distant smoke reads.
- **Cost.** 1 draw by day (22 quads), 0 at night. It is hidden whenever the horizon is (Low, battery saver).
- **Hooks.** 3 marked `LIVEOPS` lines in main.ts, after `horizon.update`. The horizon files are untouched.
- **QA.** `?farsmoke=0` turns it off. `window.__tfFarsmoke.stats` holds the stats.

## Lesson
The first build drew nothing: the camera-turned quads were back-face culled. The material is now `DoubleSide`, and a test guards it. I found the cause with a red, depth-test-off debug frame.

## Shots (956×440)
- `liveops-farsmoke-off.png`, `-breakfast.png`, `-supper.png`.
- `liveops-farsmoke-zoom.png` stacks a 1.33× horizon crop: off / breakfast / supper / noon.

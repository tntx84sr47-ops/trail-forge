# GFX-WATERLIFE — life on the water (LIVEOPS, 2026-12-17)

**W1 rise rings.** Fish taking flies at the surface leave slow, expanding double rings on calm water: a bright crest with a darker trough inside, the inner ring later, the whole fading over 2.6–4.2 s to 1.1–2 m.
- Where: on the lake, the rivers and the tarns, 5–38 m from the camera, only where the water is at least 0.3 m deep.
- Rate (Poisson): ~17/min at dawn (tod 0.28) and ~19/min at dusk (0.755), ~4/min by day, ~1.5/min at night; ×0.25 in rain, none in a storm; halved on Low.

**W2 a leaping fish.** About one rise in ten (more in the evening rise) is a leap: a 0.42–0.6 m fish jumps clear of the water in a 0.55–0.8 s arc, 0.55–1 m high and 1–1.8 m long, nose up going out and down coming in. It has a silver belly and a dark back, and is clipped while still under the surface. A small ring marks where it left the water and a bigger one where it fell back.

**W3 dragonflies.** On clear days (tod 0.33–0.71; fewer in the dry season; none in rain, fog or storm), up to 4 (1 on Low) patrol over deep water within 7 m of a shore: hover with a small wobble, dart to the next point, hover. Each stays 25–45 s and flies in and away. The body is dark metallic blue, with four glassy wings shimmering as they beat. They are drawn about twice real size so they read from the game camera.

| | |
|---|---|
| draws | +1 while anything is alive (one instanced quad mesh, 16 slots: 10 rings, 2 fish, 4 dragonflies; shapes drawn in the fragment shader) |
| lights / shadows | 0 / none |
| CPU | a Poisson timer for rises and leaps, a dragonfly check; the nearby water sheets are re-filtered every 8 m of camera movement; spots are tested against the ground height |
| water | GFX-MIST's `mistEnv` (v2: lake, rivers, tarns; v1 family world: the drawn lake and the brooks), read-only |
| off | `?waterlife=0`; an exception → layer off (console `[waterlife] disabled`) |
| QA | `window.__tfWaterLife` {stats {water, rises, leaps, flies, live, frozen, last}, force('rise'\|'leap'\|'fly', at?), freeze(on)} |

Hooks: 3 lines `// ==== LIVEOPS ==== GFX-WATERLIFE` in `client/src/main.ts`. No sound.

## Shots
Setup: iPhone UA, `?gpu=1`, family world lake, eye 1.6 m over the east bank via `__tf.camAt`. Events are forced 8–14 m out and frozen; each pair is the same frame with the layer hidden / shown.
- `docs/shots/liveops-waterlife-ring-{off,on}-956x440.png` — tod 0.3 (dawn): five rise rings on the pink lake.
- `docs/shots/liveops-waterlife-leap-{off,on}-956x440.png` — tod 0.74 (dusk): a fish in mid-leap, a pale sliver over the water near the bank, with the ring where it left.
- `docs/shots/liveops-waterlife-fly-{off,on}-956x440.png` — tod 0.5: a dragonfly hovering over the shallows at the left (blue body, glassy wings).

What I saw:
- The rings read well and look natural.
- The leaping fish is small from the game camera: it is noticed in motion, not in a still.
- The dragonfly reads as a dragonfly in a 3× crop, but it is only a few pixels at full frame. The owner should judge whether to scale it up more.

Not checked on a real iPhone.

## Tests
`tests/liveops-waterlife.test.ts` (6):
- rise / leap / dragonfly rates by time and weather;
- the leap parabola and pitch, the ring growth and fade;
- spot picking on a synthetic lake (deep water only, within reach, the shore test);
- Poisson gaps;
- `?waterlife=0`, the budget (1 draw, 0 lights, no GLSL reserved words) and the 3 marked hooks.

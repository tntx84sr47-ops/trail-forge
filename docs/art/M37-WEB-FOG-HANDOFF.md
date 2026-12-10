# M37 — optional web fog continuity handoff
Base main 799892628b2b5f8a5139fc52b764dca19e951bed. Existing main.ts blob 890519049c11b0e597ea113f3969ba2827c76b46 sets FogExp2 density immediately on weather change and multiplies by timeGrade fogMul. Existing grade-model.ts blob 07ce884237682a28de5c33f62cdc4a29ea5dbd04. Sky color, exposure, weather particles, reflection and grade remain unchanged. This is an independent optional candidate within #936, not a change to live game.
 
Module smooths the log of fresh positive legacy density with exact constant-target rate-limited exponential integration (tau .45 s, max log rate 1/s, dt capped .1 s). First admitted frame and disabled/invalid paths leave fresh legacy value untouched. Does not create a light, texture, material, shader, render target or pass. Retargets from previous effective density, no overshoot under a constant target; temporarily clearer or foggier than the target while settling. Actual fog color/exposure/particles may still change independently; this does not claim full weather continuity. Parameters chosen for review, not artist/device calibrated.
 
## HOOKS (LEAD only; not applied)
Three proposed lines in a private review host:
```ts
import { createM37WebFogBridge } from './render/gfx/m37-web-fog-bridge.mjs';
// near const sky = createSky(scene)
const m37FogBridge = createM37WebFogBridge(), m37FogReview = new URLSearchParams(location.search).get('gfx') === '1' && new URLSearchParams(location.search).get('m37fog') === '1';
// inside existing FogExp2 block, after f.density *= timeGrade(...).fogMul
m37FogBridge.step(f, dt, m37FogReview && !bench && !document.hidden && !isSoftware && !game.state.batterySaver && !dynLiteOn && atmosphereOn());
```
One bridge per view; call after fresh legacy writes even when admission false. If fog is replaced or the block is skipped, reset before next admitted frame. No bench/saver/software/stage2 or default production enable. Do not combine with key bridge for first A/B; isolate one variable.
 
Tests: actual standalone Linux Node 22.16.0, 7 test groups, 100717 assertions, 48 weather/rate combinations (16 ordered pairs including equal states × 30/60/120 Hz), 10000 deterministic retargets. Constant-target partition invariance verified at 2 s. For existing noon clear .00085 -> fog .00352, simple stock exponential-squared transmittance exp(-density^2*depth^2) at 200 m gives instant difference .36231808 vs largest adjacent modeled step .01088515/.00546994/.00273891 at 30/60/120 Hz. These are transmittance fractions, not actual visibility or visual measurements; the existing height-fog shader changes this formula. Isolated tsc 5.8.3 strict consumer positive/negative signatures passed. Exact local Git blobs: module 114fe4bbb93700f6d57ae8300de9a41642d57ce2, check 447e0cf165bef4971e9c5bcb038f71d22ac2f77d, types 43c5f1141c80e7616e6b02823ded3d4c8c036843. ART registry 41; no full registry/client build/actual browser/device/Godot run.
 
Suggestions: P0 LEAD review and authorize private hooks; compare actual clear/rain/fog transitions at fixed camera, near/far detail, exposure and sky consistency; P1 separate warmed device timing and inspect slow/paused weather behavior. If the lag is undesirable, disable and retain original. Prior key continuity branch remains separate; native gate remains blocked. No main/CI changes.

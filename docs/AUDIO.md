# A1 audio — stages 1–4 candidate (not accepted)

Base inspected: `29ee376a99193d656b8fd36bc1da70f8e5399a6c` on main.

## Signal flow

`AudioBufferSource → per-voice gain → optional equal-power Panner → effects/music/ambience bus → DynamicsCompressor → bounded WaveShaper → master gain → destination`.

The 82 sound IDs have three deterministic, cached PCM variants at 24 kHz. Raw
sample peak is normalized to 0.85 × 10^(-12/20). Playback varies gain ±10% and
pitch ±6%. The waveshaper is bounded below the digital ceiling. Master is
capped at .25 during quiet hours via the existing `inQuietHours` function.
One-shot pool has eight voices, four in battery mode; the three continuous
noise beds are separate ambience layers, not one-shot voices. Cooldown is
90 ms per sound; steal the oldest lowest-priority voice only if incoming
priority is at least as high. No external samples. `animal-wolf` is blocked
unless the adult Hardcore gate is active.

## Event routing

| GameEvent | Sound ID | Priority | Relative gain |
|---|---|---:|---:|
| gatherHit | hit-wood/stone/metal/grass/water | 2 | .68 |
| gatherHit (felled tree) | tree-fall | 4 | .68 |
| craftHit | craft-workbench/furnace/campfire | 2 | .68 |
| craft | craft | 4 | .68 |
| build | build | 2 | .68 |
| capture | capture | 4 | .68 |
| land | land-soft/land-hard | 2 | .68 |
| splash | splash | 2 | .68 |
| fx | hurt/demolish/dart/net; lightning separately thunder | 2–4 | .68; thunder .16 |
| sound | travel; other names silent | 2 | .68 |
| toast | queue-full/ui-error/door-lock/eat/drink/skill-point/goal/lasso; others silent | 1–2 | .68 |
| interact | silent: generic target, no transition | — | — |
| chop | silent: duplicates gatherHit | — | — |

State changes also detect jump, exit water, mounting, level-up and panel changes.
Animal proximity plays sparse kind-specific calls (or fear). The existing ActionFx
callbacks remain API-compatible but redundant sound calls are suppressed once the
event adapter is active. Pickup remains connected to its original animation.

To add a sound, add a recipe to `bank.ts`, route in `events.ts` or `sfx.ts`,
update the tests. Sound names are listed automatically in `?audiolab=1`.
The lab uses RU/EN locale passed by the client i18n and has a separate quiet
preview; IDs are technical English identifiers. Lab mode is not an in-game
Hardcore unlock.

## Evidence and limits

See handoff verification log. Strict TypeScript on an isolated contract fixture,
PCM and pure voice checks and Chromium touch lab smoke passed. This is NOT the
full repository build, Vitest, game E2E, physical iPhone listening or deployed
acceptance. `docs/shots/A1-01-lab-fixture-390x844.png` is the isolated lab only.

Unfinished at this stage: exact door/chest/queue cancel/build-complete transitions,
true positional thunder delay, animation-driven steps, room/forest filtering,
adaptive music, feel and settings. Some IDs are auditionable but not routed to a
gameplay event yet. Continuous ambience and final output true-peak must be
measured in the integrated game. No shared/server/render/actors/fx changes.

## Stage 2 candidate: environment and steps

`env.ts` is a pure classifier using tree resource nodes, build footprints and roof
height. `steps.ts` detects half-cycle crossings of the public Poser.phase.
Six client-side surfaces, wet-shore mud, gait and footwear gain; existing timer
remains only as fallback for compact actors with no public Poser. Horse steps
use a distance-derived phase because the horse animator has no public phase.
There is currently only `trail_boots` in data/gear.json; `hide_boots` is accepted
as a client-side sound modifier but not added to shared data. Room impulse and
forest echo route through the same master limiter, disconnected in saver mode.
Classification approximates tree density from resource nodes and roof footprints;
validate against rendered geometry in the actual game.

## Stage 3 candidate: adaptive music

`music.ts` plans phrases from the world seed and phrase index: 40–90 s, followed
by 30–60 s silence; four-second fade and mood blend. Pads, pentatonic melody
and soft percussion use the existing voice pool and common limiter. Family and
Classic cannot select the tension mood; night/low HP tension is restricted to
the adult Hardcore gate. Water, weather, time, proximity to campfire, and work
set the mood. Panel/dialog ducking multiplies the music bus by 0.501187 (−6 dB).
The scheduler is deterministic in its note and phrase plan, but exact playback
can vary with browser timing, voice stealing, and context suspension. Audition
presets restart a phrase; actual musical transitions need human listening.

## Stage 4 candidate: feedback and settings

`feel/screen-feel.ts` generates a bounded positional offset (max norm 3 cm,
max duration .25 s), and `feel/haptics.ts` uses short Android vibration patterns.
Battery saver or reduced motion clears the offset and stops vibration. The
actual current repository stores vibration in `state.a11y.vibrate`, not
`state.controls.vibrate`; shared stays unchanged. One bridge line in CameraRig
resets the legacy third-person shake offset before adding the new one. This
prevents ActionFx's older .09 m / .7 s shake from doubling the result. First
person currently has no shake (the branch returns before the bridge).

`ui/audio-settings.ts` mounts four sliders, mute and a quiet test sound into the
existing menu. It uses the current locale through `client/src/i18n.getLocale`;
translations are local because the i18n dictionary files are outside the allowed
write zone. Only music/effects/ambience are in `tf_audio_mix`; master/mute remain
state.audio. The mix is loaded once and gains are smoothed. The existing gesture
unlock and visibility suspension are preserved. Quiet-hour entry is checked
once per second (the game itself also caps the shared master during its tick).

Queue cancel and nearby door/stage changes are inferred from client state, not
new shared events; crate open requires a real open-state transition. UI toast is
soft and low priority. The exact queue transition, build state semantics, door
and chest audio, Safari true-peak, physical listening, and integration tests are
not yet verified. The fixture settings screenshot is not live-game evidence.

Stage 4 additionally reserves three continuous ambience voices in the global
budget: up to five transient voices normally, one in battery saver. The total
source budget is 8/4, including music and sparse ambience. Exiting adult
Hardcore immediately stops wolf and tension-pad voices. PCM generation uses
direct deterministic synthesis into AudioBuffer, rather than OfflineAudioContext
or committed WAVs. This checks sample peaks, not hardware loudness or true peak.

## Final candidate handoff status

89 sound IDs, 267 PCM variants. The isolated sample peak check measured
−13.4116 dBFS; this is not an integrated speaker-output or true-peak measurement.
Stage 4 fixture passed touch Test sound, Mute and Unmute. Full TypeScript and
Vitest runs, GPU game touch E2E, phone listening, commit, PR and deploy remain
blocked/unverified. No existing repository files have been changed remotely.

Known incomplete details: queue-empty and certain contextual interactions lack
reliable event wiring; roof rain and creature calls are approximate; thunder
has distance attenuation but not the requested distance-based arrival delay.
Compact characters and horses do not have a public animation phase for exact
foot/hoof contacts. The fixture validates selected audio logic, not zero
allocations across actual gameplay frames. The lab has environmental buttons
and a water checkbox rather than full independent sliders for every environment
parameter. No new shared event or gear ID was invented.

## A2 stage 1 (on A1 stage 4)
Material DSP: modal resonators for solids; layered band-limited noise for vegetation, water and surfaces; multi-stage tree fall; Karplus–Strong rope; circular filtered environmental beds. Existing SoundName list unchanged. Three variants, 24 kHz mono, RMS target around −29 dBFS, hard PCM peak ceiling .23 (−12.77 dBFS). Pure space impulse responses supplied; indoor IR used in stage 1. Idle warmup is one variant per idle callback; saver disables warmup. Thunder scheduled on audio clock, wind gain scales with altitude. Animal/music/UI recipes still A1 at this stage.
Validation: full repository `tsc` clean and `vitest` 435/435 green (checked on the integration branch); IR is rendered at the AudioContext sample rate (ConvolverNode rejects mismatched rates). Phone listening pending.
max peak -12.76618090349794 max abs DC 0.00016726917690700955 max ms 12.491899999999987
animals 54 centroid 180 3628 flat 0.0002 0.6985 rms -29.6 -29.1 corr 0.385
materials 48 centroid 122 5393 flat 0.0024 0.9009 rms -31.2 -29.1 corr 0.162
movement 54 centroid 131 3751 flat 0.0113 0.7461 rms -30.1 -29.1 corr 0.4
music 30 centroid 149 2203 flat 0.0 0.3852 rms -29.1 -29.1 corr 0.3
nature 21 centroid 280 5659 flat 0.0062 0.9181 rms -33.2 -29.1 corr 0.048
ui_and_actions 69 centroid 286 2560 flat 0.0001 0.5244 rms -29.1 -29.1 corr 0.269


Stage 2 review notes: [AUDIO-A2-REVIEW.md](AUDIO-A2-REVIEW.md)

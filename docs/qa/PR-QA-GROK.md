# Grok real-client QA of PR #15, #18, #17 (2026-12-03)

Environment: separate git worktree (main untouched), node_modules shared, Chromium headless on SwiftShader (no real GPU, no real iPhone, no speakers - audio is verified by WebAudio scheduling only, NOT by listening). Viewport 956x440, hasTouch + isMobile, taps via Playwright touchscreen. Scripts: `docs/qa/*.cjs` (adjust the preview port).

| PR | Head SHA | tsc root+client | vitest | client build | Browser |
|---|---|---|---|---|---|
| #15 T-32 Foley | `17f6acd` (base 83ff7ec8) | clean | 105 files / 716 passed | ok | AudioLab: see below |
| #18 T-30 graphics | `9d122ea` | clean | 106 files / 719 passed | ok | `?gfxlab=1`, `?world=2&gfx=1`: see below |
| #17 T-24 site claims | `37891ce` | clean | 106 files / 720 passed | ok | NOT run in browser (unit tests only) |

## #15 AudioLab (`?audiolab=1`, 956x440, real touches)
- Sweep of all 91 rows of the A2 list by tap on Play: 86 rows report their own name (WebAudio `play()` returned true while the context was `running`).
- Not ok, all explained: `animal-wolf`, `music-pad-tension`, `low-hp-heartbeat` = correct "Restricted to an eligible adult profile" (Family mode); `mist_wisp_breath` is the first A3 row, not the A2 list; `ui-click` fails on the 2nd tap because `main.ts:98` plays `ui-click` on every button tap and `VoicePool.reserve` rejects the same name within 90 ms (cosmetic lab quirk, not a Foley bug).
- "Copy report" (A2 toolbar) -> status `Report copied.`; the report contains the `T-32 metrics @24kHz` block (peak 0.230 for every new sound, tail -120 dB). Saved: `docs/shots/qa-pr15-audiolab-report.txt`.
- Layout finding: on open the A3 block ("A3 - Moontrail", with its own Copy report) is the first thing visible at scrollTop 0 and the A2 header/status is above/below it; two "Copy report" buttons exist. Easy to tap the wrong one.
- Screenshots: `docs/shots/qa-pr15-audiolab-*.png`.
- NOT verified: that the sounds are actually good/audible (needs a human with headphones / a phone), ear check of the 51 new variants.

## #18 graphics
- `?gfxlab=1` Before/After on 3 views (camp, forest, lake), 9 s each: draw calls 47-61 (budget 150). SwiftShader gives ~1 fps (p95 780-1030 ms) in both modes, so those numbers carry NO information about GPU/iPhone timing; After is not measurably different from Before on SwiftShader (After p95 is 3-20% higher in all three, noise-level).
- Visual: After has thinner, denser grass blades and a drier ground tint; trunks/crowns present in the forest view. Screenshots `docs/shots/qa-pr18-gfxlab-v{0,1,2}-{After,Before}-956x440.png`.
- `?world=2&gfx=1` game start (medium): loads, no page errors, `worldV` 2, HUD intact. Screenshot `docs/shots/qa-pr18-world2-gfx1-956x440.png`.
- NOT verified: real GPU/iPhone p95, thermal behaviour, night/rain views.

## #17
- Only automated checks above. Quest progression, repeat visits, old flags and the three crew marks are NOT tested in a browser. Open question: my T-22 gold ring/pin may duplicate the #17 marker; reconcile after #17 merges (consume `activeSites`).

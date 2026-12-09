# QA-D D7 — hero projected LOD stability and overload replay

Pin #818 f432737b45f2be5e964b8523f0e72386e366b801, hero-detail-policy.mjs blob c3af4a42f3610e7db87488f1b012ecd2d283d6b1. Independent execution of exact source in V8. No changes to ART source, client/runtime, main or deployment. Read caller in hero-vertical-lab.ts at same pin.

## PASS: threshold hysteresis
Six independent sequences x 7200 updates = 43,200 sampled updates, 120Hz synthetic dt and 8.33ms frame input. Alternate boundary heights in CSS pixels:
| Profile | Initial tier | Height endpoints | Transitions |
|---|---:|---|---:|
| desktop | 0 | 115 / 134.99 | 0 |
| desktop | 1 | 90 / 134.99 | 0 |
| desktop | 1 | 255 / 344.99 | 0 |
| desktop | 2 | 255 / 344.99 | 0 |
| phone | 0 | 115 / 134.99 | 0 |
| phone | 1 | 90 / 134.99 | 0 |

## D-18 P1: sustained slow visible frames ignored by controller
Policy valid sample is finite >0 and <250ms. At 500 CSS-pixel height, 120 consecutive visible long frame inputs, dt bounded to .1s as caller does, produce:
| Input interval | phone final LOD | desktop final LOD | proposed wrapper phone/desktop |
|---|---:|---:|---|
| 16ms | 1 | 2 | 1 / 2 |
| 35ms | 0 | 0 | 0 / 0 |
| 249ms | 0 | 0 | 0 / 0 |
| 250ms | 1 | 2 | 0 / 0 |
| 300ms | 1 | 2 | 0 / 0 |
| 1000ms | 1 | 2 | 0 / 0 |
All cases restored profile maximum after 1200 synthetic 10ms inputs at 60Hz dt. This is not measured FPS; it is a deterministic input trace. The caller's frame metrics already retain visible long intervals and reset measurement on visibilitychange (including last timestamp and detail state). Thus repeated visible frames >=250ms may fail to trigger overload downgrade despite measurement showing a severe issue. Avoid interpreting hidden or resume gap as thermal/render overload. Proposed QA-only wrapper caps finite positive interval to 249ms *for the controller*, keeps raw interval in telemetry; actual UI must explicitly filter hidden intervals and reset on visibility changes. Single-spike behavior should be inspected before release, sustained threshold remains 1.25s in bounded dt rather than true elapsed time. Owner may instead use a separate consecutive visible long-frame counter.

## D-19 P2: profile-switch guard
After 240 synthetic desktop samples at 35ms (60Hz dt), penalty=2. Calling phone profile without resetting state can return -1; current UI calls resetDetail() on device selection so no demonstrated user-facing bug on this caller. With reset returns 1; proposed defensive clamp gives 0 until recovery. Add contract/clamp to protect future runtime/native consumers. Do not classify as current lab failure.

Read-only Node replay script hero-lod-replay.mjs committed, authored not executed in Node. Equivalent original/candidate functions and sequences actually executed in V8. Node tool should be run by LEAD on clean pinned checkout and attach actual output. No actual device, browser, Godot or Apple GPU timings.

Suggestions:
- ART/LEAD P1 D-18 preserve sustained visible long-frame evidence in quality control, compare behavior on real iPhone/M2.
- P2 D-19 enforce output tier bounds defensively and document state ownership.
- Keep hysteresis behavior, actual physical frame budgets and LOD thresholds subject to scene measurements; do not change just for synthetic pass.

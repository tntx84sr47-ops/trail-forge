# T-30 MacBook + iPhone graphics QA (Apple Silicon / Safari)

## Devices
- **iPhone Home Screen PWA** is the product acceptance device. Record iPhone model, iOS version, landscape viewport and warmth/battery notes.
- **MacBook Air / base Apple Silicon** is the reference for desktop-level composition, camera movement, texture, shadows and region identity. It is not evidence that the same effects run at phone speed.
- Record the **exact Mac chip** manually under Apple menu → **About This Mac** (e.g. Apple M1 / M2 / M3 / M4). Browser user agents cannot reliably tell the actual chip and may report `Intel Mac OS X` for Apple Silicon.
- Prefer Safari for matching the WebKit family; run Chrome as optional compatibility check. macOS resolution, DPR, rendering tier, and browser must be recorded; otherwise do not compare p95 directly.

## Repeatable test
1. Wait for a **successful GitHub Pages deployment** and write its commit SHA in the report. A push to main alone is not a published build. Refresh the installed iPhone PWA and Mac Safari tab; note SW cache/stale-shell risk.
2. Open the same deployed Pages URL in Mac **Safari**. Use `?gfxlab=1` for the opt-in graphics test lab. The lab shows the device category and stores `window.__tfGfxLab.device`; it does **not** reveal M-series chip.
3. Shoot/record identical views: camp, forest, lake, village, hill; daylight, night and rain; Before and After. Fix **the exact viewport** and compare equal camera locations. Save screenshots at full resolution (not scaled pasted images).
4. In `?bench=1`, wait for all five points and 3 tiers (low, medium, high), then export `window.__tfBench` from Safari Web Inspector. p95 and draw calls are **per-device/per-tier**. Record 30 fps budget ~33.3 ms and 60 fps budget ~16.7 ms, not as guaranteed results.
5. Gameplay smoke on both devices: collect, craft, place building, mount/horse, combat telegraph, inventory and map, reload/offline save, and two-player join. Touch input **must** still pass on iPhone.
6. On mobile also record thermal throttling after several minutes. MacBook p95 alone does not measure iPhone memory or battery.

## Acceptance
- No missing geometry, unnatural popping, shader compile errors, incorrect water levels, input blocking or empty textures on **either** device.
- Under `?gfx=1` preserve safe fallback to the published graphics. Only integrate T-30 when phone capture and metrics meet the performance budget.
- Upload both device captures and reports to `docs/shots/` (a real screenshot or short clip, not just a narrative claim).

## Report schema (manual chip required)
`{commit, device: {os,browser,viewport,dpr,chip}, mode: 'before'|'after', scene, tier, p95Ms, calls, triangles, screenshot}`.

## Confirmed owner MacBook — Apple M2, 8 GB unified memory
- **Verified hardware supplied by the owner:** Apple M2, 8 GB RAM. Do not label it Pro, infer GPU-core count or guess the precise Air model without further evidence.
- **Primary browser:** Safari on macOS; compare both at the same `main` **published Pages build SHA**. Browser UA can say `Intel Mac OS X` on an M2; use Apple's About This Mac for the actual chip.
- **Medium tier target:** p95 ≤16.7 ms (~60 fps), subject to measuring the real GPU and scene. **High tier target:** p95 ≤22.2 ms (~45 fps) with an aspirational 16.7 ms. `Ultra` is experimental and must never be required for usability. These are engineering targets, **not observed FPS**.
- **Long-run acceptance:** 15–20 minute world traversal with camp → dense forest → shoreline → village → constructions and no increasing hitch rate, frozen inputs or sustained browser memory growth. 8 GB is **unified memory** shared by system/apps/GPU; WebGL GPU-memory estimates do not equal actual macOS memory use.
- **Before each test:** plug in power or record battery mode, close high-load browser tabs, disable Low Power Mode if present, note macOS version and display scaling. Run fixed-size Safari window for comparable `window.__tfBench` records. Repeat one complete bench cycle after a fresh reload (don't mix warm and cold assets).
- **Distinct phone gate:** a beautiful or fast M2 screenshot does not replace the 956×440 iPhone visual/touch/thermal evidence. Target iPhone p95 ≤33.3 ms for 30 fps on Medium until measured device capacity justifies stricter budgets.
- **Reporting:** annotate `chip='Apple M2'`, `memoryGB=8`, `os='macOS'`, `browser='Safari'`, `batteryMode`, `buildSHA`, and a real screenshot reference. Never fabricate numbers.

### Minimal scorecard
| Test | M2 8 GB MacBook | iPhone |
| --- | --- | --- |
| Five fixed camera spots | `?bench=1` Medium/High, p95, calls, triangles | `?bench=1` Low/Medium, p95, calls, triangles |
| Biome/foliage shader | `?gfxlab=1` day/night/rain A/B | Same and screen recording |
| World durability | 15–20 minute play, memory trend | 15–20 minute play, heat/input/battery |
| Exact feature coverage | All inventory/mount/build/map/crafting | All buttons and touch interactions |

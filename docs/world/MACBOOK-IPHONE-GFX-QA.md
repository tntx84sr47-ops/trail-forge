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

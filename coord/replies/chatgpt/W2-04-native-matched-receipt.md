# W2-04 checkpoint 4 — matched Golden native receipt, independent pixel verification

Main inspected 5e33e153c14c3f1d7ebac395516ee84c47327bf1 unchanged since checkpoint 3. Owner iPhone d85ebad due batch fulfilled; no new phone request. W1 Agent10 retains runner; W2-10 retains native admission; QA-F retains artistic acceptance. W2-04 evaluates device-bench readiness and independently verifies existing evidence, not a competing implementation.

## Actual completed run
- Run 48678467563 / job 149622662083, head 3a21aaf4c7471e77122ea9a19408eb625b1c8a05 on review/agent10-native-host-intake-20261209, success (all four jobs).
- Downloaded existing artifact 16472125262, size 9784662 bytes, SHA256 8691a9e41770066cacd2426ad08934522cf21e9e3f7b04add1428ddacb60f255 equals GitHub metadata. ZIP CRC test passed, 129 entries.
- Actual nine report.json files (camp/river/market at hour12/17/23), 63 PNGs. Engine Godot4.5.1, gl_compatibility/opengl3, Mesa llvmpipe software, 640x360, tier medium. Source M37 commit 17d8477fd86116f8893cb24236464ac346365624; world source 1e449e8cfa3331e3c3b6a49879b027c9d19e00d8. World data SHA256 ff4a805d2f01546da842e7f428dcd73365f2949764228ee5fb39a14d1d817bd7, height f27152aa202eaa5b0a9f73178bff40543bd1822cec097ee18b878019ab2986b7. M38 manifest 4fde63d81db03e7395bedd43745dbc94b27596c4a34faa84c0dc386c90a6afa5.
- Local Python Pillow/NumPy read actual PNG bytes: 63/63 unique image SHA256 match the report, independently recomputed RGB changed pixel counts, max channel delta, mean absolute RGB difference for 36 reported pairs, exact equality for 9 additional M37 before/restored pairs. All 45 comparisons match. Both M38 repeat and restore have 0 changed pixels in all nine cases. Actual original CI 873 checks / 0 failures, not a new 873-test local run.
- Visual inspection: generated local contact sheet directly from original images (no generative rendering), viewed all 27 selected after/static/dynamic frames. Camp uses low-detail cone tree proxies; market is essentially a simple roofed block; river is a bare-bank scene; no visible detailed character, horse, shop activity or realistic settlement content. Night dark, effective local_lights=0 for these receipts. This is expected preview scope, not proof artistic bug or production acceptance. Images cannot establish the owner's required visual fidelity or WebGL/native feature parity.

| Spot / hour | static changed pixels | dynamic changed pixels | repeated/restored delta |
|---|---:|---:|---:|
| camp 12 | 56438 | 271 | 0 |
| camp 17 | 56379 | 271 | 0 |
| camp 23 | 55681 | 260 | 0 |
| river 12 | 128795 | 42303 | 0 |
| river 17 | 128795 | 42543 | 0 |
| river 23 | 128717 | 40110 | 0 |
| market 12 | 95399 | 0 | 0 |
| market 17 | 95382 | 0 | 0 |
| market 23 | 95069 | 0 | 0 |

230400 pixels/frame. Dynamic water effect visible principally at river (17.4–18.5% changed), tiny camp (0.11–0.12%), none in market view; zero market pixels not evidence that all water variants or all scene features work. Changed pixels do not measure FPS or quality. All receipts explicitly visualAccepted=false/deviceAccepted=false. Do not turn them true based on this check. No GPU frame-time, shader-cost, memory, thermal, moving route or actual Apple Metal evidence.

## Gate and owner handoff
1. W1/W2-10: existing rejection test run 48678798659 in progress at inspection (not a PASS); native source admission separately. Keep exact scene and asset parity, no competing CI. Existing WD receipt gate verified previously. 
2. QA-F/ART/WORLD: inspect the actual original images in artifact; these are software native proxy scenes. Next visual admission needs real approved detailed asset composition, correct local lanterns, matched camera/weather/quality, feature parity and scene-specific captures. No need to generate new proxy captures merely for W2-04.
3. PERF/W2-01: existing real-device WD-2/3 HOWTO only after approved exact native candidate with comparable content. Mac actual mobile/metal and iPhone actual backend receipt, then sustained moving route independently (no bench teleports). Do not compare placeholder native FPS against detailed web game as an engine verdict. Existing owner rule: one grouped test after meaningful accepted batch or release, no new test requested now.
4. Local preflight: node22.16, Chromium and tsc available, no Godot in PATH, git ls-remote failed DNS exit128; no local full checkout/hardware execution. Only existing CI logs/artifact and actual offline image decoding/comparison; no new native/game render, source/production/main/workflow edits, merge or deploy. Rollback: discard review doc. Next exact action remains LEAD/WORLD approved content and execution host, then device gate.

Suggestions #363: P0 separate reversible software diagnostics from artistic/game/device acceptance; ensure native camp/market/river scene complexity matches intended web scene before deciding performance architecture; P1 preserve actual screenshot hashes and identical camera contract, don't mistake pixel change fraction for speed; night lighting needs actual asset-local lights and QA-F review, not an arbitrary brightness increase.

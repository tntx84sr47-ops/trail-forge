# QUEUE WORLD — 2026-12-09 — real-device measurement and the Godot decision (from the owner, via LEAD)
Context: docs/PLATFORMS.md (2026-12-06 DECISION: Godot 4 becomes the main client, the TypeScript brain stays), godot/README.md (W-B1/B2 pilot exists:
~1070 lines GDScript, compatibility renderer, live-room cross-play, `--bench=<sec>` prints mean / 1% low FPS). Open since W-B3 (2026-12-06): nobody has measured on a REAL iPhone or MacBook.
Rule: no claim about speed without a device number. Numbers go to `docs/perf/DEVICE-2026-12.md` (table: device, build, scene, mean FPS, 1% low, peak memory).

| # | Task | Needs | Done when |
|---|---|---|---|
| WD-1 | **Baseline: the web client on a real iPhone (Safari) and the MacBook (Safari + Chrome)**: same scene (camp, village, forest edge), 2 min each, FPS + memory (existing perf overlay / Web Inspector, Safari > Develop > iPhone). | Viktor's phone + Mac, 30 min | 3 rows in the table |
| WD-2 | **Godot iOS export, Metal**: `godot/export_presets.cfg` iOS preset; try the Mobile renderer (Metal driver, Godot 4.4+) and the Compatibility renderer (OpenGL ES) and record which works; a `--bench` run per renderer. WORLD prepares project + a one-page checklist; Viktor builds in Xcode (free provisioning is enough). | Mac with Xcode, Apple ID | the same 3 scenes on the phone, one row per renderer |
| WD-3 | **Godot on the MacBook** (macOS export, Metal): same scenes, mean / 1% low FPS, memory. | Mac | rows in the table |
| WD-4 | **Decision note** (LEAD + owner): web vs Godot on the numbers: target 60 FPS on iPhone 17 Pro Max at 956x440 in the village; if Safari already holds it, Godot parity work is scheduled by feature value, not by speed. | WD-1..3 | note in docs/PLATFORMS.md |
| WD-5 | If Godot wins: parity plan by window (HUD and 30+ panels are the biggest part) - a table of what the web client has that Godot lacks, sized in days. | WD-4 | `docs/design/GODOT-PARITY.md` |

Not in scope until WD-4: new big features in the Godot client, deleting any web code. The web client stays the live game.

# Trail Frontier — Godot 4 pilot client (WORLD W-B1)

Godot 4.5+ (MIT), GDScript, the compatibility renderer (runs on iPhone/iPad GPUs and on software GL), Jolt physics (built into Godot since 4.4, switched on in `project.godot`).

## What it shows
- The real world from `shared/`: `npx tsx scripts/godot-export.mts 42 1` writes `godot/data/world-v1-s42.json` and `height-v1-s42.bin`. Heights are uint16 at 2 m cells and match `heightAt` to < 1 cm (tests/world-godot-export.test.ts).
  - Content: the lake at the game's water level, harvest trees, a decorative forest (same placement rules as the web client, own random), rocks, and the finished village buildings.
- Colliders: terrain is one Jolt heightfield.
  - The radii are the same as the web client's `?phys=1` and the room server (shared/physics/sweep.ts): trunks 0.32 m, rocks 0.75 m, buildings use their footprint circle from shared/world/village-solids.ts.
- Hero: a CharacterBody3D capsule (r 0.35 × 1.8 m) using the game's numbers (walk 3.8 m/s, sprint 6.4, jump 6.2, gravity 18), with a third-person spring-arm camera.
  - Godot's Jolt module moves CharacterBody3D with Jolt bodies. It does not expose Jolt's CharacterVirtual class, which the web and server adapter use.
- Input (scripts/input.gd):
  - keyboard + mouse: WASD / arrows, Shift sprint, Space jump; click to capture the mouse, Esc releases it;
  - gamepad: left stick move, right stick look, A jump, L3 / LB sprint;
  - touch: left half is a floating stick (push far = sprint), right half drags the camera, round button bottom-right = jump.
- HUD in RU or EN (by the OS language).

## Live room (W-B2)
`scripts/net.gd` speaks the room protocol of docs/WIRE.md (wire v2) and nothing else:
- hello, then createRoom or joinRoom;
- snap, then frames (del/set paths), and 10 Hz poses;
- `move` / `look` / `jump` sent as room commands.

The server moves the hero; this client follows its pose. The other players get a figure with their name above it.

The terrain comes from an export for the room's seed (`room.seed`, `room.worldV`): `npx tsx scripts/godot-export.mts <seed> <worldV> [outDir]`. Without one, the HUD names the command to run.
```bash
npm run build:server && PORT=3861 node server/dist/tf2.mjs           # room server
godot --path godot -- --server=ws://127.0.0.1:3861/tf-ws --join=ABC234 --world=/tmp/out/world-v1-s<seed>
GODOT=/path/to/godot npx playwright test tests/e2e/world-wb2-crossplay.spec.ts   # web + Godot in one room, shots
```

## Run
```bash
godot --headless --path godot --import               # once, and after adding a script class
godot --path godot                                   # play (Godot 4.5+ on PATH)
godot --headless --path godot --script res://tests/test_walk.gd   # physics test, exit 0 = pass
godot --headless --path godot --script res://tests/test_wire.gd   # wire frame apply test
xvfb-run -a -s "-screen 0 1920x1080x24" godot --rendering-driver opengl3 --path godot -- --shot=/tmp/a.png --frames=40 --at=22,-62 --yaw=-2.5
godot --path godot -- --bench=1 --expect=compat/opengl3   # M1a WD bench: contract scenes, matched rows, TF_BENCH json
godot --headless --path godot --script res://tests/test_bench_stats.gd   # bench numbers = shared frameStats
```
More options are listed at the top of `scripts/main.gd`: `--world`, `--at`, `--yaw`, `--pitch`, `--walk`, `--shot`, `--frames`, `--bench`, `--spots`, `--stress`, `--expect`.

## WD bench (M1a, owner APPLE-FIRST M1)
`scripts/bench.gd` runs the one benchmark contract of `shared/world/bench-contract.ts` (also the web `?bench=1`): world v1 seed 42, scenes camp / village / forest from the export's `meta.bench` (the web picker's spots), camera 6.5 m back / 3.6 m up / 18 m ahead / 60° FOV, one orbit per scene, mean FPS, frame p50/p95/p99, 1 % low (1000 / p99), > 33 ms, first → last third, draws, triangles, memory, and the renderer that actually ran — FALLBACK (exit 3) when it is not the one asked (`--expect=mobile/metal`, or the export tags `tf_mobile` / `tf_compat` / `tf_forward` / `tf_metal`). Export presets: macOS, and two iOS bench builds (`tf_bench`: starts on launch, Copy report on screen). Device steps for Viktor: docs/perf/WD-2-3-HOWTO.md; results: docs/perf/DEVICE-2026-12.md (only device rows count).

## Measured (WORLD session, Linux, no GPU)
- `tests/test_walk.gd` (headless):
  - hero on the game's ground at spawn: dy 0.002 m;
  - stopped 0.68 m from a trunk (web `?phys=1`: 0.69 m);
  - stopped 2.65 m from a house centre;
  - open ground: 3.79 m in 1 s.
- Software GL (Mesa llvmpipe, CPU only), 1920×1080: 2.0 FPS mean with terrain LOD, 1.3 without. Headless (no render): 145 FPS. Full table, exports and the iOS status: docs/qa/WB3-GODOT-EXPORTS.md. (W-B1's "7.5 FPS" was a bench bug: Godot clamps the frame delta.)

## Exports (W-B3)
`godot/export_presets.cfg` has three presets.
- Windows: `--export-release "Windows Desktop" export/windows/TrailFrontier.exe`, about 100 MB with the pck embedded.
- Linux: `"Linux"`.
- iOS: export project only. It needs a Mac, Xcode and the Apple Team ID in the preset.

Details: docs/qa/WB3-GODOT-EXPORTS.md.

## Golden Scene contract (M1b)
`npx tsx scripts/golden-export.mts` writes `data/golden-v2-s42.json` + `data/golden-height-v2-s42.bin`: a 500 × 500 m window of the real v2 world with the camp, the lake_outflow ford and Lakeside grown to a village (market, workshop, hall, stable). It is data only until the WD-4 gate. `--golden` loads that window instead of the v1 world, and with `--bench` the bench times its 3 checkpoints (M1d). See [docs/GOLDEN-SCENE.md](docs/GOLDEN-SCENE.md).

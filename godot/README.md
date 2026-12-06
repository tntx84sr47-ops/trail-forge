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

## Run
```bash
godot --path godot                                   # play (Godot 4.5+ on PATH)
godot --headless --path godot --script res://tests/test_walk.gd   # physics test, exit 0 = pass
xvfb-run -a -s "-screen 0 1920x1080x24" godot --rendering-driver opengl3 --path godot -- --shot=/tmp/a.png --frames=40 --at=22,-62 --yaw=-2.5
godot --path godot -- --bench=10                     # FPS JSON
```
More options are listed at the top of `scripts/main.gd`: `--world`, `--at`, `--yaw`, `--pitch`, `--walk`, `--shot`, `--frames`, `--bench`.

## Measured (WORLD session, Linux, no GPU)
- `tests/test_walk.gd` (headless):
  - hero on the game's ground at spawn: dy 0.002 m;
  - stopped 0.68 m from a trunk (web `?phys=1`: 0.69 m);
  - stopped 2.65 m from a house centre;
  - open ground: 3.79 m in 1 s.
- Software GL (Mesa llvmpipe, CPU only), 1920×1080: 7.5 FPS mean, 6.7 FPS 1 % low. This is not a device number; the W-B3 FPS table comes from real exports.

## Next
- W-B2: join a live room through docs/WIRE.md instead of a static export.
- W-B3: Windows and iOS exports, plus the FPS table.

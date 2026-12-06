# Platforms: one world, every device (owner decision 2026-12-06)

Owner: the game was never meant to be browser-only; that was a temporary choice by one of the AIs. Target: PC with gaming mouse and
keyboard on a big screen, gamepad, iPad with a Bluetooth keyboard, and a plain phone for a child. Everyone plays in the SAME world
with the same account and save. The phone may get a reduced feature set (even half), but nobody is left out: the hardcore player
who plays 14 hours a day and the kid with only a phone are both first-class.

## Principles
1. One brain: game rules (`shared/`), the room server and the saves stay engine-independent TypeScript. Family worlds never break.
2. Cross-play: every client talks the same wire protocol to the same rooms.
3. Device tiers decided by the device and input, not by the account:
   - FULL: PC/Mac/Linux (mouse+keyboard or gamepad), iPad/tablet with keyboard/mouse/gamepad. All systems, PvP in Hardcore, full building, market/orderbook, high graphics.
   - LITE: phone with touch. Gathering, crafting, quests, family play, simple building, simple trade, calm/capture; no PvP; fewer physics bodies and lower graphics. Same world and friends.
   The tier is a rules flag in shared (server enforces), so a phone player can never be pulled into PvP.
4. Input layer: touch, keyboard+mouse (pointer lock, hotkeys, remapping), gamepad; switches live when a device connects.

## Client engine
The current three.js web client is kept running (it is the live game) while we decide the long-term client. Recommendation:
pilot Godot 4 as the native client for PC + iPad + phone.
- Why Godot: free and open source (MIT), no royalties, exports Windows/macOS/Linux/iOS/Android, scenes are text files that AI lanes
  can edit and review in git, and Jolt (our chosen physics) is built in and the default for new projects.
- Unreal 5: best graphics, but a 5% royalty above $1M lifetime revenue, heavy C++ and binary assets that AI lanes handle poorly, slow
  builds. Kept as the comparison point, not the plan.
- Unity: Rust runs on it, but Facepunch itself says Rust 2 will not be Unity; licensing trust risk.
- The art is our real bottleneck, not the engine: CC0 photoscans + mocap (docs/OSS-SURVEY.md) apply to any engine.

### Godot pilot (2 weeks, branch claude/godot-pilot, Lead) — decision gate for the owner
1. Load our terrain heightmap, lake, trees and the hero; Jolt CharacterVirtual movement.
2. Connect to the existing room server over WebSocket and see the same world as a three.js player (cross-play proof).
3. Mouse+keyboard, gamepad and touch.
4. Builds: Windows and iPhone/iPad; screenshots and FPS next to the three.js client.
5. Check how single-player/offline runs (our TypeScript rules inside the client vs a local server) — the hardest question, answered with a working prototype, not a guess.
Owner decides after the pilot: move the client to Godot, or stay on three.js with native shells.

## Work that pays off in either case (start now)
- Device tiers LITE/FULL as a shared rules flag + server enforcement (no PvP on LITE).
- Engine-neutral wire protocol doc (`docs/WIRE.md`) so a second client can join.
- Physics P1 server adapter in shared/physics (Node) — needed by any client.
- PC input in the current client: keyboard+mouse with pointer lock and remappable hotkeys, gamepad support.

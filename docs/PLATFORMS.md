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

## DECISION (Lead, 2026-12-06, owner delegated the choice): Godot 4 becomes the main client
- Godot 4 native client for PC (Windows/macOS/Linux, Steam later), iPad and phones (iOS/Android). Jolt physics built in.
- The TypeScript brain stays: shared/ rules, room server, saves. Godot is a client of the same rooms (cross-play with the web).
- The three.js web client keeps running as the live game and the instant-join LITE door (a child opens a link). It gets fixes, not new big features, once the Godot client reaches parity; then it is frozen as the web entry point.
- Unreal 5 rejected: binary assets and C++ fit AI lanes badly, heavy iOS builds, 5% royalty above $1M; its graphics edge does not matter while art is the bottleneck.
- Staying three.js-only rejected: no native PC/Steam experience, browser memory and input limits on the phone.
- Pilot goal: a Godot build joins a live room and shows the same world (cross-play), with mouse/keyboard, gamepad and touch, on Windows and iPhone/iPad. Result goes to the owner as screenshots.
- Offline single-player is POSTPONED (owner 2026-12-06): Godot is online-first. Offline is designed later as its own mode (see below); it is no longer a kill criterion.

## Client engine (analysis behind the decision)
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

## How offline single-player can work in Godot (Lead research 2026-12-06)
Plan A (tested first in the pilot): GodotJS (github.com/godotjs/GodotJS) runs TypeScript inside Godot 4 with V8 / QuickJS / JavaScriptCore; our shared/ rules run in the client as they do in the browser today. Risks: project says "usable but still under testing"; JavaScriptCore needs iOS 18+; on iOS V8 must run without JIT (or use JavaScriptCore/QuickJS). Licence to verify.
Plan B (if A is unstable): we embed QuickJS ourselves as a small GDExtension that only runs shared/ (no Godot API binding), talking to the Godot scene through a narrow message interface (same messages as the network protocol).
If both fail -> stop Godot work and ask the owner. Options to present then: (1) Unity or Unreal + PuerTS (Tencent, TypeScript runtime for Unity/Unreal on iOS/Android/Windows/macOS; open licence, verify), (2) three.js client in native shells (desktop app + iOS app), (3) Godot online-only with offline mode left to the web client.

## Offline mode (later, owner to confirm the design)
Lead proposal: an offline world is a separate local world, like single-player Minecraft: NPC villages and caravans are the whole economy (no global market or orderbook), and offline characters/items do not move into online worlds (no duplication or cheating). The web client keeps today's single-player until then.

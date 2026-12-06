# COMBAT (claude5) queue from 2026-12-06 — in order, one PR per stage
Context: docs/STRATEGY-2026-12-06.md.
C-A1 Finish LEAD P0-3 if not done: weapon identity — equipped weapon, damage/range/speed in HUD and tooltips, first-fight control hint (RU/EN).
C-A2 Device tiers: shared rules flag tier = 'full' | 'lite' (derived from client hello: touch-only phone = lite), enforced in room-sim: lite players never enter PvP or Hardcore arenas, are never valid PvP targets; tests incl. a lite child in a Hardcore-adjacent room.
C-A3 docs/WIRE.md: engine-neutral description of the room protocol (hello, snapshots, commands, events, versioning) from server/world/wire.ts + client/src/wire.ts, with a tiny reference client script in tools/ that joins a room and prints snapshots (proves a second client can join). Needed by the Godot pilot (WORLD W-B2).
C-A4 Physics hook in room-sim: run WORLD's shared/physics adapter on the server tick with the <=150 active bodies budget and sleep; boss/mob bodies collide with terrain and logs.
C-B1 Mob/boss AI on behaviour trees (mistreevous) + Yuka steering, reusing WORLD's adapter when it lands; calm/capture flows stay non-violent in Family/Classic.
C-B2 Physics P6 motor-driven ragdolls (Jolt): Family/Classic gentle fall/sit for calmed creatures and defeated bosses; Hardcore full ragdoll. Arrows/bolts stick into wood and bodies (cosmetic).
C-B3 Ranged realism pass: drag and gravity per projectile from data/ranged.json, crossbow vs bow feel, gamepad aim assist values for FULL tier (PC mouse = no assist).
C-B4 Snapshot interpolation review for remote players/mobs (read @geckos.io/snapshot-interpolation ideas), jitter test at 150 ms ping.

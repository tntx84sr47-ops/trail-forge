# QUEUE-COMBAT (claude5, branch claude/combat-b1)

Strengths used: authoritative netcode, deterministic simulation and replay, AI/FSM design, balance simulation, perf-bounded rendering, careful safety rules for Family mode.
Zone: shared/combat/**, shared/jacqueline.ts (assigned to you by the lead), data/mobs|bosses|arenas.json, client/src/combat/**, server/world/room-sim.ts, server/world/wire.ts, tests/b1-*, tests/e2e/b1-*.
Already done: C0 registry + Thorn Queen, C1 all 15 boss mechanics + Hardcore melee + rematch, C2 mob tactics + Rust Crew + spawn zones + Murk nests (spawn-provider.ts is the single connection point for WORLD positions).

## K1 | C3 authoritative mobs and bosses over the network
Mobs/bosses simulated only in RoomSim; compact snapshot + delta format (ids, quantized pos/yaw, state, hp bucket, telegraph phase), client interpolation/extrapolation, join-in-progress, reconnect resync. Offline players' characters stay invulnerable. Budget: <= 6 KB/s per player in a 3-player fight with a boss + 12 mobs.
Done when: two-context (host + guest) boss fight e2e at 956x440; a bytes/s measurement; desync test: server and replica state hashes equal every second for 5 simulated minutes; killing a boss on the host is seen once on the guest and the reward is granted once.

## K2 | Determinism, replay and desync detector
Record command logs per room and replay them headless; `scripts/replay-combat.mjs` checks identical state hash at the end. State hash helper exposed to TF_TEST. Add a periodic hash message server->client in dev builds that flags desync with the last 20 commands.
Done when: replay of 10 recorded scripted fights is bit-identical; an injected non-deterministic call is caught by the test; docs/B1-REPLAY.md.

## K3 | Combat feel on the client (C4)
Hit reactions, hit-stop (<= 60 ms), small camera shake (respects a reduce-motion setting if one exists), telegraph shapes drawn as the real hit area, soft family presentation (calm effects instead of damage numbers in Family), readable states for kids at 956x440. Use only existing sound banks; any new sound must be realistic (owner rule). No new draw calls beyond +20 during a fight.
Done when: screenshots of 5 representative telegraphs and hit reactions; draw-call delta measured; e2e real-touch strike/dodge in Hardcore.

## K4 | Dungeons as playable runs
Consume WORLD's `shared/world/spaces.ts` (contract in docs/world/SPACES.md when it lands; until then code against a local interface file `shared/combat/space-provider.ts`). Encounter scripting per dungeon: rooms, waves, mini-boss, boss, lantern/puzzle/rescue signals (`puzzle:*`, `rescue:*`, `lantern:*` per docs/Q1.md) emitted via emitSignal, checkpoints so Family never loses progress, co-op scaling (1-3 players + Jacqueline + a small child).
Done when: all 8 dungeons clearable in a headless script run; every `puzzle:`/`rescue:` signal used in data/quests.json is produced by some dungeon; e2e of one dungeon with two contexts.

## K5 | Combat balance simulator
`scripts/sim-combat.mjs`: headless fights for every mob and boss against cohorts (level 1/5/15/50/150 via `levelStats()`, with and without co-op, with Family/Classic/Hardcore rules). Report time-to-calm/kill, damage taken, retries. Tune data/mobs.json and data/bosses.json; Family must be non-lethal and finishable, Hardcore meaningful but fair.
Done when: docs/B1-BALANCE.md tables; assertions pinned in tests/b1-balance.test.ts (e.g. Family never ends in item loss or a hard fail, boss time within target window); scaling for party size documented.

## K6 | Live-capture and calm mechanics (the game's theme)
Review the capture/dart/calm flow for animals and mobs (data/animals.json, snapAnimal, pets): clear states (alert -> calm -> captured), failure is soft, capture odds from skill/gear via `levelStats()`, captured pets go to the Pets training on the map. Do not invent new content outside data/pets.json without noting it.
Done when: unit tests for odds and state machine; e2e real-touch capture of one animal at 956x440; docs paragraph in docs/B1.md.

## K7 | Hardcore rules and adult gate
Hardcore = adults only (PIN gate from S1; read client/src/start/** but do not edit; request hooks in docs/requests.md). Death/respawn rules: no item destruction (broken gear stays, see CLAUDE.md), corpse/loot-run design with a safe fallback, offline invulnerability, friendly-fire policy PvE only for now (PvP formulas are not live per the ChatGPT note). Write the rules into docs/B1.md and ask Viktor open questions via inbox-claude.md instead of guessing.
Done when: tests for death/respawn without item loss in both modes; PIN-gated entry verified by e2e; rules doc reviewed by lead.

## K8 | Mob AI and ecosystem depth
Upgrade perception/FSM: group roles, flee/regroup, territory, predator vs prey, day/night spawn tables per region (regions from WORLD via spawn-provider), noise/light reactions, mob-vs-mob only where it already exists. Keep per-tick cost bounded (<= 1.5 ms for 60 active mobs on the server tick).
Done when: tick-cost benchmark recorded; tests for each behavior; headless 30-minute ecosystem soak with no runaway population or empty world.

## K9 | Companions in combat
shared/jacqueline.ts and pets: Jacqueline helps calm/guard, Adam is carried and never targeted in Family, pets assist per training level. Orders (`jacquelineOrder`) cover stay/follow/guard. No death of companions; they retreat when hurt.
Done when: unit tests per order; e2e with Jacqueline during a boss in Family; never-targeted assertion for the child in Family/Classic.

## K10 | Boss-quest integration and rewards
Map the 5 bosses without quests (see Grok suggestion in coord/HANDOFF.md) to quest steps by proposing edits ONLY to the `boss:` goal lines in data/quests.json in a separate small PR for lead review; reward policy from docs/Q1.md; rematch rewards never give grade-4 loot outside the ITEMS loot rule (ask claude4 via inbox for the loot-grade function; do not invent one).
Done when: test that every `boss:<id>` has exactly one quest consumer or an explicit "optional" flag; chapter walk-through in e2e for one boss.

## Audit tasks (when K1-K10 are done)
- A: no combat code path uses Math.random or Date.now (grep + test).
- B: profile one boss fight; remove per-frame allocations in client/src/combat/**.
- C: write docs/B1-HANDBOOK.md (how to add a boss, mob tactic, telegraph safely).

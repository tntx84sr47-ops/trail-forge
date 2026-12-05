# B1 handbook: adding a boss, a mob tactic or a telegraph safely

COMBAT lane (claude5), audit C, 2026-12-05. What lives where, the rules every change keeps, and the tests that catch a mistake. Background: docs/B1.md (stage notes K1–K10), docs/B1-BALANCE.md (numbers).

## The rules (owner decisions, checked by tests)
1. **Family and Classic never harm anyone.** Calm bars, fatigue, telegraphs only. The single gate is `gentle(state)` in `shared/combat/rules.ts`; never test `familyMode` directly. Harm (hp) only when `!gentle(state)`, which means Hardcore: Family off plus the adult unlock or `combat.hc`.
2. **No gunpowder, no firearms.** Melee, bows, crossbows, nets, lassos, slings, darts and light only. `HitHow` in boss-kit.ts lists the allowed ways. Bows, crossbows and melee are Hardcore-only (`hitMobAt`).
3. **Deterministic and server-authoritative.** No `Math.random`, `Date.now`, `performance.now` or `new Date` in `shared/combat/**` (scanned by tests/b1-audit-determinism.test.ts). Timers run on `dt`. Memory lives in plain JSON on the creature (`b.m` for bosses, `m.k` for mobs), so it saves and travels over the wire.
4. **Offline characters are invulnerable and do not count.** Use `live` (bosses) and `playersOf` (mobs). Never pick a target from raw `state.players`.
5. **The child is never a target in Family or Classic** (`targetable()` in companions.ts). Adam is never a combat member.
6. **Telegraph minimums:** Family ≥ `FAMILY_MIN_TELE` (1.2 s), Hardcore ≥ `HARDCORE_MIN_TELE` (0.6 s). They are applied in `teleFor` (bosses.ts) and `teleSeconds` (mobs.ts); do not bypass them.
7. **Quest coins come once, through the quest; arena loot comes every finish** (OD-1, owner 2026-12-05). `payBoss` in arenas.ts calls ITEMS `bossReward` / `grantBossReward` (shared/loot.ts). ITEMS owns the numbers: coins, materials, gear odds and pools, grade ≤ 3. COMBAT adds two rules: the first finish always drops gear and pays no coins (its quest pays). Every roll is keyed by the saved finish number (no reroll on reload). Change the numbers only in loot.ts, through ITEMS.
8. **Nothing is ever lost.** Stolen items drop where the thief is calmed (`dropLoot`). Knock-outs keep the inventory (hardcore.ts).
9. RU/EN only for any text. Any new sound must be realistic; existing sounds stay.

## Add a boss
1. **Data:** `data/bosses.json` needs one entry with:
   - `id`, `driver` (`combat` | `puzzle` | `story`), `quest` (consumer quest id or null), and `optional` (the reason, when no quest step waits on `boss:<id>`);
   - `calm`, `hp`, `walk`, `sight`, `arena`, `phases` (two bar fractions), `staggerSec` / `staggerMul`, `phaseSec`;
   - `attacks[]` (each: `shape` circle/cone/strip, `radius`/`length`/`angle`, `range`, `fatigue` (Family), `dmg` (Hardcore), `tele`/`teleHC`, `recover`, `fromPhase`). Puzzle bosses have `attacks: []`.
   - K5 balance: fighting bosses carry calm ×2.5 and hp ×3 over first-pass numbers. `spawnBoss` adds +50 % bar per extra member.
2. **Arena:** `data/arenas.json` gets `{id, x, z, radius, region, chapter, driver, space}`. Positions follow data/world-map.json, which belongs to the WORLD lane, so ask them to move the map.
3. **Mechanic (optional):** create `shared/combat/boss-<id>.ts` exporting a `BossMechanic` (boss-kit.ts) and add **one line** to `MECHANICS` in bosses.ts.
   - Hooks: `init`, `tick` (return `'hold'` to pause the attack machine), `hurt` (scale incoming calm; 0 means a shrug event), `strike`, `afterAttack` (`'stagger'`), `speed`, `finish` (`'calmed'` for bosses that are never slain), `stations` (a pure function; the client draws them).
   - Import only from boss-kit.ts and types, so there is no cycle with bosses.ts or mobs.ts.
   - Use `c.hurt()` to change the bar. Never write `b.bar` directly: phases and finish events would be skipped.
4. **Quest:** either one quest step waits on `boss:<id>` (data/quests.json is the lead's / Q1's file: add the `boss:` goal as an alternative goal of an existing step and claim it in HANDOFF, as K10 did) or the boss carries an `optional` reason. tests/b1-boss-quests.test.ts fails otherwise.
5. **Client:**
   - The model and recipe live in `client/src/mobs/**` (art lane, ChatGPT/Grok). `createBossView(id)` returns null until it exists, and boss-render skips the boss.
   - Stations are drawn by `client/src/combat/boss-stations.ts` (color per `kind` in `COLORS`).
   - Sounds are in `client/src/audio/**` (Grok).
6. **Tests to add:** a test in `tests/b1-*.test.ts` covering:
   - Family: finished as `calmed`, no hp change on anyone.
   - Hardcore: harm only there.
   - The mechanic's summary works: stations, `hold`, shrug.
   - The telegraph stays ≥ the minimum.
   - Offline members are ignored.
   
   Add an e2e for anything visible, with screenshots at 956x440 in docs/shots/.

## Add a mob tactic
1. `data/mobs.json`: the mob's `role` names the tactic. Also `kind` (touched / murk / cave / crew), `calm`, `hp`, `walk`/`run`, `sight`/`hear`, `lightFear`, `attack` (same shape as a boss attack), `pack` [min, max], `spawn` (day/night/nest), and `zones` for where it appears.
2. `shared/combat/tactics.ts`: add an entry to `TACTICS[role]` with the hooks you need:
   - `pre` (handled this tick);
   - `goal` (where to go while approaching);
   - `attackDur` / `attackStep`;
   - `onStrike`, `onHit`, `onNotice`;
   - `onEnd` (give back anything carried).
   
   Memory goes in `m.k` through the helpers `mk` / `kNum` / `kStr`. Events use the `ev()` helper (the type `'mob'`).
3. **Keep the ecology hooks intact** (ecology.ts):
   - pack tags `k.pk` / `k.pn`;
   - `alertPack` when noticing;
   - `packLoss` when a member finishes;
   - `overLeash` (45 m) while chasing;
   - `homeStep` while idle.
   
   Dungeon mobs carry `k.dg` and ignore the leash.
4. **Family:** a tactic may move, steal or soot, but never take health or destroy. Building damage happens only through `applyBuildingDamage` in Hardcore; a mound or soot is the Family version.
5. **Cost:** tickMobs with 60 mobs stays ≤ 1.5 ms median (tests/b1-ecology.test.ts). Use squared-distance pre-checks; no per-tick arrays in hot loops.
6. **Tests:** tests/b1-tactics*.test.ts style: the behaviour, its Family form, the loot coming back, and the network replica (`combatWire` round-trip) if you add fields to `m.k`. Keep `k` keys short: they go over the wire (K1 budget: 6 KB/s per player).

## Add or change a telegraph
- **Shapes:** `circle` (radius around the aim), `cone` (radius plus `angle`), `strip` (`length` × `radius`, along the yaw). `inShapeAt(aim, attack, x, z)` in mobs.ts is the single hit test. The client decal (`client/src/combat/tele-shape.ts`) draws from the same numbers, so what you see is what hits.
- **The aim is frozen** when the telegraph starts (`m.aim` / `b.aim`). Players dodge by leaving the drawn shape, and companions hop out automatically (companions.ts `dodge`).
- **Timing:** `tele` is for Family/Classic, `teleHC` for Hardcore. Both are clamped to the minimums. In Family, `fatigue` replaces `dmg`.
- **Feel:** hit-stop, squash and shake come from `client/src/combat/feel.ts` on `mob` / `boss` events. Shake is never used in Family or with reduced motion.

## Client render rules (audit B)
- Renderers run every frame: reuse objects (one `Set` of alive uids, scratch `THREE.Color` / `Object3D`, a pose per creature in `Smoother`, a scratch `Body` in `applyFeel`). Use no closures, `slice`, `map` / `filter` or `new THREE.*` in `update()`.
- Profile with the CDP sampling heap profiler, including GC'd objects (`HeapProfiler.startSampling` with `includeObjectsCollectedByMinorGC/MajorGC`). At a Hardcore Tinnik fight, client/src/combat allocated 181 KB per 15 s before audit B and 148 KB after (≈ 0.3 % of the page's allocations). The rest is V8 boxing of numbers written into pose fields.

## Checklist before a PR
- `npx tsc --noEmit -p .` and `-p client`, `npx vitest run`, and `npm run check:photos`.
- e2e for the lane (`tests/e2e/b1-*.spec.ts`) plus `t29-smoke`, with screenshots in docs/shots (look at them).
- Hot files (create-game.ts, types.ts, index.ts, save.ts, main.ts, hud.ts): hook lines only, inside `// ==== COMBAT ====` markers, ≤ 10 per stage, listed in the PR.
- One line at the end of coord/HANDOFF.md; update only the COMBAT row (T-38) in coord/TASKS.md.

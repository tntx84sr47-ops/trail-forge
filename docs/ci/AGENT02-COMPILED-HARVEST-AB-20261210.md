# Agent02 actual compiled-game harvest and craft A/B (2026-12-10)
## Provenance
Official Pages artifact 16472310479, run48679141480, exact main b138a2c98e92843b44c204a3ea1627e14a136618. ZIP bytes 52289971, SHA256 07504f517f86bd0938ad6b23b1204fb6a18f049239cab53d769e046b57b88c44 verified against GitHub artifact collection. Extracted artifact.tar; actual game/assets/create-game-BSKN8Lva.js, Node22.16.0. Original SHA256 a04f7acfc39427cba0ea599a6701348639b54540cc083cf74a0f100503d5e6f0; sourcemap shared/create-game.ts actual git hash-object 3afa35b42d825b4d216e518b8d3f46e56134cd8e. Local candidate mechanically translated existing review patch, same anchors and hash as W2-02 previous evidence (37647182a085a5e3ab66d4a7bed0e9ce309e5bf7c98743f7446e9415a727cba7). No source rebuild, no production patch.
## Actual new execution
Direct compiled createGame({seed,mapId:'moontrail',worldV:1}), actual addPlayer('guest',{profile:'adult',char:'hero'}), host p1. Date.now pinned at1796866692779, +50ms per real game.step(). Place guest 1m from first live tree, 600ms settle, action as guest, 6000ms. Live mode: ground wood drop exists; place guest at that drop (fixture teleport, NOT pathfinding/touch proof), advance600ms. Legacy-test mode: globalThis.__TF_INSTANT_DROPS=true, no ground drop. Check guest wood24->25, host wood24->24, hunger99.868->98.416 (live) or98.548 (instant). Queue craft_plank qty1, after1000ms queue1, after25000ms guest plank0->2, queue0, host queue0.
| seed | baseline live | baseline instant | candidate live | candidate instant |
|---|---|---|---|---|
|50267|pass|pass|pass|pass|
|56584|no tree|no tree|pass r24|pass r24|
|55581|pass|pass|pass|pass|
12 actual independent simulations: baseline4/6; candidate6/6. Original direct action without pickup or instant flag emitted gatherHit/wood qty1 but bag unchanged, correct live ground-drop semantics, NOT inventory defect. First harness instant-mode attempt accessed undefined drops, corrected to (state.drops??[]) before final rerun. No hidden flag for live-mode cases. Both host/guest slices in one simulation; no actual Hub, sockets, RoomSim, Vitest, network replication, browser or device acceptance. Fixture position mutation proves pickup logic, not actual walking.
## Browser attempt
Git ls-remote failed DNS exit128. Local Chromium144 launched using Playwright; real game archive served by loopback HTTP, but navigation rejected ERR_BLOCKED_BY_ADMINISTRATOR. No bypass, no browser render or two-context claim. No network server boot attempted.
## Next
LEAD/W2-02 can use this actual kernel evidence to prioritize existing explicit-seed A/B runner (still needs approved full Hub/Vitest execution). Preserve old saves, no automatic migration. LIVEOPS separate two-phone acceptance on suitable approved host. Keep prior green Nightly receipt distinct from this candidate. No deploy, workflow dispatch, main or W2-02 branch changes.

# Agent02 — crisis regression gate for capacity-aware caravan dispatch
2026-12-11. DO NOT merge dispatch patch 2f958648fb5174ae6be372d92bbda0359bd2173b as an accepted economic improvement yet.
## Provenance
Actual local Node22.16.0, same archived official Pages artifact16472310479/run48679141480 exact b138a2c98e92843b44c204a3ea1627e14a136618. Verified original create-game-BSKN8Lva.js SHA256 a04f7acfc39427cba0ea599a6701348639b54540cc083cf74a0f100503d5e6f0, control instrumented dispatch 1b2d7f22f207905ee88e789bb67ca1a76dbcf44043b68a46beb2966729fe32b8, capacity cbf7cbde035aad471a1b1f0231ecc85694ad23bbadb2a1c39d48e2d3be4da5c0, as prior receipt5629b7a. Both already include lossless arrival. Latest inspected main at preceding turn a34c5461ad03992463c057b7cd5e502d228c12ec sim.ts a38ec95e0a4cc34269b83cce7a45ad1287820e4d, not latest full build proof.
## Actual isolated dispatch checks
Append export {cy as crisisDispatch}; to each verified compiled copy. Direct actual function invocation on game state, fixed ctx.rng.next()=>0, simTime0, fixture stocks/foodDays/relations/project/inbound. Two maps V2 x seeds17/42/56584 x 2 variants x9 scenarios=108 final observed checks. First run failed competition expectation: other truly empty urgent village ranks higher than full urgent target. Changed fixture to other foodDays4 (synthetic nonurgent deficit) and corrected expectation; reran72/72 food scenarios and36/36 construction scenarios exit0. Scoped food/wood stock+in-transit quantity conserved after each direct dispatch.
| Scenario | control new load | capacity new load |
|---|---:|---:|
| Empty target, urgent |20|20|
| Empty target, inbound25, cap40 |20|15|
| Stock13, inbound25, cap40 |20|0|
| Stock40/cap40, synthetic foodDays2 |20|0|
| Full urgent target vs empty nonurgent target |20 to full|14 to nonurgent|
| Four active caravans |0|0|
| Roof wood shortage, no inbound |20|20|
| Roof wood shortage, inbound35, cap40 |20|5|
| Roof sufficient stock40/cap40 |0|0|
Each row repeats in six independent worlds per variant. FoodDays synthetic fixtures isolate policy, not actual population crises. Construction roof fixture uses actual projectShortage. Minimum cargo3 and global slots4 unchanged.
## Actual whole-game crisis soak: candidate regresses one world
Four runs, 12000 actual game.step each at fixed50ms, 600 sim sec/run. Seed17 Moontrail V2, seed42 Florida V2, both variants. Only initial fixture intervention: set Ridge stock.food=0 before first step. All other production, consumption, construction, caravan movements, RNG natural. FoodDays recomputed by actual simulation; measure every step. No fixture teleport/funding.
| map | variant | launched | overbooked at dispatch | arrived | overflow arrival | Ridge foodDays<3 time sec | Ridge end food |
|---|---|---:|---:|---:|---:|---:|---:|
| Moontrail17 | control |11|6|7|4|150.75|37.364875|
| Moontrail17 | capacity |9|0|5|1|229.30|44.536758|
| Florida42 | control |11|5|7|2|99.50|57.654067|
| Florida42 | capacity |8|0|5|1|99.50|48.546050|
All arrival credits exact; no dispatch overbooking in candidate, but later overflow still possible. Moontrail candidate spent1571 additional ticks (78.55s,52.1%) below foodDays3. Both initial urgent sends20 at t0.05, same supplier per map; later trajectories and RNG diverge. Candidate recovers by end but tradeoff is unacceptable to claim better crisis response. No food<=1e-6 after first tick (passive production); this is initial depletion/low coverage, not confirmed famine deaths. Do not infer causal mechanism solely from aggregate time; trace arrival ETA, dispatch slots, subsequent food production and RNG next. Florida time unchanged. No whole economy ledger proof.
## Reproduction and receipts
Direct checks: use prior dispatch variants with export cy as crisisDispatch appended; create fresh worlds, clear projects, set stockCap120, stock food48/wood40/stone28/fiber22/hide12, foodDays15, all relations0, atWar=false. Target=first village, donor=second, competitor=third. Target cap40, food0/days0, donor food100; inbound fixtures from donor to target; for competition target food40/days2, competitor food0/days4. For construction target wood0, donor wood100, target foodDays15, existing warehouse (or first building) roof stage with project need8wood/6fiber, empty delivered, target fiber22. For actual crisis soak use prior /tmp/agent02-dispatch.mjs harness exactly except insert `const target=g.state.villages.find(v=>v.id==='ridge');assert(target);target.stock.food=0;` immediately before `const snapshots=[];`, run control/capacity 17 moontrail 12000 and 42 florida 12000.
Local harness hashes food e8a7e24e17af3b18c3146e6c876e99f1835189b830c0485d8ffdd7c3a3aff4a2, construction c7e94b8feb69f3fb98375ab57142d557df1d7cf4d190123bd22d5c1495cf7701, soak31f38ef421007127dc5ffcbc0c508fc39292157dea9caa85f5412e07a5316cd9. Logs food ce6272c9ddf183eb26cb8c09bc04f5d5dbd80f9cdb50ee2ba10c1b4e12773dd1, build5ecb27939401ed4becd89ee97f603ea3a194937b387887f0d3f62817e4cd709a, capacity17 c5bb588cfafe0c47e54440ab35fd8c6d1309a87e1761515c90c4909721398858, capacity42 85490ac32788a4fcee760717b6d53ddb9abd53bd84a57e12a8fe0fb3a5f5494f, control17 5fa77e1f5f7a1724d0127f16022e86ca11071b6426ffe0cae8f34de99e8c3be8, control42 5d830fe66a0e8183c677caafbffd14dd80d7fff4f3e49b56495bc5283765c21e. Local only.
## Decision / next
Keep prior lossless arrival candidate independently reviewable. HOLD dispatch capacity candidate until crisis regression assessed. Next compare arrival ETA-aware donor ranking for urgent needs, trace four slots, estimate food coverage at arrival and prioritize real shortage. Do not add currency, alter production rates or bypass all capacity gates. Source/owner review, more seeds, source tests, save/restore, no new competing subsystem. No main, other branch, CI, deploy or actual network/device changes.

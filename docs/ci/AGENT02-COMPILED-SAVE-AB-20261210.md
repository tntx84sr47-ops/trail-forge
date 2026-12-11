# Agent02 actual compiled game save / mid-craft restoration A/B
2026-12-10 ET. Extends AGENT02-COMPILED-HARVEST-AB-20261210.md. Same exact official Pages artifact16472310479, run48679141480, b138a2c98e92843b44c204a3ea1627e14a136618, ZIP SHA256 07504f517f86bd0938ad6b23b1204fb6a18f049239cab53d769e046b57b88c44 reverified locally. Node22.16.0. Verified original compiled module SHA256 a04f7acfc39427cba0ea599a6701348639b54540cc083cf74a0f100503d5e6f0 and local mechanically translated rescue candidate SHA256 37647182a085a5e3ab66d4a7bed0e9ce309e5bf7c98743f7446e9415a727cba7. Actual execution, not source build or Hub replay.
## Procedure
Fresh V1 Moontrail game, actual guest added; Date.now fixed1796866692779 with +50ms each game.step. Live ground drops (instant flag false). Fixture positions guest near tree, harvest, place at wood drop, advance pickup; queue one craft_plank, advance1000ms. Serialize during pending craft. Restore into same factory/seed; compare projected resources/drops, both inventories/queues, guest online/position, rng/villageRng/uid exactly. Mark guest offline, advance3000ms, verify position unchanged, mark online. Advance25000ms, check guest two planks, host zero, queue empty. Save completed state, restore, compare same projection, advance another25000ms, verify no duplicate planks. This is direct simulation setOnline, not socket reconnect. No claim of byte-identical whole snapshot.
## Actual results
| Case | Trees | Pending queue before and after 3s offline | Planks guest / host | Midcraft JSON bytes |
|---|---:|---:|---:|---:|
| original 50267 |25|1 / 1|2 / 0|92733|
| original 55581 |60|1 / 1|2 / 0|115817|
| candidate 50267 |25|1 / 1|2 / 0|92733|
| candidate 56584 |7|1 / 1|2 / 0|66802|
| candidate 55581 |60|1 / 1|2 / 0|115817|
Legacy original snapshot -> original and candidate restoration: compare same projection after deserialize, all three passed; trees25/0/60 respectively, including no implicit repair of legacy tree-less world56584.
Depleted candidate snapshots: set every tree hp=0 and respawn=123, serialize/restore, projection identical, zero live trees across three seeds (tree counts25/7/60).
Wrong world version: original and candidate V1 snapshots refused by V2, V2 serialized state unchanged on refusal (2/2).
TOTAL 13 passed, 0 failed. Real local Node process exited0. Tests limited to three seeds and direct room-style serialization; not solo save/load, collision/pathfinding, wire replication, server backup persistence or device tests. Snapshot byte counts are raw JSON, not compressed save-code budget. Old tree-less snapshot remains tree-less, so existing-world remedy requires distinct approved policy, do not silently migrate.
## Next
Existing review-only rescue/explicit M5 runner remains pending full Hub/Vitest on approved private host. Current main8ac005b94ca5c30fdf75b1d41b9a546e2ca21d1f Tests48684661104 success, separate SHA from this compiled evidence. No changes to main, W2-02, production CI, or deployed game.

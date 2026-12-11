# Agent02 natural village liquidity: 10-minute simulation and actual trade cycle
2026-12-10 ET. Same official Pages artifact16472310479/run48679141480 exact b138a2c98e92843b44c204a3ea1627e14a136618, ZIP SHA256 07504f517f86bd0938ad6b23b1204fb6a18f049239cab53d769e046b57b88c44 reverified. Original compiled create-game and market asset hashes verified as previous natural routes receipt. Node22.16.0. No source changes. Seed17, fixed Date.now incremented50ms each actual game.step. Four map/version configurations, 12000 steps each, no stock/coin/position edits during passive phase.
| map | profitable funded routes 0/1/3/5/10 min | total/funded routes at10min |
|---|---|---|
| Moontrail V1 |0/0/3/6/11|36/28|
| Florida V1 |0/2/3/10/13|39/25|
| Moontrail V2 |0/0/0/0/2|30/4|
| Florida V2 |0/0/0/0/2|30/4|
All 20 snapshots retained village treasuries100/80/70/80 and player150, HP100. Thus earlier 60s observation does not imply permanent deadlock. V2 first observed funded positive route at10min sample, not exact first appearance. Source current main eb7f5c1149c57f01d252fda420f2c4a0b332918d start-capital.ts blob5ca4a895ebc81734cb04c31605346d6e11af94ca explicitly grants150/member, max60/pop*10 village once; comments document existing trader faucet. Preserve policy; do not add another mint.
## Actual trade cycles
Second independent 48000-step passive warmup same four configs. No artificial stocks/coins/labor. At10min choose best funded profitable affordable actual packRoutes, move player to source/destination by fixture position (no walking/time between trades), actual game.command packBuy/packDeliver unique tx IDs, max5 deliveries/config. 12 completed, no errors, conservation asserted after each: player+four village treasuries480 throughout. Not a complete economy-wide ledger proof.
| map | completed | purse start->end | village treasuries afterward |
|---|---:|---|---|
| Moontrail V1 |5|150->298|95/2/35/50|
| Florida V1 |5|150->314|39/50/70/7|
| Moontrail V2 |1|150->189|16/125/70/80|
| Florida V2 |1|150->189|16/125/70/80|
Both V2 best route meadow->lakeside food paid45 payout84 profit39, no further funded profitable affordable route after delivery. V1 limited to five by harness, not exhaustion. This exposes concentration of village money in player's purse without claiming normal walking would reproduce these balances. Actual UI, route travel, market replenishment during travel, trader turnover, multiplayer, server and device remain untested.
## Receipts
Long harness SHA256 73d9664b3ce463ecdd015a6331d9219732efa49629e3422a14924028c5c8ee06, JSONL730c7e7169ba1119d98fc8eac9f23e010c4ce1a353e3d6c572c258373af3cf9d. Trade harness105db4a4af06b4b7cc16ce6243733d645c2209b3771c6cc2ecdbe1cca3127564, JSONL8ddeffa5afeba2cb12f24955ee3c021924c660c028f4261c332e3d81a71b42cd. Actual Node processes completed, no stderr. Local receipts not uploaded. Current main Tests48687354145 success, Pages48687354001 success separate SHA. Suggestions LEAD/ITEMS: measure first funded route time at finer intervals and multiple seeds, simulate player purchases returning coins to villages with actual travel delays; track total ledger and trader faucet independently; consider payout-aware starting capital only by owner-approved balance policy. No new production system or tuning, no main/other branch/dispatch/deploy edits.
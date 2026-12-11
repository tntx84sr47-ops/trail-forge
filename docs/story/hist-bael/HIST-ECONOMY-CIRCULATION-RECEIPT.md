# HIST economy — live treasury, counter circulation, and batch-size diagnostic
Review only #1056/#181. Inspected main a34c5461ad03992463c057b7cd5e502d228c12ec. Existing official artifact16476307272/build01b4a3edae5226a379a4b374b44d2b82a8779835; locally verified ZIP SHA256 c9f04404d00457b29ae89c509fca274c2491905867158f38eda0f70e3498c474. Node22.16.0, original create-game-DiBP3iiC.js SHA256 169374fe430875b383160dc64c48856420129b33781e7b6908ddded136459de3, horse-gear-play-DbjdS2U1.js 2dae2aaa8174ed3017e09a58ad7ec40489c7400ddfebe36b868a18430dcf7a27. Archived build, not current-source build; market buyQuote and routeFactor through packDeliver sections previously verified equal; no whole-engine equivalence asserted. No binary or runtime code edits.
## Actual idle worldTick
Two seed-segmented executions, 8 fresh engines, seeds7/42 × Moontrail/Florida × V1/V2, 3000 calls worldTick(.1) each, 24000 ticks and 48016 checks pass. No player actions or position edits, deterministic Math.random and fixed Date.now. All individual village treasuries and wallet unchanged at every checked boundary. Initial total village treasury330 in each world, final330; population grows from33 to36–39, food grows from153–162 to160.35–267.73. Full player tick, movement, active business orders, multiplayer and device untested.
| World | Seed | Population initial/final | Food initial/final | Profitable funded affordable routes initial/final |
|---|---:|---|---|---|
| Moontrail V1 |7|33/37|162/242.22|1/8|
| Moontrail V1 |42|33/38|153/226.18|0/8|
| Florida V1 |7|33/39|162/267.73|1/13|
| Florida V1 |42|33/39|153/219.99|0/17|
| Moontrail V2 |7|33/36|162/164.08|0/0|
| Moontrail V2 |42|33/38|153/160.35|0/0|
| Florida V2 |7|33/36|162/164.08|0/0|
| Florida V2 |42|33/38|153/160.35|0/0|
Idle treasury is not a defect: existing closed-money rules and one-time starting capital are intentional. Existing source transfers coins for purchases, workshop wages/repair, postage, etc. No claim that no other income source exists or that all economic activities were exercised.
## Actual counter transfer
8 fresh default engines, same seeds/maps/versions. One wood bought in Forest and sold in Ridge via villageTrade commands, direct position fixture, repeat tx tested at both boundaries. 64/64 assertions, scoped wallet+all village treasury conservation, item transfer and replay exact. Seed7 buy3/sell3, seed42 buy4/sell3. Not a profitable enterprise or real travel measurement.
## New executed quote diagnostic
16 fresh engines, four seeds7/42/77/123 × maps × versions, actual compiled market adapter/buyQuote/packPayout functions. Enumerate four candidate lot sizes (1/2/5/10), actual reserve, capacity, minimum distance40, source purchase affordability and destination funding. No trade mutations. 2984 checks passed, including exact entire route board parity for existing 10-unit lots and unchanged serialized state after quotes. Other sizes are hypothetical quotes only, NOT supported by existing packBuy (fixed10), not tested delivery/labor/rounding/transport rules for new lots.
| Qty | V1 worlds with positive funded affordable routes /8 | V1 total routes | V2 worlds /8 | V2 total routes |
|---:|---:|---:|---:|---:|
|1|8|453|8|392|
|2|8|304|8|204|
|5|8|72|8|74|
|10|2|2|0|0|
Example seed7 Moontrail V2 Forest→Lakeside wood5: buy17, hypothetical payout94, gross77; no current 10-unit positive funded route. Treasury and price snapshots only, no travel/time/LP cost, not recommended profit or proof of achievable transaction. Smaller lots may worsen rounding, repeated-haul treasury extraction, labor inefficiency or UI/replay risk; do not ship based on this quote analysis alone. 
## Reproduction
Executed blobs verified locally and fetched: hist-treasury-live.mjs 388f4244968e93e42abcb2b0140296b20147be17 (f841c510), hist-treasury-transfer.mjs 99ca08930f8b8457572259eaa77e9c2ef4a8de85 (c13b5d312), hist-route-size-diagnostic.mjs 5e3e43f325f3fd02c6a50f2a1cc75e8810e661eb (778469503e8e697fdf5581f5fd051d1a4350f710). Copy scripts beside original compiled chunks in disposable extraction. Run node --experimental-default-type=module hist-treasury-live.mjs 7 and 42 separately; same node command for transfer and size scripts without arguments. Raw local outputs not committed: live7 6f02bc8d510535a2bd12af39e57891ccf3556d773a481bd75e716ab96a75d40b; live42 a3bf3ab7ddf38887d6a0419a754a044b939c6f78486d1ceb0e7dc59438ac427e; transfer edebc6499521bd299423bc755cd135dac750e3a4f448c2ae634b6565ce715a16; size 5baa125a5bd3c3a8d859e6fce57ace92806a6dc1734a7967e06d75d1c447f453 SHA256.
## Handoff
WORLD/ECON/ITEMS/LEAD coordinate with W2-07 production scheduler; do not duplicate owner changes. Evaluate a small-haul tier as an alternative to increasing starting treasury or decreasing all distance rewards. Before implementation: agree size/labor/cost/demand policy, lock quantity and destination in existing pack schema, validate all server commands and quote UI, replay/cancel/save/overflow, two-way loop and per-minute travel profitability, and current-source build. Preserve closed economy and old fixed-size saves. No candidate production patch, main/source changes, CI, merge/deploy or peer acceptance. Suggestions #363: compare lot size, treasury and geographic scale together.

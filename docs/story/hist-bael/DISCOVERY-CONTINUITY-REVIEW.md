# Historical exploration continuity — review checkpoint
Status: REVIEW ONLY. Main base 271c809ad04a64f2213891d4159ee8c93fcb99ec. Test commit a67bf89508fee42787dbab2aec9f6fa3e0a09df2; blob 9283c34c6b8c68d60c6ea8c6444c0bbac6f95540. Parent #1056, #181; suggestions #363. Separate review branch because the historical integration branch advanced concurrently. No runtime writer rights transferred.

## Evidence
14 source comparisons against pinned main; source-derived JS functions executed and replayed from committed blob in V8. 6898 successful isolated assertions, 0 failed; 57 static POIs, 3249 ordered two-member pairs. Synthetic signposts, simplified tick and JSON state clone, not real game, multiplayer, save code, room snapshot, device or Node runner proof.
Source pins:
- shared/travel.ts: 26c0311900a05123a31c6f2a17eb2fef1712c32f
- shared/courier.ts: 6bd0de23ba8dd56f668a1e29e3391a7761cedf97
- shared/professions.ts: db459fbfcd58f713f818472cab9eea578aa01fb4
- shared/create-game.ts: 3afa35b42d825b4d216e518b8d3f46e56134cd8e
- shared/save.ts: b9cf11e80c6045b27a4669d0592633932f463505
- shared/migrate/items-save-guard.ts: e63c8bccd23274a8bb1abe4d949791e7dc6e0289
- shared/market.ts: 202d19663a477432504058b7e5d42fa1d4b0e3ee
- data/world-map.json: 566090decf33fca3904b9d5405588c851125fda9

## Findings and proposed decision
- Family owns discovered keys; actual tick pays active member only for appended keys. Do not add a second XP system or camera-based discovery. All ordered pair checks match this in synthetic state.
- NaN/undefined coordinates in the helper bypass the greater-than distance comparison; all 57 POIs and 171 XP in a synthetic empty world. Infinity does not. Save import guard already rejects malformed position, so normal-input reachability remains unknown. Candidate: finite-coordinate guard before discovery, retain valid legacy semantics. Verify other restore paths and normal gameplay.
- Missing market: first discovery records key and pays nothing, retry after market restored pays nothing. Verify if invariant guarantees market before tick; don't retrospectively mint XP without owner policy.
- Cap: starting 299, helper reports 3 but stores 300 (actual +1); existing caller ignores return. Verify other callers before changing return contract. Preserve discovery count independent of rank.
- Combined map tags are not necessarily world isolation; never filter legacy POIs by mapId until WORLD confirms policy.
- New historical atlas should bind stable approved identifiers to known locations. Discovery requires real avatar proximity; journal observation is separate from quest completion, payment and artifact custody. Preserve household sharing, private access, save migration and RPG/nadir camera parity.

## Private acceptance gate (NOT RUN)
| ID | Procedure | Pass |
|---|---|---|
| DC01 | Real v2 game movement to known POI, drain events | once-only keys, correct XP |
| DC02 | Repeat walk and stationary ticks | no duplicate reward |
| DC03 | Join second member, travel through known place | no duplicate XP; shared key |
| DC04 | New POI by second member | correct recipient only |
| DC05 | Simultaneous approach under server tick order | one authoritative winner, no double payment |
| DC06 | serialize/deserialize room, rejoin | keys and per-member XP preserved |
| DC07 | export/import actual legacy save | no migration to historical profile |
| DC08 | malformed saved position via supported import | rejected or repaired; no global reveal |
| DC09 | actual internal invalid-position regression fixture | no reward; no crash; no source exploit claim |
| DC10 | world version mismatch | existing guard preserved |
| DC11 | market unavailable fixture | explicit invariant or reviewed no-loss policy |
| DC12 | XP at 299 and 300 | cap and counters accurate; return contract reviewed |
| DC13 | camera nadir zoom and pan | no remote discovery, hidden UI remains hidden |
| DC14 | approved historical home-market-workshop route | real contact and known-place markers |
| DC15 | device disconnect/reconnect | no extra quest, items, XP or coins |
| DC16 | combined-map policy agreed by WORLD | legacy map semantics unchanged |

## Handoff
Existing WORLD/ITEMS/LEAD/QA owners retain all runtime code and integration. Proposed first patch after actual regression and owner agreement: only reject nonfinite x/z before updatePoiDiscovery or upstream discovery tick, then rerun legacy world and private room tests. Market and cap policies separately reviewed. Do not enable historical map or change main, production save, deployment, or owner-approved release gate.
Suggestions #363: test with actual game API and private build, use existing discovery authority, promote only a first walkable quarter once contacts and continuity pass. Historical georeferencing remains separate.

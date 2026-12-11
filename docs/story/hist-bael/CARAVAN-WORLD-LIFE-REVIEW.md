# HIST-WORLD-LIFE: caravan arrival, cargo and visible trade
Review only; parent #1056/#181. Source main 69b874b2316c5b54d492aa8951734229ed056d58, shared/villages/sim.ts blob a38ec95e0a4cc34269b83cce7a45ad1287820e4d. Test cde93efd2d21252ffdcca11dce68252b07dce686, blob 23324f7fd1bc8d4c07e10e6e2afe4edf2f504da1. Existing WORLD/ITEMS/LEAD retain runtime authority. Distinct from dynamic clock and prior NPC contact review.

## Executed evidence
4000 combinations of distance 0.1–40 fixture metres (0.1 increments), horse/foot, five dt values 0.05–2s. Source-derived JS legacy and candidate in V8, rerun after commit. 26 legacy cases do not arrive by 5000 ticks, all horse at dt2. Candidate 0 failed assertions across 4000 combinations plus 41 capacity checks. At distance3.2m legacy oscillates, candidate arrives after two calls. No actual createGame, terrain, route, Godot, Node, network or device replay. Sample frequency is not game incidence.
`catchUpVillages` calls tickVillages with step2, which calls tickCaravans. This is a plausible actual path; confirm via private harness. Ordinary frame step tested only as isolated helper. Candidate uses min(dist,spd*dt) and dx/distance, dz/distance inside existing else (dist>=3). No new pathfinding or economy. Existing arrival threshold, relations, toast, cap and removal unchanged. No runtime patch applied.
41 capacity cases stock0–40, cargo10, cap40; 10 cases accept less than cargo. Full stock accepts0, relations still+8. Current behavior could be intended abstraction; do not silently change sinks or credit.

## First playable historical supply chain (design, not implementation)
One existing stock authority, one actual delivery receipt. No second producer or reward mint. Proposed 7 linked jobs:
1. Fisher: brings fish to shore, actual work and custody; fresh sale or processor.
2. Carrier: transfers accepted units to workyard; remaining cargo remains visible in reviewed policy.
3. Processor: inputs fish/salt/container only once, time and capacity constrained; no separate production on animation.
4. Potter: approved container recipe and fuel; stock limits and available labor.
5. Market trader: accepted stock offered through existing transaction authority, price driven by existing market rules.
6. Caravan trader: dispatch only reserved stock; route through approved world; arrival and remaining quantity observable.
7. Household buyer: existing needs and demand; no invented wage, currency, historical price or production rate.
All proposed as fictional gameplay roles; existing passive village production currently accrues regardless of distance, preserve legacy and reconcile before any historical mode. Historic fish/salt/amphora items or routes are not asserted present.

## Cargo decision options, no implementation approval
A preserve current abstraction but clearly show discarded excess; low complexity, losses intentionally observable.
B reserve destination capacity at dispatch, recheck arrival; partial acceptance with remainder retained, explicit retry/return and timeout; recommended for historic mode after simulation authority approval, not retrofit by default.
C wait for capacity before delivery, all cargo remains in transit; risk blocked routes and starvation.
Invariant: dispatched = accepted + remaining in transit + explicitly authorized loss or return. Relationship/receipt event once per intended delivery policy. Do not introduce shadow inventory.
Existing legacy caravan is straight-line movement to centre, four active max; no actual terrain route/collision asserted. Historical transport must use approved routes, not copy legacy direct approach as a historical fact.

## Actual private acceptance cases (NOT RUN)
C01 source legacy reproduction on actual tick2 near arrival; C02 normal fixed tick arrival; C03 exact 3m boundary; C04 horse and foot; C05 destination missing; C06 origin missing; C07 arrival toast once; C08 relations once; C09 save/rejoin in transit; C10 real catchup cap; C11 full warehouse; C12 partial warehouse; C13 stock debit and accepted/remainder accounting; C14 no duplication after rejoin; C15 four active caravan limit; C16 route and terrain/collision; C17 two-member observation not two rewards; C18 RPG/nadir same entity; C19 actual visuals of loaded and unloaded wagon; C20 private device perf. 
Next: WORLD/LEAD run C01–C04 on real game API and review candidate small movement-only change, then run existing village suite and save/rejoin. ITEMS/ECON decide capacity policy separately. Public release paused; no runtime edit, merge, deploy, or device acceptance.
Suggestions #363: use a first home–shore–workyard–market transport loop with physical contacts and one receipt, verify near/far and catchup invariants before region expansion.

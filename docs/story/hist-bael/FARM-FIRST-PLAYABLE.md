# HIST-AGRICULTURE — first private farm proof and management handoff
Parent #1056, #181. Review-only, no new competing claims. Owner requested a large connected package (~5 engineering hours scope, NOT elapsed execution). Existing owners and P0 take priority. Historical profile approval is missing. Original branch base 645b1fc51886aafcce7d1d76aa44d45ae0c61a7d; audited main 6937ba9e853044da770150515bbf985536e2e8ef; no production integration until rebase/review.

## Current deliverables
- AGRICULTURE-REVIEW.json: 10 provisional crop groups, 7 provisional animal groups, 12 farm workflow stages; 9 source/structure checks.
- agriculture-evidence-review.mjs: isolated receipt evidence review (30 synthetic cases), copies of exact pinned cropOdds / rollCrop bodies (7,007 assertions over valid score domain, verified body equality after TS non-null removal). Neither is a runtime test or an approved game rule.
- Existing farm data: 45 s initial growth reduced by farmer skill, fiber yield 4, graded vegetables 2, auto repeat; plantFarm consumes seed_fiber and 5 LP. Current flour recipe takes fiber, not grain. Keep legacy. Historical field annual/perennial and actual seed mapping require ITEMS/LEAD. No invented runtime item IDs, yield rates or prices.
- Existing horse identity/stables/care/breed/trade and production/container/work-order systems remain sole authority; no competing manager.

## One first playable proof (not run)
Step A: existing private Golden Scene; baseline current normal plantFarm at legitimate free spot, seed and LP pre/post. Capture ready/harvest, grade, timer, storage via current commands, one real work-order delivery, save/rejoin; compare exact quantities. Source audit does not prove Golden Scene supports all actions; if absent, use an existing approved private test world instead, no new map.
Step B: historical-only proof after LEAD/ITEMS approve crop/item/recipe/clock/plot rights. Sow actual grain seed, harvest once, allocate seed/food/sale/remaining storage with documented losses (no default loss), mill/bake via approved recipe; perform actual receipt, sow again using reserved seed. No second authoritative state. The review checker accepts normalized before/after snapshots only; cannot authenticate them. Do not feed it self-invented trusted labels.
Step C: existing horse stable/care/breed flow in actual approved scene, check costs and stable capacity. Other livestock after separate approval. No modification to horse gestation/care or legacy policy.
Step D: BIRD-EYE read-only selection of real fields, granary, workshop, animals. Use existing permitted action UI, walking when out of reach. Camera never changes simulation, ownership, inventory or work speed. No automated worker/player control unless existing authorized system supports it.

## Management layout (concept, not implemented)
Overview map shows existing building/field/animal IDs, selectable only within permitted visibility. Inspector: state (growing/ready/blocked/unknown), real stored quantity/capacity, actual pending job, next actionable issue. Values absent from current state shown unknown, not forecast. Orders/transactions require normal confirmation and existing validation. No bulk sow/harvest or remote repair if unsupported. Personal/family/public rights apply exactly as in normal view. Keep private data hidden, no omniscient inventory. Calendar events must not mint goods or eliminate obligations.
Farm growth stages: household plot → seed reserve → store → mill and bakery link → sales/work orders → expanded field and existing horse stable → permitted workers and freight → specialist estates. Progress derives from earned resources, no automatic title/credit or compulsory employment. Local housing/land ownership separate from crop visibility.
Example allocation (illustrative units only, not actual yield): opening stock4 (unallocated2, seed1, food1, sale0), approved harvest12, loss1, closing total15 (unallocated4, seed4, food5, sale2). Each unit in exactly one bucket, no duplicate sale/food/seed. Capacity20. No real yield/cost claim.

## Acceptance rows (ALL NOT RUN; priorities local to historical package)
| ID | Priority | Dependency | Pass | Existing owner lane |
|---|---|---|---|---|
| A01 | P0 | Legacy plant | Existing seed_fiber +5 LP; rejected seed restored | ITEMS |
| A02 | P0 | Legacy harvest | 4 fiber +2 graded vegetables; existing timer and grade roll | ITEMS |
| A03 | P0 | Legacy fertilizer | Only reachable growing unfertilized plot; one charcoal | ITEMS |
| A04 | P0 | Existing save | Old farms, crop grades, inventory and progression unchanged | LEAD/SAVE |
| A05 | P0 | Historical profile | Approved calendar and starter grain, no auto migration | LEAD |
| A06 | P0 | Plot rights | Verified legal use, reachable site, terrain and no protected overlap | WORLD/LEAD |
| A07 | P0 | Sow | Actual approved seed mapping, one consumption; no sow on occupied plot | ITEMS |
| A08 | P0 | Growth | Only existing authoritative time/condition; save and resume | WORLD/ITEMS |
| A09 | P0 | Annual harvest | One cycle; no auto-regrowth without seed; capacity/overflow resolved explicitly | ITEMS |
| A10 | P0 | Reserve | Partition actual output into seed/food/sale/storage; no double count | ITEMS |
| A11 | P0 | Replant | Second cycle consumes reserve, cannot claim same harvest again | ITEMS |
| A12 | P0 | Mill/bake | Approved grain recipe, actual input/output and fuel accounting if supported | ITEMS |
| A13 | P0 | Store | Actual container rights/reach, capacity and grades; denied unchanged | ITEMS |
| A14 | P0 | Sell | Existing successful payment receipt, no extra quest payment | ITEMS/STORY |
| A15 | P0 | Retry | Repeated action/rejoin does not duplicate harvest/stock or coins | QA |
| A16 | P1 | Horse stable | Owner, capacity, fees, feed and care through current API | WORLD |
| A17 | P1 | Breed | Existing relatedness, owner, care, age and stable gates; one foal | WORLD |
| A18 | P1 | Horse market | Existing authorized listing/payment/identity transfer, no duplicate | WORLD/ITEMS |
| A19 | P1 | Season/weather | One authorized weather/time state; no offline leap or retroactive crop loss | WORLD |
| A20 | P1 | Perennial crop | Different approved life cycle, no annual seed requirement invented | ITEMS |
| A21 | P1 | Production job | Input/wage reserved, partial output, cancel refund once | ITEMS |
| A22 | P1 | Worker shift | Existing permissions, voluntary work, shift XP cap unchanged | ITEMS/LEAD |
| A23 | P1 | Transport | Existing freight/cart; cargo conserved, no click teleport | WORLD/ITEMS |
| A24 | P1 | Overhead inspect | Only entitled visible state; same plot/animal IDs as ordinary view | UI/WORLD |
| A25 | P1 | Overhead action | Existing action, range and permissions; otherwise guide player to site | UI/LEAD |
| A26 | P1 | Camera interruption | Return controls, no stale sow/harvest command, no extra sim tick | UI/QA |
| A27 | P1 | Mobile acceptance | Existing 956x440 and M2 review capture, actual logs and timings | QA/PERF |
| A28 | P2 | New livestock | Species-specific care/identity, approved scope and no parallel horse system | WORLD/ART |
| A29 | P2 | Farm scaling | Verified costs, storage, workers and demand; no automatic unlimited profit | ITEMS |
| A30 | P2 | Regional expansion | Dated crop/habitat evidence and approved regional climate | STORY/WORLD |
Record build SHA, source refs, profile/map/seed/time, actual input and before/after snapshots, authoritative command result, transaction IDs, expected/actual, raw log/capture, PASS/FAIL/BLOCKED and existing owner. Use #873/#881/#874, not a new acceptance system. Do not claim source-copy odds or synthetic receipt fixtures as real production tests. Actual private device and LEAD acceptance required.

## Blockers / exact next steps
- Current main has no confirmed historical crop/field model or approved mapping, and branch is documentation-only. LEAD/ITEMS must authorize minimal historical profile and item/seed/recipe change; WORLD owns plot and terrain; UI owner BIRD-EYE controls; no hot file edits from this lane.
- Can do independent legacy regression now in existing approved game harness: A01–A04, A13–A15 using actual commands, before historical changes. Ask active QA/ITEMS to use current candidate and existing test runner, not an invented harness. No runtime/CI or device environment used here.
- Resolve crop decision (barley/wheat vs potato legacy), current calendar/age mapping, legal first plot. Then one historical loop A05–A12, not ten crops at once.
- Suggestions #363: protect grain reserve, preserve legacy fiber recipes, no duplicate BIRD-EYE authority, actual one end-to-end paid transaction before expanding estate. Owner full-package request retained; remaining implementation/test/fix/retest gated by ownership and environment. No main/PR/merge/deploy.

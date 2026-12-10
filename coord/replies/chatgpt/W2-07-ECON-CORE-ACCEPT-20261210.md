# W2-07 — ECON-FIRST-HOUR actual compiled-core acceptance, 2026-12-10

Status: **CORE_EXECUTED / two baseline regressions reproduced / two guarded local replays pass / full integration still BLOCKED**.
New W2 agent, not a takeover of W1 #1034/#1054. No production source, main, workflow, deployment, or other agent's branch changed.

## Provenance
- Main inspected: 6937ba9e853044da770150515bbf985536e2e8ef.
- Existing Pages run 48482247253, artifact 16371521032, exact built head 04ff9e60164ead1e5c5951844a7e3ddae24e721e.
- Archive ZIP SHA256 ea90d53779830b5f4d33365de467b71359880315bd5416dd849681cf64e013fd (matches GitHub API digest). Extracted artifact.tar, original assets unchanged.
- create-game-DXHhB0PU.js SHA256 b97840047663cd85a6778fd02be6fb17360eb1d35bbe7077ae9b7c023811bf81; original horse-gear-play-o0Ft3n0l.js 34775ce048464ffc32effd64fb39097f2a410b625fc91ba1b61f4922cf467279.
- Source-map Git blob hashes independently matched main for all six inspected modules: create-game cb6322515b3e1e87460d89fe5955268b3de8d762; market ebf96dd695c940a754b7ab4b944c65991214a39f; craft-queue a2150aaeaae7d7517494c963bc8ddecca39d064a; resale 8cd5a3ec75157f35d4defda1374c4ea24de0bf1a; repair 87e42258737e791c2d770619a2161341897e0706; start-capital 5ca4a895ebc81734cb04c31605346d6e11af94ca. Does not establish equality of whole main build.
- Local Node22.16.0; actual Git clone DNS exit128. Existing static game local Chromium navigation rejected by environment ERR_BLOCKED_BY_ADMINISTRATOR; no bypass. Original compiled ESM core export t (= createGame) imports directly in Node without mocks or TS stripping.
- Artifact is an existing build, NOT combined candidate 05cdab81fc55be57930346c97e6fd0f2459c244c. No public server connections, no real player data, no public deployment.

## Tranche 1 — real core legacy route
Four independently created worldV2 games (seeds 42,43,44,2026), 150 seeded coins, normal starter inventory/tools. storySkip command used. Real hotbar, action, look, move, tick, walk-over drop pickup, craftQueue, villageTrade, sellUid, serialize/deserialize. No direct state writes, teleport, __TF_INSTANT_DROPS, mock collaborators or fake quote functions. Coordinates only read to choose targets and command movement. Route harness steering uses scripted movement, not UI/normal human navigation. Not a timed first hour or zero-capital New Life.

| seed | wood/stone/fiber/extra wood pickup | plank/rope/hammer jobs | village sale | treasury debit | buy price | crafted UID resale | final coins |
|---|---|---|---:|---:|---:|---:|---:|
|42|1/1/1/1|3|10|10|14|3|149|
|43|1/1/1/1|3|8|8|12|3|149|
|44|1/1/1/1|3|10|10|14|3|149|
|2026|1/1/1/1|3|10|10|14|3|149|

All four reached Lakeside, distant sale refusal, one wood sold, stock +1, purse gain = treasury loss, exact duplicate rejected, one wood bought and purse debit = treasury increase. Crafted hammer i2 grade0 dur100 maker p1, sold to NPC for3; treasury unchanged (existing trader faucet, not village sale); same tx and new tx with absent UID rejected. Restored inventory, purse and transaction list, duplicate sale refused. Extra gathered wood raised count from24 to25 immediately before sale; wood fungible, not physical item provenance. Hammer recipe used two planks and two stone; some inputs were legacy seeded. The first early attempt on seed43 failed strict stock subtraction (1.0000000000000018); retained as harness precision failure, final replay uses tolerance 1e-8 only for fractional village stock; coin and bag integers remain exact. Final route-uid exit0 4/4.

## Tranche 2 — actual core defect: completed pending craft cancellation
Original module, enqueue ten planks from normal starter inventory, advance actual ticks until 1/2/3/5 units complete, cancel once, then cancel again before next tick. Separate core serialize/deserialize branch before second cancel. No manual progress mutation.
| completed jobs | wood after first cancel | wood after second cancel | plank delivered after second cancel | expected planks |
|---:|---:|---:|---:|---:|
|1|23|24|0|2|
|2|22|23|2|4|
|3|21|22|4|6|
|5|19|20|8|10|
Original exit1: 0/4 repeated cancel and 0/4 restored pending cancel retain state. This proves lost completed output, NOT net resource duplication.
Existing W1 patch #1054 blob be7a1352a7ca8d9cee366ee91989aa2eb99abc49: guard job.progress >= job.duration. Applied equivalent minified guard only to separate local artifact copy, exact single match, reverse replacement equals original. Guarded module SHA256 04002520efdcd08982b2c3a694959ddff82b55af9766eda5bc249871a8c72612.
Actual same core cases: exit0, 4/4 direct and 4/4 restored refusal, output 2/4/6/10 planks, paid wood retained. Not rebuilt TypeScript candidate or full Vitest.

## Tranche 3 — actual core defect: held item resale
Real crafted hammer, then equipTool sets eq=1, walk to trader, sellUid. Original seed42 exit1: purse146->149, held row removed, tx claimed, despite documented unhold contract. Existing W1 guard row.eq !== 1 from same patch applied in second local copy (both guards), exact single replacement and reverse match; combined module SHA256 10a3c97a62bf2f6d73a149575a768885285860147403b5478b4b562fba68da32.
Guarded route-held 4/4 seeds exit0: held sale refused, row and purse146 unchanged, tx not claimed; actual equipTool off, retry same tx succeeds to149, duplicate and fresh absent UID refused; full preceding route and restore assertions still pass. Not proof of live hotbar UX, network or full source build. Existing orderbook wallet fallback and seasonal pricing variants NOT exercised; not approved for integration.

## Raw receipt hashes (local synthetic-only)
route-uid.mjs 342a625ab5d76faff67c26afb03cdd727130162f6e288e39d806ff1aa1bc2318
route-held.mjs 4d60faf9f29011e718df23a39368470fa2ba0eeead1bb7ebddd55965b7eaa0dc
cancel.mjs 85585865601b7e81b1822dacdbaaee18b394074d2cba1745cccf9fe6ac537c99
ledger-uid-42.json f8ff688504cb108322ec1240dd01a6336c63a7b5fd8ae239939b8e4f69a24760
ledger-uid-43.json 090e4c98001f94ccf7d844dc95245c8ab9418c47171f683d3c6aeb12bf497094
ledger-uid-44.json 2f9a3fa4ff3fb7d8d3721634a4406dd07476cda141b300276d6c7512055bc4a2
ledger-uid-2026.json 810c60e9fa1aa143c470a03bd8fead35421182402e1b730a5a11d408c9a42c45
cancel-baseline.json d00df1e34a460b1f198d417d9afc4c109807955ec7fadb29922b44f58702dc6a
cancel-guard.json cb9e30df72824d992cb542c757d763fd302194803d8e2052fb6d6dc2b0a8e315
ledger-held-42-baseline.json 74ec6d9cff179cb33cf46e7fa08a24247bd690f5b186f3b7a088a7f018af7c81
ledger-held-42.json ca1f6bb5f1064151251948d920df2e76deb8d1c1614d3e62e7c94bda00af4fe7
ledger-held-43.json 8288230cc48204e9dd0716e47f28c432b6c41adeeaf84e1aeafef04b514bdcb2
ledger-held-44.json 7f34d35857d769fca9af91376aff3475b94809f3d51603524211c933e442ff1b
ledger-held-2026.json 878a37ee7829ab7f396b84fad37a85125d461ddc26834a7ac0fc64149520a3f2

## Integration handoff
P0: LEAD/ITEMS select existing #1054 narrow patch's craftCancel and held UID hunks into one approved candidate (no duplicate implementation); keep wallet fallback separate pending server test. Actual baseline red receipts now available; run existing IQ1/I7 and full tsc/build, then same core tests on rebuilt artifact, existing #1034 browser route with treasury/stock ledger and actual mobile input. W2-05 owns server rejoin. W2-09 owns navigation and first-hour visuals. W2-01 can reuse existing artifact for compiled-core acceptance without Git clone; browser policy remains a blocker. Do not confuse headless core with UI or hardware. New Life bootstrap remains owner decision; no origin available on pinned source. No both seasonal patches, no unapproved balance change.
Rollback: omit review files; discard local modified artifact copy; original ZIP unchanged. Existing owner lanes retain write rights.

Suggestions #363: prioritize two now-reproduced defects over more formula grids; add real-tick cancel/reload and held/unhold checks to existing tests; keep seeded capital, earned village money and NPC faucet separately attributed. Next precise action: approved source build with selected guards and actual UI/RoomSim acceptance.
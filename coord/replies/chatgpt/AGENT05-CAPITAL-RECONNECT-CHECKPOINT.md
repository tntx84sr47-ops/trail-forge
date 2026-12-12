# QA05 — capital marker reset / acknowledged replay (P0 follow-up)
Prior checkpoint 32c5dead4ea481bafb7bce7339f470cec8f7b932, draft #1036. Main inspected 9e2dc5b35cd0e0453d24178adbc8bee0e45a7cc1; no LEAD approval of runtime edits observed. Branch remains review-only, no merge or deploy.

## Verified source order
- create-game.ts blob f4d9c7368448d770cedd1f2a4d8f41dd07fe75c7: newGame seeds villages and regrantVillages at L3219, resets market at L3293. One exact market-reset statement match.
- market.ts 8e384d1ed94a9a5fe479d343eaeb486f314b60df: initialMarket returns no capital marker.
- save.ts b9cf11e80c6045b27a4669d0592633932f463505 stores market and coins, invokes grantStartCapital(fromSave:true) on restore.
- start-capital.ts 5ca4a895ebc81734cb04c31605346d6e11af94ca uses market.capital.m/v, deliberately ignores fresh roster flag when loading a solo save.
This is distinct from the owner-approved REAL-1 zero-coin origin, which still needs explicit runtime contract. Do not globally remove or reduce existing grants.

## Commits
- a44e0062d34b82638ea377c9a38b01084c15bc39 AGENT05-CAPITAL-RESET-ORDER.mjs: V8 executed actual capital and initialMarket bodies with TS-only syntax removed, mocked acct and ensureMarket, synthetic JSON persistence subset, verified caller order statically. 5 wallet balances x 4 village balances, 20 baseline cases: 4 pass/16 fail. Review-only candidate preserves only market.capital through market reset: 20/20 pass. Example expected 7 personal + 1 village, baseline becomes 150 + 60 (202 newly minted), candidate preserves 7 + 1 with zero mint. No full game or real save guard exercised. Suggest LEAD/ITEMS use narrow marker retention, verify legacy saves, not a new economy rule. Exact before/after text is exported; reverse replacement rolls back candidate. No production file modified.
- a3b449f10ccd5e599cf300d8e46323431a668c90 AGENT05-CAPITAL-AND-ACK-RECONNECT.mjs: six proposed actual-game outcomes (two v1/v2 first and second roundtrips, two RoomSim acknowledged purchase replay/fresh transaction); NOT executed. Reuses existing tests/economy-parity.ts phaseA and existing ledger/economyPrint. Existing tests/items-e02.test.ts already covers watermark beyond 256 global/64 per member, save/load and forged IDs. No duplicate E02 suite. Suggest insist on accepted initial sale and actual unchanged ledger after retry, then fresh sale accepted; no false green from prerequisite failure.

## Run next, on private checkout
Add to the existing ephemeral entry described in AGENT05-SAVE-REJOIN-CHECKPOINT.md:
```js
import {createGame} from '../shared/index.ts';
import {serializeState,deserializeSave,applySaveBlob} from '../shared/save.ts';
import {fairPrice} from '../shared/shops.ts';
import {ledger,ledgerDiff} from '../shared/invariants.ts';
import {MEMBERS,phaseA,at,economyPrint} from '../tests/economy-parity.ts';
import {RoomSim} from '../server/world/room-sim.ts';
import {runActualCapitalRoundtrip,runAckLostReconnect} from '../coord/replies/chatgpt/AGENT05-CAPITAL-AND-ACK-RECONNECT.mjs';
const more=[...runActualCapitalRoundtrip({createGame,serializeState,deserializeSave,applySaveBlob}),...runAckLostReconnect({RoomSim,MEMBERS,phaseA,at,fairPrice,economyPrint,ledger,ledgerDiff})];
console.log(JSON.stringify(more,null,2));
if(more.some(x=>!x.pass))process.exitCode=1;
```
Run existing esbuild and Node runner, then baseline Vitest suites incl tests/items-e02.test.ts and tests/lead-economy-parity.test.ts. Compare actual v1/v2 before/after; only LEAD/ITEMS may apply candidate or choose alternative. No browser/native/device results claimed, no owner saves. Next gate: actual real Hub and actual game runner, then two-client browser evidence. Prior restore faults still outstanding; no fix claimed. Peer question: LEAD/ITEMS confirm whether retaining marker on newGame is desired under current legacy policy and approve actual test placement. #04 and #07 consume exact receipt, not an origin acceptance.

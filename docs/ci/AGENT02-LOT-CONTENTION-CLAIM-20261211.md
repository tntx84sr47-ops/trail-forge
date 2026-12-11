# Agent02 — competitive gear lots and zero-movement claim retry (2026-12-11)
Review only. Current main inspected afaf662420790df3d1332288128b4c2777eff969, orderbook-lots.ts 8569c5de250929a8c8c284d451ba9380938ec712. Actual local Node22.16.0, verified archived compiled Pages kernel b138a2c98e92843b44c204a3ea1627e14a136618. Harness verifies create-game-BSKN8Lva.js SHA256 a04f7acfc39427cba0ea599a6701348639b54540cc083cf74a0f100503d5e6f0 and actual horse-gear-play-DbjdS2U1.js 2dae2aaa8174ed3017e09a58ad7ec40489c7400ddfebe36b868a18430dcf7a27. Not latest whole source build.
## Actual 36 competitive scenarios
Two V2 maps x seeds17/42/56584 x six scenarios, Node exit0 PASS36. Each fresh world seller p1 purchases wood1+stone2 from Forest for26, crafts plank and hammer using actual commands, adds two adult test players buyer and rival (150 coins each), fixtures seller at first hub and buyers at hub for claim. Actual commands sequential, not simultaneous network requests. All cases assert exact UID count1 across bag, other slices, lot escrow and boxes, scoped coins780 including village treasuries, wallets, fee sink and request escrow. Actual serialize/deserialize where called.
- Race: list50, buyer purchases first; rival and replay cannot purchase already sold lot. Buyer pays51, seller receives49, rival retains150, fee sink2; one fill only; exact item claim after reload.
- Highest: buyer request60, rival80, then list50. Rival wins at resting request80, losing buyer cancels and receives all escrow back.
- Tie: buyer request60, one actual 50ms game.step, rival request60; seller list50. Older request wins at60, loser gets escrow refund.
- Cancel: unauthorized buyer cancel refused; seller cancellation returns exact row to seller hub box after save/restore, then claim. Seller purse124 unchanged since crafting inputs.
- Expiry: list ttl60s, unauthorized cancel refused; actual 1202 game.step at50ms each after reload, row returns to seller box, exact row claimed after reload.
- Request expiry: request60 reserves61, actual 1202 game.step at50ms after reload; returns61, buyer150, no fill.
12 expiration runs x1202 steps + six tie ticks =14430 actual game steps in these scenarios. Claim replay doesn't duplicate. Prices fixed test fixtures, not demand estimates; no auction bidding system added.
## Actual 36 isolated lotClaim A/B scenarios
Two maps x3 seeds x3 fixtures x2 variants, all expected checks pass Node exit0. Actual compiled tf (lotClaim) from verified gear module, appended export {tf as claim}; actual game state with two fixture hammers (UID i900/i901, grade1/2, durability100/110, maker p1), actual lotList then lotCancel moves each to seller gear box. Direct invocation with env.bagCap injected to deterministically isolate the slot boundary; not a full bag gameplay/UI proof. No actual player capacity changes. One save/restore between first claim and retry. 
| fixture | first result, moved | original same ID after capacity increased | candidate same ID after capacity increased |
| zero room | full, 0 | dup (6/6) | ok (6/6) |
| one room | full, 1 | dup (6/6) | dup (6/6) |
| two room | ok, 2 | bad (empty box) | bad (empty box) |
Original zero-room failure consumes tx ID even though no item moves, contrary to market.ts claimTx documentation. New tx succeeds in original, so no permanent loss. Candidate checks txSeen first and requires at least one row can fit/has unique UID before claimTx. For partial successful transfer keep existing tx consumption; new ID necessary for remaining item, preventing replay from pulling more than first operation. All36 end exact two rows, no duplicate, unchanged purse150. Not claiming malformed duplicate UID recovery tested.
## Candidate
Review source patch aee841a5abfe9e4f2c093130389f14a13393c7de docs/ci/agent02-lot-empty-claim-retry.patch. Exact compiled replacement (unique anchor) in tf:
```js
// old
if(!J(e,n.txId))return`dup`;let s=t.bagCap?.()??1/0,c=[];for(let t of o)
// new
if(q(e,n.txId))return`dup`;let s=t.bagCap?.()??1/0;if(e.inventory.length>=s||!o.some(t=>t.uid!==void 0&&!e.inventory.some(r=>r.uid===t.uid)))return L(t,`toast.bag_full`,void 0,r),`full`;if(!J(e,n.txId))return`dup`;let c=[];for(let t of o)
```
Actual export-only module SHA256 c593fdca922d2a78433e836bef62553e62b64788ac9c7bd6f5ee8ce1f9fd6b26, candidate 285014dbbe6e85eebd5b79531a8a9a33a47776bbc56c5c1f61430ff01cfbd29e.
Actual local harness /tmp/agent02-lot-contention.mjs SHA256 fd0b459cc747ec2344fc3fda9aae37887d1f874ca6ffc935a3aab1e2798f3f4e, JSONL60812bbd7e37d8c19ebff2b16ba273886b789af199ce3cf889656c0a1e89b0d4. Direct A/B /tmp/agent02-lot-claim-ab.mjs SHA256 5776af98cfff2d8eb068516ab6411558de9defd75f5bc911b9e5dcef0b6e1f4d, JSONLf04efadc2d2ee8f39651a9a3a03c0e29f0e98214f04492f46a3a9111a6b7ac14. Local files not uploaded.
## Handoff
ITEMS/LEAD: consider narrow retry candidate, source Vitest and actual command full bag plus reconnect/replay, preserve partial semantics and expiration. Current market contract already supports highest-price funded requests, no new auction subsystem. Next demand-driven production comparing soft tool targets and player demand without inventing currency or setting price equilibrium; separately audit whether production consumes scarce inputs that existing player job requests need. No main/other branches/CI/deploy changes. No latest source build, live network, browser or device evidence.
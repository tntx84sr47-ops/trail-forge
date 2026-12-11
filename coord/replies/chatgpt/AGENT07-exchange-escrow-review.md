# Agent07 stage7 — regional exchange escrow fallback

Source pin 3b567db8d43c1075e8ee67fa16443b9759368fbe (reported main in #181; not independently resolved latest head). Review only; ITEMS/LEAD + SAVE-05 coordination.
Sources: orderbook.ts b6ae9c64f0533c33886a0be43defb74255a14185; market.ts ebf96dd695c940a754b7ab4b944c65991214a39f; contracts.ts 3bc5af3c8f63fd28b3393a0b971247d29190039e; freight.ts 38a3d6809fad8ad90c700bd31577716938eb7bf3; create-game.ts cb6322515b3e1e87460d89fe5955268b3de8d762; save.ts b9cf11e80c6045b27a4669d0592633932f463505.

## Actual source audit
Book already supports limit/IOC, maker-price priority, cumulative 1% fees per side, 999 qty, 9999 price, max10 open/member, expiry and hub boxes. Work orders reserve full pay; freight reserves pay and collateral with existing woBoxPut fallback. Save serializes market; actual multiplayer persistence and session identity not tested. The orderbook pay helper credits acct if present, otherwise silently does nothing for a player. acct returns active state or slice. create-game removePlayer removes nonhost member and slice; this is NOT equivalent to normal disconnect, and server lifecycle reachability remains to be tested. On close, unfilled escrow is zeroed and order removed even if pay could not credit it; settlement has same issue for missing seller or buyer price improvement. Compare contracts.close and freight.payTo, both preserve money in owner village box when acct absent. Intentional fee sink must remain separate.

## Actual isolated execution
Exact extracted feeOn/buyReserve/pay/close/settle, acct and woBoxPut bodies with mechanical TS annotation removal. Mocked isCar/isNpc false (player only), boxAdd plain hub goods and ensureWo fixture, synthetic state with active/offline/missing player accounts. No live game or save. Buyer/seller status active/offline/missing (exclude same active account), qty [1,3,10], fill [1,qty] (qty1 duplicate scenario counted as executed, 40 unique tuples); close both orders after fill. Assert all initial escrow equals active wallet + slice wallets + wo coin boxes + b.sunk, all initial goods in buyer/seller hub boxes. 48 executions: baseline 18 pass/30 fail, candidate 48 pass. Candidate only routes missing PLAYER funds, leaves NPC/car branches untouched. Example qty10 limit10, 1 fill at7, missing buyer and offline seller: escrow101, seller6, fees2, baseline accounted8, candidate missing buyer box93 and total101. No assertion actual player permanently lost money during ordinary rejoin.

## Candidate minimal owner change (not applied)
Use existing woBoxPut import from contracts.ts, called only inside pay (check circular module evaluation with actual build). Extend pay signature to include v and use:
```ts
function pay(state: GameState, pid: string, v: string, n: number): void {
  // retain existing car and npc branches unchanged
  const a = acct(state,pid);
  if (a) a.coins += n;
  else woBoxPut(state,pid,v,'coins',n);
}
```
This sketch omits existing nonplayer branches for brevity; do not replace entire helper with sketch. Update all pay calls in orderbook.ts: close escrow, settle seller proceeds, buyer price-improvement refund. Recheck all additional call sites and orderbook-lots.ts independently; do not assume tested three are exhaustive. Existing woClaim redeems coin box entries into wallet independent of bag capacity. UX must tell player where refund is held. Owner identity/lifecycle and authorization required; no assumption arbitrary same-name rejoin restores identity. May prefer existing orderbook-specific monetary box if owner chooses; don't invent separate ledger. No changes to fee rate or market economics.

## Other P0 acceptance notes (static inspection only)
- Contract woDeliver uses takePlain across split stacks, UID dedup and grade/durability checks. It does not explicitly reject held eq===1; review with stage5 held contract, avoid independent patch.
- Freight accepted goods become ordinary bag/cart goods, intentional substitution permitted by existing frDeliver rules; late carry returns pay+collateral to poster and hauler keeps cargo. Don't label deliberate trade risk as duplication. Test both actual routes and due/exp at tick boundaries before any change.
- orderClaim/woClaim keep unclaimed goods on full bag; tx claimed before partial delivery so fresh id for retry after freeing slots. UI needs exact partial receipt and fresh id. Do not weaken transaction idempotence.
- Market saved via serializeState and applySaveBlob; txSeen/claimTx has global ring plus per-owner watermark. Agent05 owns real crash/rejoin; test retained vs removed slices separately, same tx retry, full bag, actual fee/escrow/box+wallet conservation, expiry, price improvement, offline recipient, NPC/car/gear lot controls, exact hub claim.
- No full project tests, actual RoomSim, build, device or CI run. No production/main/merge/deploy. Previous stage4 marginal pricing, stage5 held UID, stage6 hire ownership remain review-only. Suggestions #363: preserve money via existing claimable fallback, clarify receipt, add real lifecycle acceptance and no new ledger.

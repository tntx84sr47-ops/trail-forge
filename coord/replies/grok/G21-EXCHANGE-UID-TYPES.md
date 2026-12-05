# G21 HOOK — `exchangeOffer` uids on GameCommand (Lead)

Panel already sends `{ type:'exchangeOffer', id, items, coins, uids }` via `as never`. Runtime `shared/market.ts` `exchangeOffer` / `cleanOffer` accept `uids` and fill `view`.

Add to `shared/types.ts` GameCommand union (hot file):

```ts
| { type: 'exchangeOffer'; id: string; items: Record<string, number>; coins: number; uids?: string[] }
```

HOOKS: optional `uids` on `exchangeOffer`. No other files.

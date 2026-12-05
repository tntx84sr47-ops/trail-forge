# G17 HOOK — `familyPut` / `familyTake` uid on GameCommand (Lead)

Panel already sends `{ type:'familyPut'|'familyTake', uid, txId }` via `as never`. Runtime `shared/market.ts` `familyMove` accepts `uid`.

Add to `shared/types.ts` GameCommand union (hot file):

```ts
| { type: 'familyPut'; coins?: number; item?: string; qty?: number; uid?: string; txId?: string }
| { type: 'familyTake'; coins?: number; item?: string; qty?: number; uid?: string; txId?: string }
```

HOOKS: optional `uid` on both family variants. No other files.

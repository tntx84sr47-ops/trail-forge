# G16 HOOK — `parcelSend` uid on GameCommand (Lead)

Panel already sends `{ type:'parcelSend', …, uid }` via `as never`. Runtime `shared/market.ts` accepts `uid`.

Add to `shared/types.ts` GameCommand union (hot file):

```ts
| { type: 'parcelSend'; villageId: string; to: string; item: string; qty: number; txId?: string; uid?: string }
```

HOOKS: one field on the existing `parcelSend` variant. No other files.

# G50 HOOK — TF_TEST `give` unique uid (Lead / server)

Unblocks hub two-client e2e for graded/unique items (exchange uid, family uid, parcel uid).

`server/world/node-server.ts` `/tf-test/give` today only `addItem` (plain stacks). When `uid` is present, push a unique row instead:

```ts
if (u.pathname === '/tf-test/give' && st.players[id]) {
  const inv = id === st.activeId ? st.inventory : st.slices[id]!.inventory;
  const item = q.get('item') as ItemId;
  const uid = q.get('uid');
  if (uid) {
    if (inv.some((r) => r.uid === uid)) { res.end('{"ok":false,"reason":"dup"}'); return true; }
    const g = Math.max(0, Math.min(4, +(q.get('g') ?? 0))) as 0 | 1 | 2 | 3 | 4;
    const row: { id: ItemId; qty: 1; uid: string; g: 0|1|2|3|4; dur?: number; by?: string } = { id: item, qty: 1, uid, g };
    if (q.has('dur')) row.dur = +q.get('dur')!;
    if (q.has('by')) row.by = q.get('by')!;
    inv.push(row);
  } else {
    addItem(inv, item, +(q.get('qty') ?? 1));
  }
  res.end('{"ok":true}');
  return true;
}
```

HOOKS: ≤20 lines in `node-server.ts` TF_TEST block only. No production path.
Verify: `give?room&id&item=axe&uid=u1&g=3&dur=40&by=mom` then client sees `inventory` row with that uid.
Suggestions: after merge, Grok ships `g50-exchange-uid-two-client` (A offers axe uid → B Confirm).

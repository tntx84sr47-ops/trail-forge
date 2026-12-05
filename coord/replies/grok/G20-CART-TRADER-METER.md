# G20 HOOK — traderPriceMul on cart Sell row (Lead / hud.ts)

G18 already ships a near-trader chip + sheet (`client/src/ui/panels/trader-ui.ts`) with live `traderPriceMul` / recovery / Sell.

The cart panel Sell buttons live in hot `client/src/ui/hud.ts` (~cart branch, `data-st` sellToTrader). Optional GROK block:

```ts
// ==== GROK:traderMeter begin ====
import { traderPriceMul } from '@shared/economy.ts';
// inside each goods row when `trader` is near:
const pct = Math.round(traderPriceMul(game.state, g) * 100);
// append e.g. ` · ${pct}%` next to the Sell label
// ==== GROK:traderMeter end ====
```

HOOKS: ≤6 lines inside a new `GROK:traderMeter` block in the cart `p === 'cart'` branch. No shared changes.
Verify: open Cart near a trader after a big sale — Sell label shows <100%.

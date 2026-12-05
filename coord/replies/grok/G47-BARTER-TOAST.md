# G47 candidate for Lead: dialogTradeConfirm toast by reason

`shared/create-game.ts` still pushes `toast.need` for every failed `applyTrade`. UI already shows the distinct copy via `client/src/ui/panels/barter-ui.ts` (`data-barter-why`). Wire the same map into the toast so a forced confirm (or future path) matches:

| reason | toast key |
|---|---|
| unfair | toast.barter_unfair |
| empty | toast.barter_empty |
| reserve | toast.barter_reserve |
| stock | toast.barter_stock |
| need / other | toast.need |

See `G47-BARTER-TOAST.diff` (1 line in hot create-game). i18n keys already shipped with G47.

# G05 — Storage and cargo UI (lab, IN REVIEW)

Status: IN REVIEW. LAB ONLY: `?stlab=1[&lang=ru|en][&bar=1]`, labelled MOCK DATA, not wired into the game, not authority.

## What it does
- Two panes: the bag (left) and the chosen place (right: crate / warehouse / drop box, chips at the top).
- Two separate meters per pane: ROWS (hard cap, per-row stack max) and MASS (kg, soft, bag only: overload slows walking, never blocks).
- Search (RU/EN name, id, uid), category chips (materials / tools / gear / food), sort (name / quantity / mass).
- Select a stack, set the quantity (stepper, 1 / 10 / 100 / half / all, or a typed number), see the capacity preview, move. "All shown" moves everything the filter shows.
- Plain and graded stacks: one row per (item, grade), never mixed. Unique instances (uid, grade, durability, maker) are each their own row, moved whole, never merged.
- Place header: location, owner, access (personal / family / public); put-only and take-only places disable the matching direction with a reason.
- Overflow is retained in the source with a reason per row (`stack limit`, `no free rows`, `no put right`, `no take right`, `missing`). Pending requestId is kept per signature so a retry after a lost reply reuses it (idempotent).

## Tests
- `tests/g05-storage.test.ts` — 17: mass vs rows, stack_max 19/581, full rows, unique preservation, graded no-merge, rights, 4000 random transfers conserve units, search/filter/sort, lab authority (4200 wood warehouse→bag, partial into a full crate, reload, lost reply retry, unique round trip, drop box), mock-isolation boundary.
- `tests/e2e/g05-storage-lab.spec.ts` — 2, real CDP touches, 956x440: EN (partial 19 of 40, full crate, reload, search + unique tool, 2,000 wood, lost reply + retry, conservation check after every step) and RU (drop box take denied, category bulk move with retained list, layout).

## Evidence (956x440)
`docs/shots/g05-overview-{en,ru}`, `g05-preview-partial-en`, `g05-partial-result-en`, `g05-full-en`, `g05-search-unique-en`, `g05-thousands-en`, `g05-lost-reply-en`, `g05-dropbox-ru`, `g05-bulk-partial-ru` (`-956x440.png`).

## NOT done / honest limits
- No real ITEMS DTO: shapes in `client/src/storage/dto.ts` are my proposal. Not wired into the game or the existing inventory UI (e1-ui / items-weight owner unchanged).
- The mock `transfer` uses the same `planTransfer` as the preview, so preview == answer is tautological in the lab; only the live server is the real check.
- "Reconnect" = reload + lost-reply retry on a localStorage fixture, not real sockets or a real two-client race.
- Categories are client heuristics (tools via `items.json` `tool:true`, food/gear sets hard-coded) until ITEMS gives a category field.
- Not run at 844x390 / 874x402. At 956x440 the item lists are short (about 2-3 rows) when a note and the footer are shown; they scroll.
- Rights (put/take) come from the DTO; no real ownership rules checked.

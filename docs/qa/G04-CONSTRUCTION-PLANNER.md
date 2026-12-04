# G04 staged construction planner (Grok, lab, IN REVIEW)

Open: `TF_TEST=1 npx vite --port 4851`, then `/?conlab=1&actor=A&lang=en` and in a second tab of the same browser `/?conlab=1&actor=B` (`&bar=1` adds RU/EN, reset world, empty crate). Every screen carries the badge "LAB · MOCK DATA".

What it is
- `client/src/construction/dto.ts`: proposed contract for WORLD/Lead (sites, stages, lines need/delivered/reserved, sources with distance + authorization, deposit with revision + requestId, cancel with refunds/held). No prices, integer units.
- `derive.ts`: stages come from the REAL blueprints (`shared/blueprints.ts` + `buildCost`), split foundation / walls+doors+windows / fittings; test checks that stage lines add up to `blueprintCost` for all 14 blueprints x wood/stone. Also the deposit preview (nearest authorized source first, active stage only, never more than missing) and the cancel-refund rule.
- `view.ts` + `construction.css`: component over a `ConstructionSource` (stage list, bill table, sources with lock/far reasons, preview, confirm-cancel, log tab). Footer pinned, middle scrolls, 44 px targets.
- `labs/construction-mock.ts` (lab only, a test forbids other imports): localStorage authority shared by tabs = two clients on one store: revision check, idempotent requestId, range 12 m, rights (visitor on foreign land, locked owner warehouse, someone else's bag), stock check, stage commit (reserved -> delivered), cancel.

Rules shown to the player
- Deposits go only into the active stage; units not yet consumed are "reserved" and remember their source.
- A stage closes when every line is covered; delivered units are never refunded.
- Cancel returns reserves only to sources the canceller may use; the rest stays held on the site until its owner takes it back ("Take mine back").

Evidence
- `tests/g04-construction.test.ts` (14): blueprint sums, stage states, preview ordering/skips/shortage, refund rule, mock two-client deposit + commit, idempotency, stale/over/far/stock/denied, visitor, cancel + take back with unit conservation, committed material not refunded, mock isolation.
- `tests/e2e/g04-construction-lab.spec.ts` (2, real CDP touches, 956x440): A partial deposit, reload, B sees it and completes the stage, A catches up, both reserve in stage 2, A cancels (own 12 returned, Ben's 10 held), B takes his back and the site holds 0; RU: far source cannot be switched on, visitor site has no controls, locked warehouse for B, empty crate disables Deposit; no overflow, footer inside the viewport.
- Shots `docs/shots/g04-*-956x440.png` (EN and RU).

Not done / honest limits
- Not wired into the game: no entry from the build menu, no real WORLD DTO, no real crates/warehouses (the fixture invents them), no real distance, no server rights (W1 `access`/`owner`).
- Two clients = two tabs on one localStorage, not two sockets; no reconnect test; no thousands of units.
- 844x390 and 874x402 not run; only 956x440 EN/RU.
- Stage rule (single active stage) and the commit-on-covered rule are my proposal and must be confirmed by WORLD/Lead.

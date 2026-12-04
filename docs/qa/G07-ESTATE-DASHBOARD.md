# G07 — Estate / property navigation dashboard (lab, IN REVIEW)

Status: IN REVIEW. LAB ONLY: `?eslab=1[&lang=ru|en][&viewer=A|B|C|G][&n=1000][&bar=1]`, labelled MOCK DATA, not wired into the game or the map. No game authority is touched: the panel reads a model and sends one request type (change access); Route, Open storage and Repair are navigation hooks only (recorded in `window.__eslab.calls`).

## What is real and what is mock
- REAL (imported from `shared/rights.ts`): `can(state, pid, act, target)` decides who may use, take from, repair or change access of a property; roles owner/host/adult/child/guest. The panel never decides rights itself and shows the reason when something is disabled (owner only / no rights / village landmark).
- PROPOSAL (needs Lead/WORLD confirmation): the DTO in `client/src/estate/dto.ts` (`EsProperty` with kind, region, owner, access, status, workers, storage rows, transport load, revision) and `setAccess {id, access, revision, requestId}`.
- MOCK: 30 fixture properties (6 land, 8 buildings, 6 workshops, 6 storage, 4 transport, including the village hall), four viewers (Anna host adult, Boris adult, Kai child, guest), persistence in localStorage (two tabs = two clients), the access authority with stale-revision, idempotent replay and a "lost reply" switch.

## Panel (956x440)
- Header: persistent search (name, place, owner; every word must match; ё = е), mock badge, viewer, refresh.
- Filters: kind chips (land/buildings/workshops/storage/transport), "Whose" (all/mine/family/public/needs attention), order (nearest/name/status). A public thing owned by me counts as "mine", so "Public" means public things that are not mine.
- Rows: icon, name, region, compass and distance from the viewer, workers/rows/load/durability, access chip, status mark (shape + colour, never colour only).
- Detail: owner, where, status with the reason (e.g. "Missing stone: 12 needed"), workers, storage rows meter, transport load, access segmented buttons with a plain-language description and a two-step Apply, actions Route / Open storage / Repair.
- Visibility: personal items of other people are not shown at all and a direct request for them looks like "unknown"; family items are hidden from guests; landmarks and public items are visible to everyone.
- Paging: 40 rows, "Show more". The poll is skipped when the tab is hidden, a request is pending or an access change is unconfirmed.

## Tests
- `tests/g07-estate.test.ts` — 18: visibility per role, rights vs the real `can`, search/filter/sort, route compass, summary, 5000-property filter timing, lab authority (change, stale, hidden id, replay), mock-isolation boundary.
- `tests/e2e/g07-estate-lab.spec.ts` — 4, real CDP touches, 956x440: EN host (search, kind chip, attention filter, forge blocked reason, Route hook, access preview, confirmed change, lost reply and retry = one change), EN child/guest/landmark (disabled controls with reasons, hidden items), EN 1000 properties (paged 40 -> 80, render 9.8 ms for 80 rows over 866 matches, 6.5 ms after a search), RU (long names, owner search, status order). Buttons/selects/input are at least 44x44, no horizontal overflow, footer inside the viewport. The Whose/Order selects are set with `selectOption` (native pickers cannot be touched through CDP); everything else is real touches.

## Evidence (956x440)
`docs/shots/g07-{overview,search,attention,detail-blocked,access-preview,child,guest,1000}-en`, `g07-{overview,detail}-ru` (`-956x440.png`).

## NOT done / honest limits
- Not wired into the game, map or HUD; Route/Open/Repair are hooks, no real map route. DTO is a proposal until Lead/WORLD confirm; the only mutation is access.
- The lab hides the game canvas, so "no frame regression" is only partly evidenced (paging at 40, hidden-tab poll skip, filter timing in vitest, `renderMs` in e2e). Needs a run with the real scene under SwiftShader/real GPU.
- Two-client behaviour is a localStorage fixture, not real sockets. Not run at 844x390 / 874x402.
- At 956x440 the list and detail share about 270 px of height (header, note, chips, selects); the kind chips scroll horizontally and the "Whose" label is truncated for "Needs attention". Acceptable for a lab; the real HUD placement should give it a full-screen mode.

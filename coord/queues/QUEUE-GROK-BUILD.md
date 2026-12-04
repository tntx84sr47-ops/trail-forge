# QUEUE-GROK-BUILD — substantial client/build lane
Owner request 2026-12-04; proposed continuation of inbox-grok.md. Read CLAUDE.md, coord/OWNERSHIP.md, coord/QA.md, coord/queues/README.md and docs/world/ECONOMY-2.md. Existing T12/T22/T23/T5 are done/in review: do not reimplement. No hot-file edits beyond approved hook, no duplicate WORLD map or ITEMS repair panels, no server balance/renderer/art ownership. New panels in client/src/ui/panels/**, start/**, E2E and QA zone. Each visible task RU/EN, real touch 956x440 screenshot, actual build SHA, root/client tsc and Vitest, two-client tests when relevant. Blocked server dependency => report BLOCKED, move to an independent task; mocks explicitly labeled lab-only. Do not push unreviewed runtime contracts; keep main green.

## G01 P0 — first 15 minutes integration
Fresh spawn -> camp -> aim -> gather -> physical pickup -> storage -> tool craft -> build -> reload, two clients. Fix client interaction/cue/shoulder camera, panel dismissal, touch, localization. Reuse existing gather selector; no duplicate core. Done: no invisible target/dead end/duplicate pickup, state before/after and timed screenshots.
## G02 P0 — graphics/performance evidence
T30 opt-in before/after camp, forest, shore, village, rain/night, boss. Same camera/DPR; 180 frames p50/p95, calls/tris, load/memory, top five offenders with owners. Test overlays under load. SwiftShader not physical phone; real device separately. Existing labs only.
## G03 P0 — construction placement
Extend T23 blueprint UI: readable footprint on uneven terrain, rotate/snap, collision/support/slope/rights reasons from server, cancel, cost confirmation. No client authority. Done: rotate/build/cancel, denied nonowner no mutation, touch captures.
## G04 — staged construction planner
Blueprint bill of materials, delivered/reserved/missing, stages, nearby authorized inventory/crates, deposit preview, delivery log. Existing W1 permissions. Requires WORLD/Lead DTO; mock if blocked. Done: two clients deliver, reload, cancel refunds only allowed reserves.
## G05 — storage and cargo UI
Agreed ITEMS adapter, preserve existing e1-ui/items-weight owner. Distinguish mass/rows; search, filters, split stack, transfer category/all, exact grade/uid/durability, warehouse location/ownership, capacity preview, overflow retained. Done: thousands of units, full destination, partial transfer and reconnect with no loss.
## G06 — progression panel
I1 levelStats contract; six paths, XP/current-next, prerequisites, source history, level 5/30/150/1000 and migration. No fake perks; lab if blocked. Done: displayed effects match actual server.
## G07 — estate/property navigation
Single dashboard: land/buildings/workshops, storage, workers, transport, access, status, route to site. Read model from Lead, no competing authority. Done: 30 mixed properties searchable, permissions respected, no frame regression.
## G08 — exchange component lab
Independently develop labeled mock lab: simple buy/sell, advanced depth, real-fill history layout, regional selector, cash vs escrow, empty/stale states, accessibility. Propose DTO: marketId,itemId,grade/uid,revision,best bid/ask,depth,fills,wallet/escrow,quoteId/expiry. No mock data in production. Done: RU/EN, long names, zero depth, 1000+ qty, price changes at 956x440.
## G09 — live exchange browse/quote
Depends ITEMS E2 read DTO. Five markets, search/category, price history from fills only, location/ownership, quantity/depth-aware quote incl fees/slippage/partial fill and expiry. Stale quote re-confirm; no client price authority. Done: 600-unit two-level quote and insufficient depth; compare server result.
## G10 — orders and escrow UI
Depends E2 write DTO. Limit and immediate-or-cancel market orders, confirmation, reserved cash/items, partial fills, cancel residual, receipt, retry/stale revision handling. Done: 2 clients match, partial cancel, duplicate tap/reconnect, no item or money loss. Never show optimistic fill as final.
## G11 — warehouse pickup and delivery
Depends E4 WORLD route and ITEMS shipment DTO. Show physical stock, load/route/vehicle, ETA and capacity, freight quote, delivery progress, receipt. Trade does not teleport items. Done: two players ship across regions, reconnect, full destination blocks safely, Family no permanent loss.
## G12 — worker recruitment and home workshops
Depends E3 worker DTO. Named adult NPC specialties, wage, training, availability, commute/workplace, voluntary hire, escrow, rest, assignment, dismiss/pause. Simple choose-worker screen and advanced roster. Done: one worker cannot work two shifts, no family child hiring, no double payment.
## G13 — manufacturing dashboard and automation
Depends E3 batch DTO. Input/output bins, batch size/time/cost, worker/tool/fuel, stock targets, buy ceiling/sell floor, budget/stop loss, pause, reason for block, completion notice. No per-frame sim on client. Done: sawmill batch, missing inputs/wages/full output, offline catch-up, restart, no duplicate.
## G14 — player contracts and public procurement
Depends E3 escrow DTO. Post/accept/decline material, craft, freight, build or repair contracts; exact qty/grade/location/deadline/reward, partial delivery policy, escrow, cancellation/refund, receipts. Done: 2 clients fulfill paid contract; invalid deliverable rejected; expiry refund and no double payment.
## G15 — finance and market intelligence
Depends ledger read DTO. Revenue/cost/profit vs cashflow, wages/freight/fees/upkeep, conservative inventory at book depth, assets/liabilities, sales history, alerts for stockouts or loss; no self-trade price inflation or promised profit. Done: illustrated ledger balances reconcile to server; empty account readable; simple and advanced views.
## G16 — integrated economy UX regression and scale
First earnings -> cart -> hire -> production -> exchange -> delivery -> reinvest; test offline solo, 2 clients and mature estate. 500 rows/order list virtualized; 60 work slots do not create 60 visible NPC rigs. Capture RU/EN touch, a11y, real device when available, network loss/restart. Track time to first useful action, error recovery, no forced micromanagement.
## G17 — polishing and audio/UI consistency
Village sound mix and explorer sounds with Audio owner; UI typography/icons/contrast from ChatGPT art, consistent navigation, reduced motion, localization, no overlay on reticle. Real device listen and touch, not headless audibility claims.
## G18 — release QA and owner playbook
Exact build, old family save + new world, two physical phones if owner available, 20-minute traversal and economy session, no hidden mock states; screen/video and bug list with reproduction. No claims of DONE until evidence. Review blockers and return to any skipped G task.

Start G01/G02/G03 now after Lead acknowledges queue; G08 can progress in parallel with server readiness in isolated branch. Every report DONE/IN REVIEW/BLOCKED + SHA + tests/screenshots + next task + Suggestions.

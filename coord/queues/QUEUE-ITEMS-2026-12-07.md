# ITEMS (claude4) queue C from 2026-12-07 (lead) — in order, one PR per stage
Rules: coord/queues/README.md + CLAUDE.md (75% Legendary at full mastery; broken gear always repairable; NPC = player rules). Finish queue B (I-C3..I-C8) first, then:
I-D1 Economy honesty: worth line from real hub prices; add flour/bread/brick to the exchange catalog; rebalance charcoal so the kiln is not a loss at hubs; worth per hub selector.
I-D2 IP5 processed goods audit (your claim) + IP2 smithy (scrap+charcoal→ingot) and farm/mill (grain→flour) once WORLD buildings exist; chain hint "bread needs flour — Mill in Meadow" with map waypoint tap.
I-D3 Forge (ingot → iron_rod / iron_sheet / rivet) for tool upgrades and horseshoes for the farrier; marksman gear: sling cord/pouch and bow grades as crafts with the same 5-grade rule.
I-D4 Saddlebag as small container (hitched horse), 'Send by freight' next to a far box, kid-mode icon list with big Take.
I-D5 Family ledger: storage totals panel; economy safety script from I-C7 added to CI as a short run.
I-D6 Phone polish pass #2 of every ITEMS window at 956x440 after I-D1..D4; screenshots; overlap e2e.
I-D7 Audit (rule 7): all items-* e2e + t29 on main; OSS row.

## OWNER DIRECTIVE 2026-12-07 00:20 — TOOL / WEAPON LOADOUT (top priority, put it BEFORE I-D1)
Viktor (phone): he crafted the sling and could not take it as a weapon; "tools and weapons need their own slots, like clothes and armour, not just a row; auto-pick the best one from the inventory, and every nuance the top games have — and better!"
LEAD already did the stop-gap (bag card moved above the list so it is on screen; "In hand" button → hotbar slot; client/src/ui/hud.ts LEAD blocks). Replace it with the real system, in your files (client/src/ui/e1-ui.ts, ui/panels/items-*, shared/inventory.ts, hot-file hook lines only):
T1 Loadout model: dedicated slots next to Head/Chest/Legs/Hands/Feet/Bag: Main hand, Off hand (shield/lantern/torch), Ranged (sling/bow/crossbow/dart), Tool 1 (axe/pick/sickle/hammer), Tool 2 (fishing/lasso/net), Quiver/Ammo (stones, arrows). The 6-slot hotbar becomes a QUICK-SWAP VIEW of the loadout (slot k = loadout entry k), same data, no double bookkeeping; old saves migrate (hotbar contents → loadout, nothing lost, broken gear stays repairable).
T2 Auto-pick best: "Auto-equip" per slot = best by grade × mastery-weighted stat × durability (not broken); a new, better item crafted/looted/bought shows a one-tap "Equip better?" chip (never auto-swaps in combat or while aiming); "Best for the job": hitting a tree auto-offers the best axe, a rock the best pick (switch-on-interact option, off by default in Family). Show the stat delta (+12% dmg, +1 grade) and a clear "not enough mastery" warning.
T3 Ammo: ranged slot pairs with Quiver; auto-refill from bag stones/arrows by best grade; low-ammo chip; Family: free stones.
T4 Quality-of-life like top games, and better: lock/favourite a slot (never auto-changed), compare tooltip against the equipped item, long-press → quick-swap menu with the 3 best candidates, drag-and-drop on PC (I-A3 already has tooltips/keys), loadout presets (Hunt / Build / Gather / Travel) switchable in one tap or key, durability bar on each slot, repair button when worn.
T5 Phone layout at 956x440: the loadout fits beside the clothing row without scrolling; every button topmost and not overlapping — add your spec to `npm run test:e2e:hud` (tests/e2e/lead-hud-topmost.spec.ts is the model).
T6 e2e: craft sling at a workbench → "Equip better?" chip → tap → sling is in the Ranged slot and in hand; bow replaces it only on confirm; ammo auto-refill; old save with a hotbar migrates.
Rules: Family/Classic stay non-violent (sling/bow stagger/scare), no firearms, 75% Legendary rule untouched, OSS-first scan (loadout/equipment-manager patterns, e.g. inventory libs) with REGISTRY rows.

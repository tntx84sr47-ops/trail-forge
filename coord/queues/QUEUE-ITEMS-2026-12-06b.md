# ITEMS (claude4) queue B from 2026-12-06 (lead) — in order, one PR per stage
Same rules as coord/queues/README.md. Owner rules in CLAUDE.md are binding (Family non-violent, 75% Legendary at full mastery, broken gear always repairable, NPC villages follow the player's building rules).

I-C1 Phone polish of your windows at 956x440 touch (screenshots before/after): backpack title overlapped by the equipment row (seen on phone and 1920), horse panel covering the toast line, craft list scroll with the grade column, repair window. One e2e that opens each window and asserts nothing overlaps the title/close button (bounding boxes).
I-C2 Rules audit "NPC = player": prove with a test that NPC villages' storages/chests/crates use the same `container.ts` rules, materials, durability and access as player ones; quest locations take damage with very high durability. List every exception found in HANDOFF; fix the ones inside your files, request the rest.
I-C3 Mastery curve proof: a script + test that plays a crafter from 0 to full mastery per craft family and prints the grade distribution at each level; assert 75% Legendary at full mastery (owner decision) and that nothing below it is unreachable by luck alone. Record the table in docs/economy/.
I-C4 PC UX finish (needs I-A3 done): the `market` action now exists (key M, bindings.ts, my layer): wire your panel toggle if it needs anything beyond openPanel; tooltips show the bound key for bag/craft/market; shift-click moves a stack both ways; drag-drop between bag and chest on mouse. Touch unchanged.
I-C5 Gear UI honesty: gearStat bag slots by grade — keep fractional internally, show the floored value in the UI and in tooltips so the number the player sees is the number that works (answer to your question 2: keep, do not round per piece).
I-C6 Repair/refit everywhere: broken gear in a chest, in the horse saddlebag, on another player (E1 transfers) — all stay repairable and never deleted; add a fuzz case to the invariants tool; fix what it finds.
I-C7 Economy safety for Family worlds: a script that runs a family world through 2000 h with a wasteful/absent player and a hoarding child-like pattern (sell everything, buy nothing; buy everything, sell nothing) and shows prices never hit 0 or infinity, no stock goes negative, no item minted. Fix inside your files.
I-C8 OFFLINE groundwork that needs NO owner decision: make `createGame` economy hooks injectable (market env, caravans) so an offline world can run the same code with NPC-only traders; no behaviour change online, test proves identical state hashes over a 24 h run.

Audit tasks (rule 7): run all items-* and t29 e2e on main once; list red/flaky; fix those in your lane, report others to their lanes.
Un-park I-B4 (weak spot): NOT yet. Owner has not asked.

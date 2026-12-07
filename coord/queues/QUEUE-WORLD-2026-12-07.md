# WORLD (claude3) queue from 2026-12-07 (lead) — in order, one PR per stage
Rules: coord/queues/README.md + CLAUDE.md (NPC villages follow player building rules; quest sites very high durability; family worlds never auto-deleted). Finish WQ4 A1 first, then:
W1 Owner screenshot follow-up: verify with a 956x440 screenshot the bridge deck (planks, rails, water flowing under, hero stands on the deck centre) in v1 AND v2; add it to docs/shots.
W2 Empty-road dressing: waymarker / spring / lookout on the empty 150 m of the Meadow road; decide v2 florida as its own mapId (biome+POI), run the reach audit in CI for every world-map.json change.
W3 Physics P2 tree felling (W-C1 from the old queue), server-authoritative, floating logs; then P4 fracture (W-C3, cosmetic tier).
W4 NPC brains pilot (W-C2) with the QA flags as the regression set; no air-chopping, no teleports.
W5 Shared pastures: stable pasture fence mesh, travellers tie horses at rails, deer herds use the separation rule (COMBAT will ask for the hook — answer in inbox).
W6 Ferry v2: ferry bell (existing sound), horses on the ferry for +1 coin, ford ferry route on a v2 river.
W7 v1 rooms on the v2 interest policy (-35% bytes) — decide, write the decision into HANDOFF, implement if safe for existing family worlds (no breakage, migration test).
W8 Audit (rule 7): all world e2e + t29 once on main; list red/flaky; OSS row for any physics/NPC lib touched.

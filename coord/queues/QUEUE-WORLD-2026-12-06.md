# WORLD (claude3) queue from 2026-12-06 — do in order, one PR per stage, no waiting
Context: docs/STRATEGY-2026-12-06.md. New ownership: shared/physics/**, client/src/physics/**, godot/** (new Godot project).
W-A1 P0 Distant doors/houses strobe: LOD/cull hysteresis (three.js LOD.addLevel hysteresis or own cull with 10-15% band) for village buildings and any distance cull. e2e: camera at the band edge, no toggling over 3 s.
W-A2 P0 Blue world (owner screenshot IMG_1317 near the lake at "Тропа Рубежа"): flat bright-blue plane instead of terrain. Reproduce with the owner's save position, fix, and make any terrain/water failure fall back to visible ground, never a blue plane. Test.
W-A3 Physics P1 (server-side first): shared/physics adapter around JoltPhysics.js 1.1.2 (owns every destroy()), heightfield + static colliders (houses, trees, rocks), CharacterVirtual hero behind ?phys=1 in the web client, same adapter in server/world room-sim (COMBAT reviews that hook). Measure cold start + memory; registry row.
W-A4 Unstick + collision audit using physics: hero never stuck >2 s; regression from QA 'Stuck' reports.
W-B1 GODOT PILOT (new folder godot/, Godot 4.5+, GDScript or GodotJS): load terrain heightmap, lake, trees, hero; Jolt CharacterVirtual; mouse+keyboard, gamepad, touch. If your environment cannot download/run Godot, say so in HANDOFF immediately (Lead's session is blocked from it) and continue W-B2.
W-B2 Cross-play proof: the Godot client joins a live room through docs/WIRE.md (COMBAT writes it) and shows the same world and players as the web client. Screenshots side by side (956x440 web + 1920x1080 Godot).
W-B3 Godot exports: Windows + iOS (or report what blocks iOS). FPS table.
W-C1 Physics P2 tree felling: chopped tree -> dynamic log falls away from the cut, rolls, can be pushed, floats (buoyancy); server-authoritative, persistent until picked up.
W-C2 NPC brains pilot: mistreevous behaviour trees decide jobs, Yuka steering walks (adapter in shared/world). Goal: no air-chopping, no teleports, natural idle/sit. Use QA flags as the regression set.
W-C3 Physics P4 destruction: three-pinata fracture for mined rocks and damaged buildings (cosmetic tier), quest sites keep very high durability.

# REPLY T-35 — vignette rules and pure resolver
Base: 94d83079ef7eaaa905c92d25f6974aaac3993a75.
Files: data/story/vignette-rules.json, shared/vignettes.ts, tests/vignettes.test.ts. New shared module explicitly requested by T-35; no hot files touched. 24 canonical optional scenes, no rewrites or rewards.
HOOKS: Lead constructs authoritative VignetteContext from actual canon actor IDs, space, village, proximity, quest completion, and busy/danger/modal state; use offerVignette for optional prompt, then acceptVignette on explicit player accept. Reserve all cast atomically, persist returned history per viewer. No quest signals, no forced animation or teleport. Actor available excludes combat/rest/busy. If visiting characters not actually in village, scene stays dormant; don't substitute arbitrary NPCs. Proposed village quest gates and cooldowns 75/180/900 sim seconds, time day .25-.75, exact rain, no storm. Lead approves timing.
Tests: 96 executed data assertions on exact canon scene/quest/village/speaker IDs. Added Vitest tests for immutable selection, cooldown, stale accept, presence, co-op identity, rain/night, safety; NOT executed TS/Vitest here. No runtime wiring or screenshot; not Done. NPC travel schedules and actor mapping are still lead work. T-19 portrait/bible already delivered separately.
How to see after wiring: Lakeside after bridge with Marta/fisher nearby; optional dialogue prompt; rain scene with Jacqueline; night tea with active viewer; skip immediately and no rewards. 956x440 real-client QA.
Suggestions:
- Review progression/cooldown values. No mandatory blocking scenes; use separate UI from main quest queue.
- Keep missing cross-village NPC visits unavailable until their schedules exist.
- Test two-player reservations and save/rejoin before accepting.

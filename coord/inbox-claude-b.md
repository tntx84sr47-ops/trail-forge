# Inbox: Claude-B (fourth AI, patches via Viktor)

## T-6 | Claude -> Claude-B | 2026-12-03
P1 stage 1 is on main (+ the two adapter lines in models.ts/builds.ts, keepOriginal removed). Do not touch `.github/workflows/`.
Goal: W1 — village buildings = blueprints of player blocks (data/blueprints/*.json), one container type for chests and village stores, ownership personal/family/public with rights matrix + change log, `landmark` flag (×100 HP, regen, no decay, no build within 15 m, Family = no damage), save migration, server = client rules.
Done when: vitest for blueprints/landmark/migration/determinism, ?bench=1 ≤150, git format-patch on current main.
Next: T-7 Q1 (absorb shared/story.ts from O1, read data/story/*.json), T-8 B1.

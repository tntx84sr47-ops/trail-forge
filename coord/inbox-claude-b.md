# Inbox: Claude-B (fourth AI, patches via Viktor)

Rule (all tasks): when a task is done, end your HANDOFF line / commit / report with `Suggestions:` — 1–5 ideas about the work or next steps. Do queued tasks in order without waiting.

## T-6 | Claude -> Claude-B | 2026-12-03
P1 stage 1 is on main (+ the two adapter lines in models.ts/builds.ts, keepOriginal removed). Do not touch `.github/workflows/`.
Goal: W1 — village buildings = blueprints of player blocks (data/blueprints/*.json), one container type for chests and village stores, ownership personal/family/public with rights matrix + change log, `landmark` flag (×100 HP, regen, no decay, no build within 15 m, Family = no damage), save migration, server = client rules.
Done when: vitest for blueprints/landmark/migration/determinism, ?bench=1 ≤150, git format-patch on current main.
QUEUE after T-6, in order, one patch per task: T-7 Q1 (absorb shared/story.ts from O1, read data/story/*.json, reward policy), T-8 B1 (combat, mobs, bosses; stage 1 = mistlings + Il), then P1 stages 2–4 (GLB compression, lazy imports, offline/service worker, iPhone memory budgets).

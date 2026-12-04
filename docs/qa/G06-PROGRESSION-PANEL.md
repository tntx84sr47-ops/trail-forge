# G06 — Progression panel (lab, IN REVIEW)

Status: IN REVIEW. LAB ONLY: `?prlab=1[&lang=ru|en][&level=5|30|150|1000][&bar=1]`, labelled MOCK DATA, not wired into the game. Existing skill UI and the `spendSkill` / `resetSkills` commands are untouched.

## What is real and what is mock
- REAL (imported from `shared/`): level curve (`requiredXp`, `xpAtLevel`, `advanceExperience`), level power (`levelPower`), skill ranks and effects (`skillEffects`, `skillPointsFree`, `spentPoints`). Every number on screen is computed from these; nothing is hard-coded per level.
- Four paths are real (Builder, Tracker, Trader, Farmer; ranks 0-5 = Apprentice..Grandmaster). Artisan and Guardian are shown explicitly as PLANNED: no server hook, nothing learnable, no point spent.
- MOCK: persistence (localStorage), the XP source history, the `learn` request/answer (`revision`, `requestId`, `toRank` are my proposal; the real `spendSkill {branch}` has none of them), Jacqueline's ranks.

## Panel (956x440 landscape)
- Left: level medal, exact `xp / need`, remaining, next-level deltas (+15.4 hp at 5, +0.46 at 150, +0.014 at 1000, never a flat +10), free points or "all paths learned" or "next point at level N", XP source history (a spree of the same source in 60 s collapses to one line, "+3 XP · gathered wood x3").
- Centre: six rows x five milestones. Learned = filled with a check mark, next = ring with "+", locked = dim number, planned = dashed "?"; colour is never the only signal. "Advanced" replaces the centre with the real level power curve (levels 1/5/30/150/1000 + current) and states the PvP factors as a proposal, not wired.
- Right: selected node, "Preview - not confirmed by the server yet" vs "Active now", current -> next effect per row with scope chip (you only / whole family), prerequisites (previous rank, one point) and Learn. A family-best effect that another member already covers (Jacqueline has Trader 2) is reported as "no change", not as a gain.
- Bottom: plain-language summary of what is active now.
- Learn sends one request; only the source's answer changes the screen. Stale revision, no points, out of order and already complete are refused with a reason. A lost reply keeps the request id, so pressing again is a replay and spends exactly one point.

## Tests
- `tests/g06-progression.test.ts` - 20: xp/level numbers vs the real model at 5/30/150/1000, anchors (13,762 at 150), points never unspendable (2000 random states agree with `skillPointsFree`), node effects equal `skillEffects` for every branch and rank, covered family effect, log aggregation, summary, lab authority (learn, stale, bad rank, no points, maxed, lost reply replay, xp via real curve), mock-isolation boundary.
- `tests/e2e/g06-progression-lab.spec.ts` - 3, real CDP touches, 956x440: EN level 5 (preview, confirmed learn, lost reply and retry, planned path, locked rank), EN levels 30/150/1000 (covered effect, exact XP numbers 13,762 and 516,537, advanced curve, all learned), RU levels 5/30/1000. Every test checks all buttons are at least 44x44 CSS px, no horizontal overflow, summary inside the viewport.

## Evidence (956x440)
`docs/shots/g06-level{5,30,150,1000}-en`, `g06-level{5,30,1000}-ru`, `g06-preview-en`, `g06-lost-reply-en`, `g06-planned-en`, `g06-covered-en`, `g06-advanced-en`, `g06-all-learned-en` (`-956x440.png`).

## NOT done / honest limits
- Not wired into the game or the HUD; no real server answer; no two-socket run. The `learn` shape needs Lead/ITEMS agreement (or the panel sends the existing `spendSkill {branch}` and treats the next snapshot as the answer).
- Respec (`resetSkills`), the level-up toast and the "+12 XP · source" toast are not part of this lab; the XP history needs a real event source (idempotent event ids) from the server.
- Artisan and Guardian are design proposals only. No tactical loadout slots (owner decision pending).
- PvP factors are shown from `levelPower` but flagged "not wired".
- Not run at 844x390 / 874x402, no safe-area device test (the CSS only pads `env(safe-area-inset-*)`), no screen reader pass. Text is >= 13 px (12.5 px on the scope chips).

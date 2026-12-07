# J1 — Jacqueline optional: hard-dependency audit (WORLD, 2026-12-07)

Owner clarification 2026-12-06 (coord/QA.md): Jacqueline is no longer an automatically present, predefined companion. She
creates her own playable character. New worlds must be fully playable solo. Existing saves and companion records are kept
(no silent deletion). Optional companion functionality stays. Lead owns the shared/core hooks.

This is the WORLD answer to the peer question "Lead/WORLD identify all hard dependencies". It is an audit, not a removal.
Line numbers are from main on 2026-12-07; the spot checks marked ✔ were re-read by hand, the rest come from a full read-only
sweep of shared/, client/src, server/ and data/ and should be re-checked by whoever edits the line.

Guard test: `tests/world-j1-solo.test.ts` — no quest goal names her; the whole quest line (prologue → epilogue) plays with
her parked 600 m away; nothing she gives is needed; the WORLD follow hook tolerates her absence.

## Verdict

**Nothing blocks solo play today.** Every quest step completes by dialog, NPC talk, gather or POI signals; bosses can be
calmed solo (`tests/cq3-solo-without-jacqueline.test.ts`). The problem is structural: `state.companions.jacqueline` is a
**required** field, created for every new game and re-created on every load, and ~20 places read it without a guard. So
"not present" cannot be expressed yet.

## Findings by area

| # | Area | Where | What | Severity | Reversible fix |
|---|---|---|---|---|---|
| 1 | state | `shared/types.ts:734-736` ✔ | `companions: { jacqueline: JacquelineState }` required | blocks removal | `jacqueline?:` or `present?: boolean` (missing = true for old saves) |
| 2 | spawn | `shared/create-game.ts:578-580` ✔ | every new state gets `defaultJacqueline(camp)` | blocks removal | default `present:false` for new worlds |
| 3 | spawn | `shared/create-game.ts` `newGame` (~3191) | re-creates her on every new game; `character` is only `'hero'\|'jacqueline'` | blocks removal | `companion?: boolean` on `newGame` / `CreateGameOpts` |
| 4 | save | `shared/save.ts:236-241` ✔ | merges the saved record over the default; a save without it keeps the default AI | revives her on load | load keeps `present` exactly as saved; missing = true |
| 5 | save | `shared/jacqueline.ts` `repairAccidentalJacquelineClaim` (~357), run on every create/load | turns an unclaimed record back into an AI companion | revives her | skip when `present === false` |
| 6 | **safety** | `shared/combat/companions.ts:36-42` ✔ | single player: child protection (never targeted in Family/Classic) only when `state.player.id === 'jacqueline'` | **a solo child on her own character is not covered** | key it on the profile (`parental.profile === 'child'`), not on the character id — COMBAT |
| 7 | skills | `shared/skills.ts` `FAMILY_IDS = ['hero','jacqueline']` | `sanitizeSkills` keeps only these keys | independent characters lose skills on load | per-member keys — ITEMS |
| 8 | identity | `shared/multi.ts` `PlayerChar`, `shared/types.ts:7` `CharId` | only `'hero'\|'jacqueline'` | limits independent characters | widen to a creator id — Lead |
| 9 | gather | `shared/jacqueline.ts` AI tick (~224-245) | AI picks fiber near you into your pack | degrades slightly | optional-companion perk only |
| 10 | family roles | `shared/jacqueline.ts` `claimJacqueline` (~291-302); `server/world/hub.ts` `claimCompanion` (~432-447) | claiming gives a starter kit and forces `profile='child'`, `familyMode=true`; any non-host family guest may claim | an adult guest becomes "child" | starter kit moves to character creation; claim opt-in |
| 11 | story | `shared/story.ts` ~758 | only the AI Jacqueline carries on with a station whose owner dropped offline | degrades co-op | helper independent of her |
| 12 | story text | `data/story/act1..4-dialog.json` (~66 scenes), `shared/story.ts` ~506/510/533 (speaker `'jacqueline'`) | narration assumes her | narrative only | per-line `requires:'companion'` or speaker fallback — ChatGPT (data/story) |
| 13 | quests | `data/quests.json` `prologue/cast`, side quest `cast_signatures` | about her cast; complete by dialog / NPC talk | narrative only | gate `cast_signatures` behind the companion |
| 14 | HUD | `client/src/ui/hud.ts` Team menu `jac-order`/`jac-guard`, name plate, minimap dot, "Play as Jacqueline" | assume she exists | cosmetic | hide when absent — GROK/Lead (hot file) |
| 15 | render | `client/src/main.ts` rig build, per-frame show/hide, camera occlusion list, grass trampling | rig always built | cosmetic | `visible=false` when absent — Lead (hot file) |
| 16 | net | `server/world/hub.ts` `jacBy`, `roomView` | she is never replaced when a real second player joins | — | follows #1 |
| 17 | WORLD | `shared/world/follow-v2.ts` `jacFollowPre/Post` | read her unguarded | — | **fixed in J1** (null-safe) |

Unguarded reads that would throw if the field were simply removed (from the sweep): `shared/create-game.ts` (~8 sites),
`shared/combat/companions.ts` (2, every tick with mobs), `shared/jacqueline.ts` (7), `client/src/ui/hud.ts` (4),
`client/src/main.ts` (4). Tests that assume her: `jacqueline-j1`, `b1-companions`, `jac-repair`, e2e `jacqueline.spec`.

## Proposed reversible migration (for Lead)

1. `JacquelineState.present?: boolean`. **Missing means true**, so every existing family world keeps her exactly as now.
2. New worlds: `present:false` unless the creator ticks "bring a companion" (RU/EN). A menu command can toggle it later
   both ways; the record (claimedBy, progress, gear) is never deleted.
3. One helper `jacPresent(state)`; the AI tick, `tickCompanions`, story helper, hub claim, HUD, minimap, Team menu and rig
   check it. That is about 20 one-line guards — no data change.
4. Separate stages: #6 child protection by profile (COMBAT, safety first), #7/#8 independent identities (ITEMS + Lead),
   #12/#13 optional text (ChatGPT data/story).

## Order I suggest

#6 (safety) → #1–#5 (flag + guards, Lead) → #14/#15 (UI) → #7/#8 → #12/#13. WORLD will take any world-side guard that
lands in WORLD files.

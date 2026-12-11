# W2-03 checkpoint 7 — weapon economy / melee durability defect

## Actual execution

Existing artifact 16469221173 / Pages run 48672543944 / build 5e33e153c14c3f1d7ebac395516ee84c47327bf1. Original compiled create-game-BSKN8Lva.js SHA256 a04f7acfc39427cba0ea599a6701348639b54540cc083cf74a0f100503d5e6f0 independently rechecked. Node22.16.0, unchanged chunk. Run W2-03-weapons-replay.mjs next to the extracted chunk and sibling modules: actual exit1, 28 pass / 12 fail (10 scenarios × four seeds42/43/44/2026). Script Git blob 2ed9da600c0288a95721175c3ae3ca1a02f4d433, SHA256 ae0c05b5c6d2590b3f07a1f53306a477f2225d5f3d83390b8874ae49f0fb942c; actual JSON stdout SHA256 caabeaba25f28b416b70877d64a5ab65c56461ea12afa3706abe8d8dedba3051. Test fixtures seed ammo/graded equipped rows and synthetic mob positions, but exercise original actual command/tick code.

7 scenarios green in all four seeds: short bow draw spends nothing, real release consumes one arrow and one durability, repeat blocked; empty quiver no wear; crossbow ammo/reload; Family crossbow refused; broken Hardcore bow no shot/spend; Family broken sling still throws without stones; Hardcore empty sling no wear.

3 scenarios red in all four seeds:
- Family rejected strike returns family-safe toast, wolf bar100 unchanged, but starter axe durability 100→99.
- Hardcore immediate cooldown strike leaves target bar unchanged, but durability 99→98.
- Hardcore empty swing (target behind/out of reach) emits swing, no damage, but durability100→99. This contradicts current T-18 wear-on-hit contract, not a separate game-design decision.
One root cause, not 12 distinct bugs.

Additional actual severity probe: fresh createGame({seed}), setFamily true; run 100 strike commands without ticks. All four seeds reported initial100, 100 family-safe refusals, final0, simTime0. This is synthetic direct core API, not a real player/UI exploit verified. Exit0 means the defect reproduction succeeded; NOT a gameplay pass.

## Exact main source parity

Main 8ac005b94ca5c30fdf75b1d41b9a546e2ca21d1f. All three relevant source-map originals hashed locally with git hash-object and match fetched current main:
- shared/create-game.ts 3afa35b42d825b4d216e518b8d3f46e56134cd8e, lines1023–1030 and2530–2532: playerMeleeDamage invokes weaponHit before meleeStrike evaluates refusal or target. Other call sites 2372/2551/4008 must be reviewed separately.
- shared/combat/strike.ts a36e2b6b5af34926ba5c4348b57c7e3a94b6fd9a, lines41–76: Family/Classic, cooldown and no target return without a hit.
- shared/repair.ts e107114194238f1dc4dfc6103197d8a3b8033d2c, lines267–276: weaponHit decrements durability.
Source parity is not a rebuilt current-main run.

## Requested owner fix and acceptance

COMBAT + ITEMS/LEAD own the production files. Split read-only damage/condition calculation from committing wear after an accepted actual hit, preserving per-actor cooldown, weapon role, grade on last usable point, once per successful swing even when axe cleaves two targets, warnings, broken-tool bare-hands behavior, Family safety, and the other native/Jacqueline hit call sites. No rollback hack on state and no blanket change to all action/gather paths. Do not consume wear for Family refusal, cooldown or empty strike (T-18 contract). Add existing test-suite regression, use these exact replay expectations on a freshly built approved candidate. Test starter and crafted UID/eq tools, durability1→0 and subsequent bare-hands, one wear per accepted two-target cleave, no duplicate wear on retry, two actor slices, save/reload. No source patch written here, no owner approval inferred.

Cumulative original artifact: 100 primary outcomes across checkpoints5–7, 88 pass/12 fail; severity probe separate (4 reproductions). Not 100 E2E tests. Real browser input/animation/latency, server authority, natural fights and actual current main remain untested. Suggestions #363: gate wear on accepted contact and keep failed-action conservation checks. No main/workflow/merge/deploy.

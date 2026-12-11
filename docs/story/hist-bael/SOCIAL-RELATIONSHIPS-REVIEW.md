# HIST-SOCIAL — trusted interactions and relationship boundaries
Review only; parent #1056/#181; source main 4d3ce77f0cbbe726149bb174893826d09d024c55. Script e1a9e277bf28c3d78a3e762a8c6a6dd43d2b9a05, blob 871ad927c56dc964f0b4ddd02a4a3b0a81b1ffed. Existing STORY/ITEMS/WORLD/COMBAT/LEAD retain writer rights. No personal relationship runtime or economy added.
## Evidence
- shared/dialog.ts 13e9b1c5632c8ad36a20560f1b59a2a2241813a1
- shared/inventory.ts 197a6b11b721da4e3f4cf12d183c8f3f550edd24
- shared/villages/sim.ts a38ec95e0a4cc34269b83cce7a45ad1287820e4d
- shared/create-game.ts 9effcf407e10c38614e8799fbc83a49b6905ae78
- shared/multi.ts 2969d39a568b7c363728d182c1ca868789eca248
Executed copied helper code in V8 and replayed committed blob. 4920 fixture cases (bag qty0–40, requested1–20, project present/absent, relation -100/0/95). 1830 stale-project cases debit inventory and return failure; candidate checks project before debit, 0 failed assertions, preserves successful outcomes exactly. 1830 successful cases credit both project delivered and stock; existing deliverToProject only credits delivered, so reconcile accounting before any further changes; no assertion of a live exploit or whether credits are intentional. 402 finite stance cases pass expected existing threshold rules; explicit atWar takes precedence. No actual dispatch, multiplayer, save, game or device replay. 
Existing relation is village-wide 'player' shared field, not personal relationship. Gift changes village relation, NPC mood/hostility, consumes a plain item. Diplomacy uses elder guard in dispatch; do not bypass. Existing alliance/war and Family safety policies remain authoritative. Do not infer authorization from UI or from helper checks. Current legacy quest identity contains village/key/quantity, not project ID; narrow reorder does not solve replacement project identity; separate gate.
## Design proposal: seven independent social dimensions
1. Familiarity: NPC recognizes the specific hero from actual encounters.
2. Reliability: remembers fulfilled obligations, not just gifts.
3. Friendship: optional mutual trust and shared experiences, no forced romance.
4. Professional respect: actual trade/work outcomes; never grants invented skill or money.
5. Household relationship: approved stable identity and invitations; independent from property rights.
6. Settlement standing: existing shared relations and diplomacy, distinct from personal feelings.
7. Legal/faction standing: historical source and owner approval required; separate from wealth and affection.
No new scores, persistence keys, numeric weights, rewards or character affiliations approved. Avoid duplicating LIFE-PATH, household, spatial atlas or quests. NPC mood is presentation, not a permanent permission; conversation doesn't transfer goods or ownership.
## Eight fictional encounter patterns (design only)
- Fisher remembers a fulfilled repair promise; reacts differently to unreliable hero.
- Potter refuses a rushed order, offers alternative timing; no arbitrary punishment.
- Trader respects successful delivery; cannot create stock from dialogue.
- Neighbors disagree about market allocation; distinct opinions, no collective mind.
- Child or elder has age-appropriate dialogue, no debt or unsafe role.
- Worker declines job if occupied; no forced relationship or hire.
- Former rival may reconcile after voluntary action; no compulsory forgiveness.
- Visitor is invited to public/work area without automatic access to private home or chest.
Historical personalities/legal rights not asserted; all fictional connective examples. Existing authored dialogue and quest IDs remain canonical.
## Private acceptance (NOT RUN)
S01 actual quest acceptance; S02 project disappears before delivery; S03 no debit when failed; S04 project replaced in same village; S05 normal delivery; S06 stock vs reserved project conservation; S07 insufficient items; S08 duplicate turn-in; S09 actual save/rejoin with active quest; S10 two members deliver concurrently; S11 correct actor attribution; S12 gift and shared standing; S13 elder authorization; S14 Family/Hardcore safeguards; S15 no unauthorized home access; S16 busy NPC unavailable; S17 persistent identity after travel; S18 role-consistent dialogue; S19 no reward from repeat greeting; S20 same NPC state across views; S21 device dialogue animation/audio; S22 source review for historical legal status. 
Next: actual S01–S05 via existing game dispatch; WORLD/ITEMS approve minimal precondition reorder, then review project ID and custody independently. No main edit, deploy, merge, new save schema or device test. Suggestions #363: trust must derive from real receipts, keep personal and shared standing distinct, never let a cosmetic mood bypass rights.

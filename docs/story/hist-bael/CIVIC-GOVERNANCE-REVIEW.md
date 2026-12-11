# HIST-POLITICS — civic participation and authority boundary
Review-only; parent #1056/#181. Main audited 44cfb4ac549f6c2f91cb54d97e9a792dbe2f9d71; original branch base 645b1fc51886aafcce7d1d76aa44d45ae0c61a7d. No parallel politics/rights/AI engine, no main edit. Existing LEAD/WORLD/COMBAT/STORY ownership; reconcile before promotion.

## Evidence and historical boundary
Junta de Andalucía site description: https://www.juntadeandalucia.es/organismos/culturapatrimoniohistoricoydeporte/servicios/directorio-instituciones/detalle/2580.html — Baelo preserves forum, curia/archive, basilica, market and public infrastructure. Official museum basilica: https://www.museosdeandalucia.es/web/conjuntoarqueologicobaeloclaudia/-/basilica — duoviri and limited judicial competence, major matters provincial. Oxford Classical Dictionary tabula Irnitana: https://academic.oup.com/edited-volume/61673/chapter-abstract/548202234 — regional Flavian municipal law evidence for magistrates, decurions, elections and administration. Latin comparative text: https://droitromain.univ-grenoble-alpes.fr/Leges/Irnitana_dOrs.htm . Irni is not Baelo; no exact Baelo charter or individual officeholder for 117 assumed. Do not treat all imperial towns as sovereign states, modern democracies or independent warring factions. No exact office age/property/citizenship rules imposed until dated local evidence and design review. Civil discrimination and slavery contextualized, not player-controlled coercion. Keep enjoyable voluntary civic participation available regardless of historical eligibility for formal office.

## Existing code and diagnostics
dialog.ts 13e9b1c5632c8ad36a20560f1b59a2a2241813a1: player relation stored per village, clamped -100..100 for finite values; stance war flag dominates, then score>=60 ally, >=-20 peace, <-40 war, else neutral. applyPeace requires score>=-20, clears war and NPC hostility; applyAlliance requires score>=60, sets allied flag, does not clear war. declareWar sets war, clears allied and marks non-child-role NPCs hostile. create-game.ts 3afa35b42d825b4d216e518b8d3f46e56134cd8e dialog commands check existing dialog and elder, full network and profile gates not established here. rights.ts 81c5ea9b6f956c84a217da280b076085a9a2aee6 one rights matrix and landmark protection; no politics permission override.
diplomacy-review.mjs d4f8a4d70c97cae1bc20ae2b6d2332c63655f8c0: six normalized bodies checked, 23/23 isolated expected outcomes, six diagnostics: allied+war flags in synthetic state, success for missing-village peace, two flag/score stance disagreements, inconsistent child-profession vs adult-role guard, nonfinite relation accepted. Deliberately inconsistent inputs, no demonstrated reachability from actual game or live attack; expected diagnostic pass is not policy approval. Verify actual reachable paths, UI wording, safety and server authorization before changing. No direct runtime patch.
Correction to HIST-LOGISTICS: villages/types.ts b4359e46b676fdfe39799e14e670d7bbb730ce21 defines CaravanState with position/cargo/members; villages/sim.ts a38ec95e0a4cc34269b83cce7a45ad1287820e4d ticks caravan movement/arrival and launches new caravans, up to four. This IS existing NPC caravan simulation distinct from orderbook car pools. Visible art/physical contacts and cargo conservation across both systems not verified. Reuse existing simulation; no second caravan engine.
Council assignCouncil recomputes caps, rebalances professions, opens project, calls existing jobBrain. Village tier camp/hamlet/village/town based on population, houses, stock capacity and completed building requirements; not political jurisdiction. World governance separate from player's personal reputation.

## Eight optional civic pathways (not guaranteed ladder)
CIV-01 resident/visitor: requests, local needs, civic participation; no property/office grants.
CIV-02 contributor: real material/paid contracts to existing projects, no reputation mint.
CIV-03 respected craft/merchant: existing professional and trade progression, no automatic political authority.
CIV-04 civic petitioner/representative: request hearing, submit proposal, record authorized dialogue; no direct public treasury access.
CIV-05 market/public-works responsibility: aedile-inspired candidate subject to historical eligibility and owner approval; no invented tax or arbitrary shop closure.
CIV-06 municipal council: decurion-inspired participation; recorded deliberation, approved proposals only, no unilateral control.
CIV-07 municipal magistracy: duovir-inspired limited term and jurisdiction, no imperial conquest; actual eligibility/selection unresolved.
CIV-08 provincial liaison: referral for matters outside municipality; no automatic provincial governorship or Emperor path.
Public service can be a standalone career, never compulsory for XP. NPCs retain independent jobs and personal histories. Civil disagreements resolve through negotiation, refusal, legal referrals and actual agreements. Political title not a resource unlock, building permission, command authority or combat modifier.

## First playable civic route (proposal)
Hero hears Emilia/Mark discuss existing shortage; speaks with authorized representative, sees a real pending village project, chooses whether to supply or decline. Existing paid work order or material donation if actual support; do not conflate donation and wage. Capture actual before/after resources/treasury/relationship and quest identity. Follow-up acknowledgement only on authoritative proof. No office appointment, tax, ownership or invented council vote in initial slice. Historical office/term/eligibility gated. Existing #873/#881/#874 QA. BIRD-EYE read-only civic inspector: actual authorized buildings, public needs, active project and known agreements; no private stock exposure or remote command bypass.

## Twenty proposed acceptance cases (not run)
| ID | Priority | Case | Pass criterion |
|---|---|---|---|
| P01 | P0 | Missing or stale village/NPC | Reject without mutation or success toast; existing actor/proximity authority |
| P02 | P0 | Relation thresholds | Preserve legacy thresholds until approved; finite inputs |
| P03 | P0 | Alliance while explicit war | Owner defines transition; no contradictory flags and displayed treaty |
| P04 | P0 | Score versus treaty | Explicitly distinguish attitude from treaty; no invented treaty from score |
| P05 | P0 | Peace | Consistent flags, legitimate NPC hostility restoration and no unrelated faction changes |
| P06 | P0 | Child or contradictory role/profession | Preserve existing safety via shared authoritative predicate; no unsupported combat state |
| P07 | P0 | Family/Classic/Hardcore | Actual existing profile gates and server validation; no new access from political title |
| P08 | P0 | Multiplayer actor rights | Do not allow stale local dialog, wrong actor or remote view to mutate public state |
| P09 | P0 | Replay/save/rejoin | Same valid treaty/state; no repeated effects or new grants |
| P10 | P0 | Existing building rights | Political rank never overrides personal/family/public/landmark permissions |
| P11 | P1 | Public project | One actual existing project and funded material delivery; treasury/ledger reconciliation |
| P12 | P1 | Council worker assignment | One existing council authority; no duplicate employment or ownership of NPCs |
| P13 | P1 | NPC inter-village caravans | Existing state and cargo arrival; no extra virtual/physical stock |
| P14 | P1 | Civic dialogue | Bilingual optional request, permit, refusal or referral; no fabricated success |
| P15 | P1 | Civic view | Authorized data only, stable identities and real state; no remote powers |
| P16 | P2 | Historical appointment/election | Historical eligibility and owner-approved design, not level-based |
| P17 | P2 | Provincial referral | Municipal jurisdiction bounded; no independent imperial war or conquest |
| P18 | P2 | Public procurement | Funded contract, independent authorization and conflict-of-interest policy if approved |
| P19 | P2 | Office end | Term/removal as approved, no lasting privilege or title transfer |
| P20 | P2 | Actual platform QA | Existing private test harness, normal inputs and device proof |
Next: LEAD/WORLD/COMBAT verify current diplomacy state transition and actual profile gate using private approved tests; determine explicit score versus treaty semantics; keep old saves and safety. STORY builds one civic dialogue around existing project only after approval. No new historic legal rules, asset or device proof, no live test/merge/deploy. Suggestions #363: fix state consistency before political office; use actual authority and existing village caravan.

# BAEL-06 — land, tenure, contracts and obligations (review only)

Parent #1056 / REAL-1 #181. Base 645b1fc51886aafcce7d1d76aa44d45ae0c61a7d. Historical design only: no change to production permission, price, ownership, credit, profile or save rules. LEAD/ITEMS/WORLD/UI authority, existing P0 unchanged.

## Evidence and historical boundaries

- Gaius Institutes II §§ 7, 14, 21, 27: https://droitromain.univ-grenoble-alpes.fr/Angica/gai2_Poste.htm and https://droitromain.univ-grenoble-alpes.fr/Angica/gai2_Scott.htm — distinguish property, provincial land, possession/use and inheritance. Gaius wrote later in the second century, comparative classical-law evidence, not a surviving Baelo title of 117.
- Clifford Ando (ed. source), Property in Land in Roman Provinces: https://academic.oup.com/book/10316/chapter-abstract/158051602 — provincial land regime and local complexity. Do not reduce all land in every province to modern fee simple; no categorical assumption of identical status for every parcel.
- Oxford Handbook, Tenure of Land and Agricultural Regulation https://academic.oup.com/edited-volume/38146/chapter-abstract/332926736 — tenancy and local variations, no late antique colonate or medieval feudal rules projected backward.
- Gaius III §§ 135–162 https://droitromain.univ-grenoble-alpes.fr/Angica/gai3_Poste.htm — sale, lease/hire, partnership, mandate; do not claim all agreements needed signed papers; readable journal is gameplay representation. No modern LLC, mortgage, credit score or uniform legal capacity projected backward.
- Lex Flavia Irnitana (AD 91) https://droitromain.univ-grenoble-alpes.fr/Leges/Irnitana_dOrs.htm, municipal public contracts and fiscal procedures; comparative Baetica source, NOT Baelo's own charter. Baelo municipal status and public buildings: https://www.museosdeandalucia.es/web/conjuntoarqueologicobaeloclaudia/presentacion-conjunto and https://www.juntadeandalucia.es/organismos/culturapatrimoniohistoricoydeporte/servicios/directorio-instituciones/detalle/2580.html .
- Principate taxation https://academic.oup.com/edited-volume/43505/chapter/364128738 — provincial assessments and customs, regional and status variation. No exact Baelo 117 rate or exemptions established. No universal land tax, poll tax or customs charged without evidence/approval.
- Inheritance and family/legal status require additional research before playable succession; no forced death, level reset, or ownership of people. Depict unequal legal status with narrative sensitivity; never change account-level safety permissions based on fictional age/citizenship.

## Source audit — existing rules, not hypothetical replacement

| Path | Blob | Observed behavior |
|---|---|---|
| shared/rights.ts | 81c5ea9b6f956c84a217da280b076085a9a2aee6 | can(), roleOf(), accessOf(): personal/family/public, owner/host/adult/child/guest. Ownerless public legacy objects permissive; landmark actions restricted. |
| shared/contracts.ts | 3bc5af3c8f63fd28b3393a0b971247d29190039e | item delivery contracts, full escrow qty*pay from posting player's coins, named recipient must be existing player, pays delivered units from escrow, remaining escrow returned on cancellation/expiry. Not general NPC employment or land lease. |
| shared/shops.ts | 88c347b5b9cb719b8ee3b4ef451ebacd14d19a62 | explicit owner decision 2026-12-08 no stall rent; upgrades use materials and up-front coin, existing rank/limit. |
| shared/types.ts | 64a29293c7ff7aebdd427381bc69c55c15ac7aa1 | build access field, current command and market types. No claim exhaustive land-title search. |

Six exact-source text checks {"legacyPublicOwnerless":true,"landmarkRestricted":true,"escrowFullyFunded":true,"deliveredPaidFromEscrow":true,"existingShopNoRent":true,"noCreditExistingContracts":true} pass; static observations, not runtime or security tests. Crucial: ownerless public object permission is not legal title to vacant land; existing no-rent stall decision remains intact. Historical lease is proposed voluntary separate land/space arrangement only, requires explicit owner approval, not a retroactive tax/rent on existing shops. Work order funded delivery is not general credit/wage authority. Do not implement independent rights matrix or wallet.

## Proposed land/lease lifecycle (H4 gameplay, not exact historical municipal procedure)

| State | Permitted next action / guard |
|---|---|
| Unknown/temporary shelter | inspect status, use only allowed shelter; no title, no claim from standing on land |
| Identified available | verify actual title/authority and protected boundaries; present explicit optional offer |
| Offer | show parties, asset ID, use scope, term, price, due date, deposit if agreed, repairs, expiry and cancellation conditions |
| Active lease | accept only once via existing authorized transaction, funds and legal/profile checks; title unchanged; use rights time bounded |
| Renewal | explicit consent and new term, no silent duplicate fee |
| Arrears/dispute | record debt/due, notify; optional grace/negotiation; no auto-seizure, forced work, or negative balance beyond approved policy |
| End/termination | release lease access only, settle payments once, protect legitimate contents; no automatic free property transfer |
| Lawful transfer | separately approved title/tenure transfer, both parties and value checked; old permission revoked only as appropriate |

All proposed concepts: stable existing entity/asset IDs, named parties, region and historical legal evidence, allowed use, start/end sim date, agreement and payment IDs, owner/tenant responsibilities and audit. Do not choose schema until LEAD locates actual land/site/permission authority. Ownerless, burial ground, road, water access, shrine, public facility and contested land not automatically claimable. House, workshop, plot and access are different rights. Estate view calls same permission checks as ground view; no instant remote takeover.

## First quest QD16: working title 'Land Without an Owner'

Rename display to 'Whose Land?' (ID unchanged). Fictional player sees neglected plot; Cora knows prior use, Claudia can help read records or refer to a municipal official. Outcomes: licensed temporary use, voluntary lease, alternative available parcel, leave without agreement. No mandatory fee or false entitlement. If historic player is an adolescent, legal capacity must be reviewed; safe temporary shelter or supervised/guardian-supported alternative, no coercive financial obligation. No exact Baelo land registry claimed.

## Finances and public duties

Separate operating income, actual costs, reserved contract funds, rent only when voluntarily agreed, and documented taxes/customs only if historical profile enables vetted jurisdiction-specific rules. Player-visible due amounts and dates, explicit treasury recipients, no double deductions. No new loan/interest mechanic, debt foreclosure, compulsory inheritance, permanent loss or arbitrary global tax until owner explicitly approves balance and safety. No current rate or tax basis invented. Family profiles remain governed by existing account permissions, not antiquity.

## Acceptance checklist (proposed, not run)
L01 legacy no-rent stall unchanged; L02 public ownerless old save unchanged; L03 protected site cannot be acquired; L04 valid voluntary lease does not transfer title; L05 invalid party/title denied; L06 insufficient funds leaves balances unchanged; L07 duplicate accept/replay charges once; L08 only named allowed uses; L09 expiry/renewal no duplicate fee; L10 save/rejoin mid-term; L11 property and contents not lost on expiry; L12 dispute without forced debt or labor; L13 two competing offers cannot both acquire exclusive use; L14 BIRD-EYE permission parity; L15 Family/child permissions unchanged; L16 historical name setting cannot affect asset IDs; L17 tax disabled when evidence/policy absent; L18 actual private input/device route. Existing rights/transaction tests and Agent07 own implementation acceptance.

## Next and suggestions (#363)
Resolve origin crop, date/level, and historical profile first; confirm existing land/site authority, then one non-destructive QD16 interaction in private approved build. If no land API, keep quest as lawful temporary-use dialogue without adding ownership mutation. Ask LEAD whether optional historical lease can coexist with no-rent shop decision. ITEMS inspect funded transaction compatibility; WORLD confirm parcel geometry/exclusions; STORY review historical legal capacity and source evidence. Better: show title vs use right explicitly; simpler: voluntary one-plot arrangement before debt/tax/transfer; faster: reuse current rights/escrow without new engine. No runtime hooks, merge/deploy, build, actual game/device tests. Peer response pending.

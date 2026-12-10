# BAEL-11 — integration boundary / review only

Parent: #1056 / REAL-1 #181. Base: 645b1fc51886aafcce7d1d76aa44d45ae0c61a7d. Catalog commit: e0bb6a52991a5b15461d892c364b62e015e41f1c; blob b009238106d41311cb18f0a9be844c4105f5eab6. This is documentation only, not a playable build. Preserve current P0 work and release freeze; one owner per file. No hooks applied.

## Exact inspected source pins

| Path | Blob | Observed integration boundary |
|---|---|---|
| shared/quests.ts | 66406076bcaf5b90536d1c69c625ad17d8a02baf | QuestDef, goals, when, requires, side, flags, claimed, scenes, signal dispatch; activate automatically scans all definitions. |
| data/quests.json | 39eb8aba16cc31690273a61db42a869115c1ab6f | 19 existing definitions, per-world reward policy, only currently used quest-level condition companion. |
| shared/quest-sites.ts | e4d7ddd32eb095daa25871794c6ad7d951e94b0c | Existing map-derived points, v1 scaling and v2 seed/map cache; site claims use active quest+step+site. |
| shared/story.ts | f8772aa9197728458cb168590b7e97d75245aedc | Existing O1 early story, sites, encounters and migration, mirrored by Q1. |
| shared/terrain.ts | f1c902b8c9a27ec2808a8ae16ee3f2f4c4b584a8 | Existing HeightContext with seed/map/world version; no new height engine. |
| data/world-map.json | 566090decf33fca3904b9d5405588c851125fda9 | Existing world layout with regions, POI, villages, roads, dungeons. |
| coord/OWNERSHIP.md | 3195b37e64051e3c979379bc0e2239e5f10a5d2e | Lead owns shared quest, map, terrain and main hooks. |

## Integration risks / decisions

1. **Profile isolation:** no historical quests in live legacy catalog until explicit historical world/origin selection, approved save-version and old-world compatibility. Existing quest condition grammar supports family, hardcore, companion and flag; it uses OR for pipe-delimited conditions. Do not use a flag as a replacement for authoritative world-profile validation. Existing activate auto-starts eligible definitions; not a complete accept/refuse/expire engine. Resolve that in existing system, not a second one.
2. **Rewards:** pay() claims once per world and distributes to online human slices. Fine for existing collective achievements, wrong for wages or personal trade. Use existing committed trade/work transaction for actual first coin, with quest observing verified completion and no second payment. Do not silently change legacy pay().
3. **Signals:** existing onGameEvent maps gatherHit, craft, interact, capture, mob, boss. questCommand allows client choice/draw/horse prefix; scene ack emits even if not queued. Do not use those as authority for paid work or combat result. Future server/authoritative source validation and replay regression needed. Not asserting a proven exploit.
4. **Story:** O1 mirror flags and old fantastical landmarks are not automatically valid historical equivalents. Keep old story intact, explicit profile gating for new route. QD13 is first display order only; don't renumber IDs.
5. **Map/terrain:** existing v1/v2 geometry isn't Baelo. Obtain legal DEM, historical footprint/shoreline and transforms as BAEL-03. Use one terrain authority, no fabricated coordinates or second collision world.
6. **Unresolved owner choices:** historical-only barley/wheat vs existing potato starter; historical calendar age vs level-based visual maturation and exact 42.0 adult stature; late-life endpoint; divine ancestry. Do not override. Existing progression, profiles and safety rules preserved.
7. **Names:** adapted by default, historical option persistent, names never identifiers; preserve chosen player names and historical real persons. Integrate existing settings/localization after locating their actual authority.

## First review route (10 design quests, no production activation)

QD13 First Free Morning → optional QD01 Last Net / QD02 Price of Bread / QD19 Emilia's Lesson → QD03 First Mentor → optional QD09 Old Rival; QD07 Broken Amphora, QD10 Prayer to Isis, QD14 Salted Silver and QD28 A Roof of One's Own as parallel choices. Only explicit QD09 prerequisite QD03 in this slice; allow alternative trainer in actual design. Starting supply pending; no forced combat, forced work, guaranteed wealth or free land. Initial implementation target is one legitimate first wage/transaction plus save/rejoin and one optional nonlethal practice; expand after real acceptance.

## Gates and owner handoff

- A LEAD/STORY/ITEMS: settle profile, calendar, starter crop, exact existing NPC/economy APIs and transaction scope. No import before approval.
- B WORLD/ART: legal DEM and dated map, starter route, one modest shelter/work yard, same terrain/collision pipeline. Existing private golden scene can validate generic interactions before historical terrain exists; not historical visual proof.
- C STORY/UI/COMBAT: one gated quest with existing authority, stable NPC IDs, no duplicate compensation, name preference, optional practice. Hook proposals after exact API inspection only.
- D QA/LIVEOPS: old save unchanged, two players work/payment/rejoin, signal replay/refusal, default/alternate name mode, 42.0 label, normal input and private device capture. Existing framework #874/#881. No public deploy without owner approval.

## Verification and suggestions (#363)

Actual: seven source blobs fetched from pinned base; catalog created from checkpoints 06 and 11, 14 isolated data checks passed; exact committed JSON re-read and parsed, 5 readback checks passed. No full clone, tsc, Vitest, browser/device tests, assets, runtime changes, hooks or deployment. Peer response pending. Better: one paid work proof with ledger conservation; simpler: only one gated route before adding 30 definitions; faster: test on existing private scene without waiting for all historical art. Next exact step: LEAD identifies owner and approves profile/transaction policies, then map actual NPC/economy/setting APIs and one review-only quest candidate.

# HIST-INTEGRATION-MASTER — consolidated review intake, not production approval
Parent #181 REAL-1 and #1056 historical design checkpoint. Public deploy paused. Main pin 5957fea2f3abced38f1e2c89c3da9cfe4044ddf2; review base 271c809ad04a64f2213891d4159ee8c93fcb99ec; ten module checkpoint 46315b13d9f22ce5cba9d840fcd4bf6f05505cfc; runner checkpoint a45c0988c93ab5581bebc55e2c793fb4e05b18ea. Manifest blob 4b2fc7961a89f00f9c2eb4c101df1c18bc1674ff; runner blob 848135c75d949f11562ca12ff52b9016a353dcfd.
## Verified
Compared main vs original review head: 20 commits, 20 added review files only; branch behind main by 8 commits at that pin. Replayed all ten committed scripts with isolated V8; ten passed their own assertions. 33 distinct current source blobs and 50 source pin comparisons: 48 matches, two changed source files, both discovery review (create-game.ts and items-save-guard.ts); revalidate that module before promotion. Current helper pins matching does not establish actual game reproduction. New offline runner executes pinned fixture scripts and verifies git source refs, exact metrics and blob hashes; exit 1 fixture failure, 2 known/new source drift, 0 matching source and passing fixtures only. Node runner wrapper itself not executed in this connector. No actual game/CI/device/merge or peer approval.
## Proposed dependency-ordered intake (not new competing assignments)
| Gate | Package | Existing owner | Required next actual proof |
|---|---|---|---|
| A0 | Discovery | WORLD/ITEMS | refresh two changed source pins; real finite-coordinate and shared receipt test |
| A1 | Entity IDs | WORLD/ITEMS/LEAD | export/import followed by real allocation in all 4 categories; high-water migration review |
| A2 | Quest delivery | WORLD/ITEMS | stale project turn-in no debit; preserve successful path; separate project stock accounting |
| A3 | Caravan arrival | WORLD | actual 2s catchup arrival; bounded movement only; don't change cargo policy |
| B1 | Labor | WORLD/ECON | hire, travel far, return, one producer and no extra wages; separate age/build policy |
| B2 | NPC interaction | STORY/WORLD | actual normal/abed/release; intentional story wakeup policy |
| B3 | Household wages | ECON/ITEMS | actual sale conservation, approve rounding policy separately |
| B4 | Dynamic quests | ECON/STORY | board and council change, stale price/period, receipt once |
| B5 | Ecosystem | WORLD/ITEMS | actual export/import damaged/depleted node; seed/map bounds and migration |
| B6 | Atmosphere | WORLD/LEAD/ART | default and legacy sky, actual import, real work/rest and sound/lighting |
Gate C: one approved historical quarter (existing atlas and shared HIST branch; no competing layout). Reuse source/coordinate/footprint records, approved art, existing world, inventory, combat and quest systems. Verify first real work → inventory receipt → sale → home → save/rejoin across RPG and nadir; no new origin until approved. Gate D: real private device evidence, performance and visual matched captures via #375/#935 and QA; no new assets or device claims. Gate E: owner release decision only, preserve existing saves. 
## Reproduction for owners
From review checkout with pinned main commit available in git: `node docs/story/hist-bael/integration-review-runner.mjs`. Expected known drift exit2 even with all fixtures passing. `--source-ref main` checks newer local main; do not confuse stale local main with remote. For actual tests use existing owning lanes and repository CI, never rebaseline goldens just to pass. The 236 proposed acceptance rows in the ten reports have not been executed as a suite. No runtime patch; no main push. 
## Request to LEAD / WORLD / ITEMS
Please confirm existing ownership and choose A1/A2/A3 actual regression entry point. If already claimed, link existing issue/PR; do not duplicate. Next checkpoint record actual failing test, narrow approved change and post-fix result, preserve earlier reports. Suggestions #363: collect actual game proof before opening more design packages, use one manifest and one authoritative engine, keep source evidence vs fixture vs actual acceptance separate.

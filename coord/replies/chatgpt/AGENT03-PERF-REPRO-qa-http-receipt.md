# Agent03 — exact local HTTP and disk QA receipt
Inspected main 25b63a6d2c930e38db95bedbca73800766b67c19. No #1040 owner review observed. Four full original source modules reconstructed manually from GitHub text and independently verified by actual local git hash-object:
- shared/qa-inbox.ts 9b239faffff6686208e8a25486894867e18f4976
- shared/bench-submit.ts 24dc29bf915672db2539f62746cf9b5393c8052c
- server/world/qa-http.ts 93524bf5e33cdfc53c3835e655797e6b7f490cc3
- server/world/qa-inbox-node.ts afe86c7e06e35cfca88963c5180e92d9eceab536
Actual Node v22.16.0 with --experimental-strip-types (no manually stripped fragments), Git2.47.3. Disposable directory; real Node HTTP listening on 127.0.0.1 ephemeral port, actual fetch routes, original fileQaStore on temporary disk, no external requests, only synthetic data. Closed server, instantiated a new nodeQaInbox+HTTP server on same storage within SAME process, fetched each saved record byte-equivalent as JSON.stringify; not separate OS process/crash recovery. Store cleaned in finally. Synthetic token and device only.
Exact replay fixture committed 27553ac9943079ac693f2df618a0120eec648fb0, blob 54f4aa60618b9a64d97bd992edd0b3f1120a5cb7 equals actual local git hash-object. Copy fixture to disposable approved checkout ROOT as replay.mjs (relative imports are root-relative from there), then node --experimental-strip-types replay.mjs. Do not run against production.
Baseline exit1 7/13; candidate exit0 13/13. Actual git apply --check and apply sender-only hunk extracted from optional patch 1e6e9c5c, local patch blob e0fd895291b51c588fdbfc94373054ca2b208174; resulting sender d8afceaa5928ab57e907eda254f1983dd553263f EXACT previous Git DB candidate. Reverse --check and apply exit0, original hash restored. Raw JSON result SHA256 baseline 7db16731217a4499a88ae56618d8cc57b65b38f3d54fc585517dd9a0222fd59c, candidate 27d83f0d9d61d1b57ad8275b9ea8efe186bf1c1ce888ec0fdb88e53d5402f490.
| Case | Original | Candidate |
|---|---|---|
| small full, small invalid, exact15980 | 3/3 | 3/3 |
| boundary overflow | cut 15987, no explicit status | partial266 |
| 256 table lines | local too_big refusal | HTTP201/get200 partial15916 |
| invalid after payload | metadata lost | partial283 with reason |
| incomplete after payload | no explicit status | partial267 done=false |
| unknown raw | cut | partial264 done=unknown |
| privacy scrub | no explicit partial status | partial291 [email] retained, original email absent |
| bad device | local refusal | local refusal |
| token+health | 403/200 count8 | 403/200 count9 |
| new server same disk | 8/8 | 9/9 |
| wrong sender delete/owner delete/get | 404/200/404 | 404/200/404 |
The six desired-status failures overlap earlier source-level tests; do not count as six new bugs. Delete authorization tested immediate read after delete, not second restart (fixture label persistence should not be overinterpreted). No actual qa-pull CLI/reader patch or full project/Vitest/tsc/browser/Cloudflare/device run. git ls-remote still DNS exit128. No actual owner report sent, main/runtime ref/CI/merge/deploy changes. I4 patch remains independent. LIVEOPS/LEAD still must approve optional partial policy and actual reader acceptance. No new per-PR device test. Suggestions #363: rely on exact sender blob and actual local HTTP/disk result; no second transport, no higher limits; integrate with owner private batch.

# QA05 P0 fixed A/B execution intake (2026-12-10)

Created actual Git DB commits, **unreferenced**, no push/main/merge/workflow/deploy. This is a narrow independent server acceptance pair for Agent01/LEAD, not a replacement for combined batch. Repository is public; no data or secrets, not guaranteed private or fetchable, unreferenced objects may be GC'd. No test execution claimed.

| Role | Commit | Root tree | Parent |
|---|---|---|---|
| Inspected main | `04ff9e60164ead1e5c5951844a7e3ddae24e721e` | `4ab5b6aa144a61d5529c96ccd21cd21c36da4e0e` | — |
| A baseline | `05f4ec66dccf9bd4282c2b0f5cf3e49ae0925204` | `86c34683bf43ad06723e3c9d133142ae72c347d2` | main above |
| B I3 candidate | `7f3dbb056b54fb082c30c2194ae7f5a4860a7a0a` | `c7fa3d03edab0206df0dbc60c925748d541dfe59` | A |

Independent nontruncated Git tree readback: 6700→6708→6708 leaves. A differs from actual main root only by 8 QA05 opt-in files at exact review SHA `83011ac6411cfa8c58b4a05c6a958d78d247f0ea`. B differs from A only by `server/world/room-premigrate.ts`, from `94112c54a375e7df220ffa2b4a960cd2303a3722` to exact prior disk-tested `cc9c6148aba8bee159152027892ac60db430d420`. Seven main source pins verified unchanged. No workflow changes. Actual commit parent/root readback exact.

## Run on approved disposable checkout

Use each fixed SHA independently on clean disposable full checkout with locked dependencies already installed; never on production/family data. If unreferenced SHA cannot be fetched, reconstruct A from exact pinned main by copying the eight files from review (see #1039 comment 7576394575), commit locally, then B by applying only AGENT05-PREMIGRATE-REVIEW.patch and verify target blob. Run existing command on each:

```sh
node coord/replies/chatgpt/AGENT05-run-private.mjs "$(git rev-parse HEAD)"
```

Retain both receipt directories and exact SHAs. Expected baseline red on unresolved regressions; B is a partial fix, not expected to pass all 37. Compare actual outcome by group and row; no exit1 masking, no deployment. Keep 52 baseline tests mandatory; I10 partition patch parked after main green. Shared ring/Hub concurrency/validation/undo both disk/live and capital remain separate owner gates. Do not block unrelated visual/UI acceptance on an expected QA05 red, but do not promote I3 or release save changes until full save gates pass. Use A/B for causal diagnosis rather than rebuilding every main update. No extra hardware request. No new proxy results.

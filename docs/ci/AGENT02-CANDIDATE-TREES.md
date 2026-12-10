# Agent02 P0 — exact Git object integration receipt
Base commit b903efc6881042032a19db774103d8d63c796348. Raw Git commit API independently confirmed base tree 5c15da4d03283b369a7b4333866e852c6b97e169. Actual GitHub create_blob and create_tree created the following unreferenced review-only trees:
- Diagnostics (A): 966530019daeb6d3e0902d9864910794af4e3e85
- Diagnostics plus simulation (B): ba9dd468aed19d84d92a43424e8b1d88b8ec4300
- Reverse of A and B independently created EXACT original base tree 5c15da4d03283b369a7b4333866e852c6b97e169.
Read all three recursive trees, truncated=false; leaf counts 6682,6682,6683. Only expected 2 and 8 changed paths respectively; no .github workflow or unrelated path changed. No commit or ref points to either new candidate tree created by Agent02; unreferenced objects may be garbage collected. Reconstruct from prior exact patch manifest rather than relying on permanent availability. No production file modified on a branch.

| Path | Original blob | Candidate blob |
|---|---|---|
| tests/lead-conformance-pack.test.ts | 68332015ddbbaa956d73a7d2c749800c1995519b | 63470381328a3ded11e5d3fa505e690cffb5ad34 |
| tests/m5-online-client.test.ts | 7ab262ac19984e64e01067e2c14f96e3954364ac | e731de313f167336f76f3a4d2ad91efd4cba2b4e |
| shared/parental.ts | 2fe51d5a292761a11e5c58ef82bd0193659f4597 | 319e739922560f6aaa7061f07b16d8092540c6fa |
| shared/types.ts | 64a29293c7ff7aebdd427381bc69c55c15ac7aa1 | 76f7aefe20f200000f11b69f700426e8940e8610 |
| shared/create-game.ts | cb6322515b3e1e87460d89fe5955268b3de8d762 | eaa13df5696f67d49ffda701eac826a051f74d5a |
| server/world/room-sim.ts | 37df006f17cb50be27152763a7fc1bf043fa022f | f79ef666e23ac58e80248d9184e3ce4b2b8df103 |
| shared/companion-follow.ts | ae7829d54ba1193efbc6155c767e37fc0e5e03c4 | 51c1566c0532144b24bc8e759b9eff2c4a469fbb |
| tests/agent02-ci-regressions.test.ts | absent | 03caa6a986f19f91234c0ff2d5d62b6bd30795d8 |

Construction used exact old contexts and reversed text hunks in memory; two diagnostic blobs read back byte-equivalent; all eight new blob SHAs verified as actual recursive tree entries. Tree-level reversal is an actual Git object operation, NOT actual local patch application or runtime execution. Release gate remains separate in #337. No commit, branch ref, workflow dispatch, merge or deploy for either candidate. LEAD approval required before making any runtime branch. For actual private validation use previous exact pinned runner and AGENT02-PRIVATE-BUNDLE.md, not on an already patched checkout.

CI update: confirmed Tests 48465167857/job148876934740 on 9927a1da7c0746f5c1b320eca370e803ac4c2222 success, 4258 passed,14 skipped,1258 files passed,4 skipped; M5 8/8, Adam7/7, conformance3/3. Base b903efc Tests 48466961414 in progress at last check, Pages completed. #728 Nightly remains open and #337 release gate open. Actual local game clone previously DNS-blocked, no actual game execution available. No new owner authorization found. Suggestions #363: exact reversible Git object handoff; select A first, B only after LEAD/WORLD review; no extra reports or proxy tests in place of actual private execution. Next: current pin baseline full Nightly, A diagnostics, B runtime regression and save/replay. Do not regenerate fixtures to hide failure. If pin changes, reconstruct and compare tree anew.

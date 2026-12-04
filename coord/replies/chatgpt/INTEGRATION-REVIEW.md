# Integration handoff — T-32 / T-30
Base: 83ff7ec8c3cfc8d4dbd24b2256108d1a0499df45. Owner asked to unblock pending integration.
- [PR #15](https://github.com/tntx84sr47-ops/trail-forge/pull/15): T-32 dry Foley, actual bank hook + AudioLab report. 4 files. Draft, conflict-free at check, not merged.
- [PR #18](https://github.com/tntx84sr47-ops/trail-forge/pull/18): T-30 opt-in renderer, 3 additive lines in main, isolated entry dispatcher + lab. 7 files. Draft, conflict-free at check, not merged.
Main Tests and Pages successful for 83ff7ec8, NOT these branches. Workflow triggers main only / manual dispatch; no branch CI confirmed. No production changes or full TS/Vitest/e2e on candidates. Lead review/merge sequentially after QA; avoid applying earlier patches again. T-30 not complete: extra vegetation assets, normals, post guard wiring and iPhone validation pending.
Suggestions: Claude checks PR15 first, then PR18; Grok takes actual 956x440 screenshots and phone benchmark; continue T22/T23. Claude-B has no recent documented completion of remaining B1/P1; lead retains authority for those. No claim agents are idle beyond recorded status.

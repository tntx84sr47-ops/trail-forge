# INPUT-06 stage 18 — Hold-Make / QA coexistence browser receipt

Main inspected 645b1fc51886aafcce7d1d76aa44d45ae0c61a7d. Agent01 proposal source: 2f824b33a2e7baa56fd96563d508ff8c54f72857, coord/replies/chatgpt/AGENT01-HOLD-MAKE-INTERRUPTION.mjs. No competing implementation or runtime changes by INPUT-06.

## Actual local execution

- Original hold-make.ts hash matched remote: 9c0f2903e992305d3ca7833da07e8847434b3c55.
- Candidate reconstructed with the two exact replacements from Agent01 proposal: 430c3cc90110da56f73ba6c46090279e262a9f52.
- Original touch-rescue.ts e15a021016117094622d343f939029022becb741; candidate 5eb8fb2c3223b5d741e4cae96c762bdb60a20647, matching INPUT-06 stage 16 source.
- Both Hold-Make variants compiled with TypeScript 5.8.3, --strict --target ES2022 --module commonjs. Touch-rescue compiled modules from stage 16.
- Python Playwright / installed Chromium 144.0.7559.96, fresh minimal DOM page per scenario, mobile 844x390, concurrency 4, background timer throttling disabled, actual 700ms Hold-Make timer and 140ms rescue timer. Synthetic PointerEvent and QA/lifecycle events. Actual callback and click counts, not actual crafting commands/queue/inventory.
- First launch failed because bundled browser was absent; used installed /usr/bin/chromium. First combined-module fixture accidentally shared the global CommonJS exports object (default hold delay became undefined); corrected by wrapping each compiled module in its own closure. Reran all 28 executions with corrected fixture. Earlier failed fixture runs excluded.

| Scenario | Baseline holds/taps | Candidate holds/taps | Expected |
|---|---|---|---|
| Tap | 0/1 | 0/1 | 0/1 |
| Hold then click | 1/0 | 1/0 | 1/0 |
| pointercancel | 0/0 | 0/0 | 0/0 |
| pointerleave | 0/0 | 0/0 | 0/0 |
| Button detached | 1/0 | 0/0 | 0/0 |
| QA open | 1/0 | 0/0 | 0/0 |
| QA open-close and delayed click | 1/0 | 0/0 | 0/0 |
| Blur | 1/0 | 0/0 | 0/0 |
| pagehide | 1/0 | 0/0 | 0/0 |
| Synthetic document.hidden | 1/0 | 0/0 | 0/0 |
| QA already open | 1/0 | 0/0 | 0/0 |
| Fresh hold after QA | 2/0 | 1/0 | 1/0 |
| Rescue queued then QA open-close | 0/1 | 0/0 | 0/0 |
| Normal missing-click rescue | 0/1 | 0/1 | 0/1 |

**Baseline 5/14; joint candidate 14/14.** First twelve are real-browser replay of Agent01's prior proxy cases, not 12 new unique defects. Final two exercise the combination of the Hold-Make and touch-rescue modules; the synthetic QA event models the shared event from I1. Normal tap, hold, and missing-click rescue preserved.

## Remaining integration gate

No approval in PR #1032 review list. Existing INPUT-06 candidate tree bcd38d80f94d92a4e225de79d884e1cda664c13d does not include the Agent01 Hold-Make proposal. LEAD/CRAFT must review and decide whether to include exact candidate hash. Verify actual craft queue/inventory and panel rerender, real QA DOM open/close, release, actual mobile Safari behavior; extend existing lead-hold-make.spec.ts in owner's scope. Do not count this fixture as full-game execution or add a competing runtime system. No production code, main, workflows, merge/deploy, candidate ref, or game build changed.

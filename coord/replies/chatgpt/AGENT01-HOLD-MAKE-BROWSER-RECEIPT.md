# Hold-Make actual isolated browser receipt
2026-12-09 ET; inspected main 645b1fc51886aafcce7d1d76aa44d45ae0c61a7d. Exact helper blob 9c0f2903e992305d3ca7833da07e8847434b3c55 (local git hash-object verified). HUD e40c27a20c8947a3f83abf15373b131933d3e730 replaces panelEl.innerHTML and rewires hold-Make on render.

Actual local Chromium 144.0.7559.96, Python Playwright, CDP touch/mouse/keyboard, real 700ms timers, actual DOM replacement with new button wired identically. QA open event, blur/pagehide intentionally injected; no real game runtime, no iOS/WebKit/device. Exact executed local script Git blob 6453a93085c91965d4fad72ee89f620c04f2156e, committed script blob 6453a93085c91965d4fad72ee89f620c04f2156e; local script SHA256 a37f2c31b617357b2b5f1c705c08c0b8d0c23881213ed30263625b53be4320ed; local raw receipt SHA256 c52f5e7cf3f997a5961138df46ea1969dba80720d6520997bbfb4d65e3422922 (raw JSON not committed; reproduce using script). 45 runs final matrix; 306 observed DOM events, three intentionally programmatic clicks untrusted, zero page errors.

| Scenario | Expected hold,tap | Baseline | Interruption candidate | Ownership candidate |
|---|---|---|---|---|
| tap | 0,1 | 0,1 | 0,1 | 0,1 |
| hold | 1,0 | 1,0 | 1,0 | 1,0 |
| touchcancel | 0,0 | 0,0 | 0,0 | 0,0 |
| leave | 0,0 | 0,0 | 0,0 | 0,0 |
| detach | 0,0 | 1,0 | 0,0 | 0,0 |
| QA open | 0,0 | 1,0 | 0,0 | 0,0 |
| QA open-close | 0,0 | 1,0 | 0,0 | 0,0 |
| blur event | 0,0 | 1,0 | 0,0 | 0,0 |
| pagehide event | 0,0 | 1,0 | 0,0 | 0,0 |
| fresh hold after QA | 1,0 | 2,0 | 1,0 | 1,0 |
| replace wired button | 0,0 | 1,1 | 0,1 | 0,0 |
| hold rerenders | 1,0 | 1,1 | 1,1 | 1,0 |
| keyboard Enter | 0,1 | 0,1 | 0,1 | 0,1 |
| programmatic click | 0,1 | 0,1 | 0,1 | 0,1 |
| fresh tap after hold rerenders | 1,1 | 1,2 | 1,2 | 1,1 |

Baseline 6/15; interruption-only 12/15; ownership 15/15. Earlier 11/11 result used an unwired replacement and missed its click; superseded by final wired matrix. In all three variants Chromium delivered trusted pointerdown:make → pointerup:replacement → click:replacement. Ownership proposal suppresses nonzero-detail click without local press ownership while preserving fresh tap and zero-detail keyboard/programmatic activation in this matrix. This does NOT prove multi-pointer, AT, other browsers, real game queue, or native lifecycle correctness. No global capture, source edit, production merge, or inclusion in 31-path batch. LEAD/CRAFT + Agent06 own approval; extend existing real lead-hold-make and I1 tests to include actual command counts and QA overlay. Consider stable panel ownership/per-pointer identity if mobile evidence requires it. Do not apply interruption-only candidate as complete fix.

Reproduce in scratch dir: copy AGENT01-HOLD-MAKE-BROWSER.py and exact pinned hold-make.ts beside it, install Python Playwright and ensure /usr/bin/chromium available. python AGENT01-HOLD-MAKE-BROWSER.py; writes receipt.json only in scratch. Script prints outcomes (not a CI gate). Git DNS still failed locally; full checkout unavailable. Prior green 40b4340 CI not a candidate pass; inspected latest Tests 48470096780 pending, Pages succeeded externally. No workflow or release initiated. Existing batch manifest remains pinned f180926; latest main has no selected target changes since that base. Suggest #363: verify true rerender with wired replacement, do not count stale callback-only tests as complete acceptance.

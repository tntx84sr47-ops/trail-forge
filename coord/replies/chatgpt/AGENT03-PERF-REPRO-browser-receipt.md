# Agent03 — isolated Chromium receipt (P0)
PR #1040, fixture commit feadce306d7fec09c2f0663548d98a8fc149715b, exact Git blob 6aec24be21b9950af69d74e8b621e3f02d5e4f6c.
Source: current bench.ts blob 6ea30ebb5584f13fb22418b55058414f1a7719d4, constructor callbacks L290–302, completion L486–494, addButtons L559–584. Original sections manually reconstructed locally from fetched source, with TypeScript-only erasure; full source checkout NOT available (actual git ls-remote exit128 DNS failure). Source-extracting runner was executed against those reconstructed excerpts; its local Git hash 6aec24be21b9950af69d74e8b621e3f02d5e4f6c matches committed file. Actual Chromium 144.0.7559.96 Debian, Python Playwright 1.57.0; two actual 20-case runs exit0, final raw JSON SHA256 25910064875ddbd4c6a61237883c0baf38e895cdd53683a60993e786e1605047. Raw outcomes:
| Case | Baseline | Three-guard/copy candidate |
|---|---|---|
| in_run_saver | PASS | PASS |
| in_run_visibility | PASS | PASS |
| post_done_interval | FAIL | PASS |
| post_done_visibility | FAIL | PASS |
| post_done_wake | FAIL | PASS |
| post_done_governor | FAIL | PASS |
| first_reason | FAIL | PASS |
| auto_manual_parity | FAIL | PASS |
| copy_share_parity | FAIL | PASS |
| normal_manual_send | PASS | PASS |
Totals 3/10 → 10/10 each run. These overlap previous 8 V8 cases, not seven newly distinct defects.
Actual DOM click and interval (1200ms wait); document.hidden explicitly simulated; Wake Lock, navigator.clipboard/share, sendBench, game and show/summarize simplified/mocked. No network request, no real OS visibility, QA queue, wake lock teardown, GPU, full game, tsc or device acceptance. Governor test checks mutation of an existing event as well as append. Auto/manual and Copy/Share capture byte-exact JSON at mocked boundary vs console receipt.
Candidate is same existing 7e3c850 proposal: guard late callbacks and copy governor objects. Do not confuse with resource cleanup, which remains LEAD/PERF work. Evaluator b120d0b unchanged at latest inspection; no owner acknowledgment of runtime edits seen.
Re-run on approved checkout with original bench.ts (verify git hash-object matches pinned blob; after integration use original baseline and separately run actual browser acceptance): python coord/replies/chatgpt/AGENT03-PERF-REPRO-browser.py client/src/render/bench.ts (Python Playwright and /usr/bin/chromium required). Existing project Playwright suite remains canonical; this is isolated reproduction, not a new benchmark or replacement gate. Runner uses synthetic data, no owner saves or network. 
Next: LEAD/PERF integrate lifecycle and evaluator selective fixes in private review, run real browser with QA network intercepted (no live submit), actual report snapshots and resource teardown, then real hardware paired High/Ultra once #09 scene approved. Suggestions #363: protect the exact report at all send boundaries, keep snapshot separate from live governor history, close timer/listeners/video/lock, recheck actual owner-approved max-hitch policy. No main/CI/merge/deploy or production changes.

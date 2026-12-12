# Agent 03 — lifecycle selective intake (P0)
Base main 59eb985af04fd587bddc0b81c94599f779f648b7, bench.ts blob 6ea30ebb5584f13fb22418b55058414f1a7719d4.
Fixture commit 5f3d3608b5aae74bf05c81711c367da9adeb5c7d.
Owner LEAD/PERF retains production files. This is a review-only exact replacement proposal, not applied to main or our runtime branch.

## Reproduction
Executed actual source snippets (constructor callbacks and completion body; TS-only syntax removed) with synthetic DOM, timers, and governor events in V8. Not a browser, TypeScript build, CLI or physical device. Baseline 3/8; in-memory candidate 8/8.
- in-run visibility is invalid: PASS -> PASS
- in-run saver is invalid: PASS -> PASS
- completed report remains valid after visibility: FAIL -> PASS
- completed report remains valid after saver: FAIL -> PASS
- late wake-lock callback does not change report: FAIL -> PASS
- governor events snapshot does not alias live array: FAIL -> PASS
- first invalid reason survives later events after completion: FAIL -> PASS
- healthy completion emits exact done snapshot: PASS -> PASS
The source currently retains wake lock callbacks, visibility listener and interval after completion. This proves callbacks can mutate the report after done, not that they caused the owner's previous invalid Mac receipt. The governor list is assigned by reference; later events can change JSON without re-running the test.

## Minimal candidate (review only)
Each exact preimage occurred once. Recheck on new HEAD before applying. No performance thresholds, render quality or geometry changes.
### 1
Before:
```ts
    keepScreenAwake((st) => {
      this.report.wakeLock = st;
```
After:
```ts
    keepScreenAwake((st) => {
      if (this.report.done) return;
      this.report.wakeLock = st;
```

### 2
Before:
```ts
    const flag = (why: string): void => {
      this.report.invalid = why;
```
After:
```ts
    const flag = (why: string): void => {
      if (this.report.done) return;
      this.report.invalid = why;
```

### 3
Before:
```ts
this.report.lite = (window as unknown as { __tfDynLite?: { t: number; on: boolean; ms: number }[] }).__tfDynLite ?? [];
```
After:
```ts
this.report.lite = ((window as unknown as { __tfDynLite?: { t: number; on: boolean; ms: number }[] }).__tfDynLite ?? []).map((event) => ({ ...event }));
```

## Remaining work
Guard only preserves the finalized report; it does NOT release the wake lock, stop fallback video, remove listeners/interval or preserve the first reason during active measurement. Owner should implement cleanup and timestamped reason history in existing lifecycle (handle delayed promise resolution and do not release before done). Test real visibility and simulated saver while recording and after done; compare emitted TF_BENCH, window.__tfBench and manual/auto send JSON. Snapshot should remain stable. Do not change in-run behavior without regression. No evidence that the GPU is responsible for hitches. No owner-approved max-hitch threshold. Existing #1031 adds hitch timestamps; consume it rather than recreating.
Additional static discovery in scripts/bench-mac.mjs blob 0ca6928: previous receipt picked by browser filename only; no check of validity, build/settings/scene compatibility before trend. Timeout occurs before saving partial report. LEAD should keep partial raw receipt separate from acceptance and exclude incompatible comparisons. Not exercised in browser.
Suggestions #363: use guards and immutable snapshot first, then resource teardown and actual browser tests; preserve old village only as transferable control. No main push, deployment, merge or new benchmark. Next exact evaluator fix replay, then paired fixed/adaptive/Ultra on private Golden Scene with #09.
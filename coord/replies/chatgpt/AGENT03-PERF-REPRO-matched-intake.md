# Agent 03 — matched High / Ultra intake (review-only)
Pinned scripts/bench-mac.mjs blob 0ca6928ed873afdb97377196a72fd21de162fc41; dyn-res.ts f0750428601f3d076e966db2251ff61413595997.
Existing CLI ALWAYS appends dyn=1. No fixed-mode flag; existing query keys may be duplicated and fragments swallow appended keys. Actual isolated Node v22.16.0 replay of exact original target statement vs candidate, standard URL API, exit 0 (not full CLI/browser).
- default adaptive High: PASS -> PASS
- fixed High: FAIL -> PASS
- fixed Ultra: FAIL -> PASS
- adaptive Ultra: PASS -> PASS
- fixed removes dyn=1 and preserves golden: FAIL -> PASS
- adaptive normalizes duplicate dyn: FAIL -> PASS
- normalize duplicate tier and bench: FAIL -> PASS
- preserve hash and off flags: FAIL -> PASS

## LEAD-only narrow replacement (not applied)
Before:
```js
const target = `${url}${url.includes('?') ? '&' : '?'}bench=1&secs=${secs}&tier=${tier}&spots=${spots}&dyn=1`;
```
After:
```js
const targetUrl = new URL(url);
for (const [key, value] of Object.entries({ bench: '1', secs: String(secs), tier, spots })) targetUrl.searchParams.set(key, value);
if (flag('fixed')) targetUrl.searchParams.delete('dyn');
else targetUrl.searchParams.set('dyn', '1');
const target = targetUrl.toString();
```
Existing adaptive behavior remains default; --fixed removes all dyn parameters. Update usage help accordingly. Only after a pinned private build is actually served, example commands (replace URL with authorized private base):
```sh
npm run bench:mac -- --url http://localhost:4851/game/ --secs 120 --tier high --fixed
npm run bench:mac -- --url http://localhost:4851/game/ --secs 120 --tier high
npm run bench:mac -- --url http://localhost:4851/game/ --secs 120 --tier high --fixed
npm run bench:mac -- --url http://localhost:4851/game/ --secs 120 --tier ultra --fixed
npm run bench:mac -- --url http://localhost:4851/game/ --secs 120 --tier high --fixed
```
Requires owner apply candidate and approved private build. Commands NOT executed. For Golden use approved actual route/spot names, not legacy village by assumption. Match seed, scene, camera, time/weather, DPR, browser/GPU, heat and effective settings; fixed vs adaptive intentionally differ only by mode. Mode comparisons must not be silently merged into historic trend. Browser filename alone insufficient; mark missing metadata incomparable. Existing public default URL not authorized under freeze.

## DynRes replay
Executable fixture 8d31c99d2a8919e4d7205bb3279ee673e8ae4015. Exact source after TS-only erasure, V8. Six invariants pass. 60Hz cold 2.0/lite=false; 24s of 25ms samples reaches 1.2/lite=true; 120s of 60Hz leaves 1.2/lite=true; then 8.33ms recovers. 1.2 vs 2 gives 36% nominal pixels, not measured resolution/quality/FPS. Lower cap to 1.2 then raise 2 stays at 1.2 after 30s 60Hz; 1.9s prior 25ms window plus cap change and .2s 10ms samples can immediately lower 1.5 to 1.4; nominal cap1 can trigger lite; 300ms sample sequence ignored by controller. Isolated behavior, not proof of browser invocation or GPU headroom. Full main caller fetch failed; recheck actual setCap invocation, quality restoration and runtime flags before changing logic. A 60Hz RAF stream alone does not establish spare GPU capacity. Do not raise fastMs blindly. Use GPU timer where supported or owner-approved guarded infrequent probe with rollback, reset sample window only on actual tier policy change. Retain #1031 hitch timestamps. No threshold, art settings or controller modifications.

## Evidence gate
No full Node CLI, tsc, WebGL, browser/Mac/iPhone test, or production edit. Existing evaluator still broken. LEAD/PERF approve before implementation. Rollback: do not apply replacements. Suggestions #363: explicit fixed mode in existing CLI, normalize URLs, compare only matched receipts, preserve art features. Next exact evaluator repair replay and actual private browser acceptance, then #09 Golden Scene paired hardware.

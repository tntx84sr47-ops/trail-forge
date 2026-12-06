# QA tester handoff — 2026-12-06

Base: 20a62417d84a174c054c7d249d687e0f7d03d2af (G802).
Files: client/src/labs/qa-tester.ts; this handoff.
HOOKS (Lead owns main.ts): before game startup, after DOM is ready, `if (new URLSearchParams(location.search).get('qa') === '1') void import('./labs/qa-tester').then(m => m.mountQaTester());` Pass actual deployed build id and a read-only diagnostics callback with player coordinates and effective quality when available; unknown build is only a fallback. Keep boot-error capture as early as practical. Do not make a main push while prior deploy is pending.

Tests: not run in this connector session. Lead/Grok: typecheck both projects, full Vitest, Playwright 956x440 and real iPhone/M2 Safari. Verify QA hidden without flag; open/close; pass/fail/reset; persistence; JSON/copy; no movement or attack from panel taps; no keyboard leakage; portrait/landscape; failed startup and blocked clipboard; session separation by build; screenshot. FPS is RAF cadence, not GPU timing; p95 excludes >=1000ms gaps. Errors before mount are not captured. Global capture-phase input may require a lead-side input guard. No data sent externally.

Release blocker: G782 deploy #722 and tests #578 cancelled; G802 deploy #724 and tests #580 pending when checked. Follow coord/QA.md: batch changes and wait for green deploy before next main push. Do not mark QA done before a real-client screenshot and tests.

Suggestions: pause unrelated main pushes, integrate this targeted patch after current queue review, then owner tests one pinned release. Keep the QA overlay separate from production HUD. Add structured per-issue reproduction and screenshot attachment in next iteration.

## GX1 independent review (2026-12-06)
Grok's candidate c86a2c63 reports 2770/2770 and both typechecks. This is reported, not independently rerun here. scripts/gx1-qa-smoke.mjs uses DOM .click() and programmatic input; it asserts only flag visibility and panel open. It does NOT prove native/CDP touch, actual pass/fail state, saved incidents, export, persistence, or absence of gameplay input leakage. Use Playwright shadow-piercing locators with hasTouch/isMobile and locator.tap(), assert each status and report content, reacquire locators after render, reload and verify saved state, check actual game movement/action state before/after. Include real Safari owner gate. Candidate is six main commits behind as checked at 5301f27; Lead must reconcile before integration. Do not merge unreviewed main.ts edits; confirm ownership and current hook. Avoid new main push until current deployment finishes.

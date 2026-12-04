# G40 candidate for Lead: do not rebuild the market/exchange window under a resting finger

File: `client/src/ui/hud.ts` (Lead's zone, not applied by me). Patch: `G40-HELD-FINGER-NO-REDRAW.diff` (6 lines).

Why: after the `e1Signature` fix (992e247) the market only redraws when a whole unit of village stock (or bag, coins, trades) changes. That still happens every few seconds in a working village, and a redraw replaces the DOM while a finger is down: touchend lands on a removed button (no click) and a scroll gesture dies. The patch skips the redraw while any pointer is down inside `#panel`; the next tick after the finger lifts catches up (signature is not stored while skipped).

Verified by `tests/e2e/g40-held-finger-no-redraw.spec.ts`: without the patch FAIL "window DOM is the same node while the finger is down", with the patch 3/3 PASS (844x390, emulation).

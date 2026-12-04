# G41 candidate for Lead: child-mode orbs overlap

File: `client/src/ui/hud.ts` `applyControlChrome` (Lead's zone, not applied by me). Patch `G41-CHILD-ORB-SCALE.diff`, 1 line: child factor 1.25 -> 1.1.

Why: at 1.25 the orbs scale around their centers and neighbors collide: Crouch/Jump by 4 px, Aim/Fire by 4 px, Action/Party by 7 px (circle distance, so these are real overlaps of touch targets). Same at 956x440, 874x402, 844x390, EN/RU, left-hand or not.
Verified locally with `G41_ONE=1 G41_MODES=child npx playwright test tests/e2e/g41-layout-modes.spec.ts`: with 1.1 the HUD check PASSes, reverted afterwards. Alternative if 1.25 must stay: move the orb positions in the compact block of `style.css` (~line 585) apart by 8 px.

# S-6a19286 real touch: component PASS; full-client HOLD

Exact staged adult worn-repair candidate; relevant source pins checked against current main `ca995ccab`. Not main, not a physical phone.

- Existing targeted suites: 13/13 passing. Chromium 158, actual 956×440 and trusted CDP events via the patched `watchWornRepairTap`, real `mountItemsUi`, real `createGame` bag and Repair. Nominal 280ms release preserved ordinary click; movement >10px and return/cancel didn't open; 550ms stationary opened correct `s:bag` only on release and suppressed underlying click. Coins, worn item, condition and inventory unchanged. Standalone DOM mounting omits full client timing/modals.
- **Full client short-hold gate failed**: first Classic check at spec line 96 saw `.rp-row.on[data-rp-target="s:bag"]` visible after nominal 280ms. Actual pointer timestamps and input mode at dispatch were not collected. It may be software-renderer timing or another app listener; no root-cause claim. No subsequent full adult gestures were reached. Existing Family test timed out at visible bag readiness before a gesture, not a demonstrated product regression. **Do not integrate as accepted.**
- Next ITEMS/I02 task: measure real trusted pointerup−pointerdown timestamp and dispatch interval, confirm effective Family/Classic/prefs, check capture/bubble ordering and panel opener, compare unpatched baseline before adjusting threshold or gesture logic.

[Standalone fixture](items-touch-fixture.html) placed in scratch `client/`, [runner](repair-component-chromium.mjs) in scratch root with same patch applied. Use loopback Vite and `TF_APP`, `TF_TEST_CHROMIUM` paths. A component pass is not evidence that the actual full-client regression is closed.

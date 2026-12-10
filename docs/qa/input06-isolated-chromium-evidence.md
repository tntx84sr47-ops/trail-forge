# INPUT-06 — isolated Chromium evidence, not full game acceptance

- Main inspected: b917448ec9f5253737b8c1142247550a9e6b65f6.
- Exact ActionRouter source blob: 67fc95be7ca38677aa15329bd8da1efe335a76f3. Reconstructed locally and verified with git hash-object; identical. Transpiled with installed TypeScript transpileModule, not project tsc/type checking.
- Environment: Chromium 144.0.7559.96 Linux, Python Playwright 1.57.0, Node 22.16.0, 844x390 viewport. Fresh page per scenario. Actual browser keyboard events, basic QA DOM fixture, copied DesktopInput typing/key handlers, subset of actual default key bindings, mock game command/state dependencies. No full renderer, simulation, physical device, actual OS blur or network. Blur event explicitly dispatched synthetically.
- Candidate: locally add `this.fireOnAimRelease = false;` at start of releaseAll before the existing release loop; fixture routes QA-open input to a separate ownership guard and cancels held input on open. Fixture uses a mock pause return to model router modal behavior, not a proposal to set game.state.panel to pause. No production edit.
- Waited 200 ms before keyboard actions so Escape's existing 150ms lock-loss guard did not mask the issue. Final rerun results: 3/14 baseline; 14/14 candidate (28 checks total).

| Scenario | Baseline | Candidate |
|---|---|---|
| QA blocks hotbar change | FAIL | PASS |
| QA blocks held W | FAIL | PASS |
| QA blocks Space | FAIL | PASS |
| QA blocks E | FAIL | PASS |
| QA blocks V | FAIL | PASS |
| QA blocks I | FAIL | PASS |
| QA blocks R | FAIL | PASS |
| QA blocks F | FAIL | PASS |
| QA blocks Escape from opening a background pause panel | FAIL | PASS |
| QA note receives wiv123 without game commands | PASS | PASS |
| Closing QA restores Digit1 | PASS | PASS |
| Synthetic window blur cancels held F without fire command | FAIL | PASS |
| Intentional F release fires exactly once | PASS | PASS |
| Opening QA with F held cancels without firing | FAIL | PASS |

## Integration notes

1. LEAD/GROK/COMBAT: distinguish cancellation from deliberate release; retain the existing intentional F fire contract. Audit blur, key remap, lock loss, pointercancel, overlay transitions and held action flags.
2. LIVEOPS/GROK: QA ownership is independent of game.state.panel. Use a shared input-blocked condition with explicit lifecycle; do not indiscriminately pause the simulation or fake a game panel. Keyboard, gamepad, mouse/lock, touch and auto-run require coordinated cancellation. Preserve text entry and normal QA close.
3. Existing test branch has five independent test files. Baseline aim regression intentionally red; do not merge these red tests alone. Execute actual unit tests, Playwright and T29 on the exact private build after owner-approved runtime correction. Full browser game not executed because repository clone DNS failed; no CI run found for branch (Tests workflow triggers push to main or workflow_dispatch; no dispatch connector operation available).
4. Physical iPhone and MacBook M2 still untested. No changes to main, live deployment, shared workflows or runtime sources.

This evidence is a local isolated reproduction, not a project-wide PASS or a release claim.

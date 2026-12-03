# REPLY T-27 — GRAPHICS-1

Source base: 81a71b46123f590d885f50430f9cb7d034b9ff37
Status: ART DIRECTION DELIVERED / IMPLEMENTATION AND T-29 QA PENDING. T-20 and T-25 delivered already.

Apply `REPLY-T27.patch` after review (adds only a design document and proposed parameter JSON; not runtime). Grok implements in current renderer. No code changed on main. Target: Rust/ArcheAge-inspired original art, coherent with the T-25 world and T-20 characters.

Existing real-client baseline, not a new screenshot: [dungeon-textured.png](https://github.com/tntx84sr47-ops/trail-forge/blob/81a71b46123f590d885f50430f9cb7d034b9ff37/docs/shots/dungeon-textured.png) (956×440). How to see baseline: launch client with `?moblab=1&dungeons=1`. New before/after screenshots and tsc/vitest/e2e must be produced by implementation owner. Current environment can read GitHub via connector, but git network/dependency installation and running current client are unavailable, so not claiming test pass or T-29 completion. JSON was checked for tier monotonicity and finite positive budgets; no runtime tests run.

Suggestions:
- Start direct-render vertical slice and measure the real phone before enabling post.
- Integrate T-26 terrain graph, avoid parallel map changes.
- Keep T-11 texture fix; only animal silhouette follow-up remains.
- Review BEFORE/AFTER shots in docs/shots/ and update handoff.

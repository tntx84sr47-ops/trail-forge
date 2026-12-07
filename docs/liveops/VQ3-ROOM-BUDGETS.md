# VQ3 (server part) — room-server performance and regression budgets

LIVEOPS VQ3 P1, the server part taken by COMBAT (claim #345). Client and phone performance stay with GROK (perf tooling),
and report transport stays with LEAD.

- Budgets: `server/world/room-budgets.json`.
- Measurements: `scripts/room-budgets-core.ts`.
- Check: `tests/vq3-room-budgets.test.ts` (~10 s, root vitest, no `three`). It prints the table:
  `npx vitest run tests/vq3-room-budgets.test.ts`.

## Scenarios
| name | what |
|---|---|
| family4 | v1 Family room, 4 members (3 adults + the kid as Jacqueline) walking, one sprinting; 60 s |
| hardcore-fight | v1 Hardcore room, 3 adults striking, Breakwood + 12 creatures around them; 60 s |
| family-v2 | v2 world (big map), 3 members walking; 60 s |
| hub-4x2 | the real Hub, 4 Family rooms × 2 sockets, moves every 250 ms, pump every 50 ms; 30 s |

## Measured 2026-12-07 (this container) and budgets
| scenario | step ms (0.25 s) | ratio to calibration | bytes/s per member | save bytes |
|---|---|---|---|---|
| family4 | 2.2–2.4 (≤ 15) | 0.24–0.26 (≤ 1.0) | 16 140 (≤ 20 200) | 127 874 (≤ 179 000) |
| hardcore-fight | 2.2–2.5 (≤ 15) | 0.24–0.31 (≤ 1.0) | 16 356 (≤ 20 500) | 129 675 (≤ 181 500) |
| family-v2 | 6.9–8.2 (≤ 40) | 0.76–1.09 (≤ 3.1) | 10 032 (≤ 12 500) | 307 466 (≤ 430 500) |
| hub-4x2 | pump 3.9–4.3 ms, p95 ~15 (≤ 25) | 0.43–0.56 (≤ 1.75) | 15 093 per socket (≤ 18 900) | autosave pump 13–14 ms (≤ 120) |

Rules:
- Bytes and saves are deterministic, with a hard budget of +25 % on bytes and +40 % on saves.
- Time is checked as a ratio to a fixed CPU calibration loop measured in the same process, with a ×4 budget. The test
  fails only if two measurements in a row are over, because parallel vitest workers add noise.
- Raw milliseconds are hard ceilings. A room may use at most 6 % of its 250 ms window (16 % for v2), and a hub pump at
  most half of its 50 ms tick.
- **Raise a budget only on purpose**, with the reason in the PR. New content legitimately grows saves.

Mutation check: sending "far" updates every frame (`FAR_EVERY` 20 → 1) fails family4, at 33 692 B/s against 20 200.

## What the numbers say
- **Capacity:** one hub pump for 4 rooms takes ~4 ms of every 50 ms, about 8 % of one core. A single Node process
  should carry roughly 30–40 Family rooms before frames slip. This is an estimate from the mean; frame pumps spike to
  ~15 ms (p95).
- **Bandwidth:** a v1 room sends ~16 KB/s per member (≈130 kbit/s), mostly world frames rather than combat (combat is
  under 6 KB/s, see `b1-net-k1`). v2 rooms already use the interest policy and send ~10 KB/s. Moving v1 rooms to the same
  policy would save ~35 %. That is a WORLD/room decision, listed as a suggestion.
- **Saves:** a fresh v2 world saves to ~300 KB. Cloudflare chunked storage handles it, and autosave costs ~4 ms per room.

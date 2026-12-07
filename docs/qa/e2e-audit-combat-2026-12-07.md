# e2e audit — 2026-12-07

Setup: COMBAT K7: 43 combat spec files + t29-smoke on main 88fe530, SwiftShader, 1 worker, retries=1. Emulated GPU (SwiftShader): this is NOT a result on a real phone.

**56 tests** — 54 passed, 2 RED, 1 flaky, 0 skipped.
Red by lane: COMBAT 2.

## RED (failed on every attempt)
| lane | spec | test | attempts | s | first error |
|---|---|---|---|---|---|
| COMBAT | e2e/b1-hardcore-gate.spec.ts:42 | B1 K7: Hardcore only for adults with a PIN; Family rooms are Family @956x440 | 2 | 324 | TimeoutError: page.waitForFunction: Timeout 150000ms exceeded. |
| COMBAT | e2e/b1-motion.spec.ts:23 | OD-2b: mobs walk and charge with body motion; a boss walks with a heavy gait | 2 | 438 | TimeoutError: page.waitForFunction: Timeout 120000ms exceeded. |

## FLAKY (failed, then passed on retry)
| lane | spec | test | attempts | s | first error |
|---|---|---|---|---|---|
| COMBAT | e2e/b1-aim-target.spec.ts:12 | P0-5: the reticle turns red over a purple Murk slug | 2 | 20 | Error: expect(received).toBe(expected) // Object.is equality |

## SLOW (> 45 s, top 25)
| lane | spec | test | attempts | s | first error |
|---|---|---|---|---|---|
| COMBAT | e2e/b1-dungeon.spec.ts:60 | B1 K4: Flooded Shrine run with two phones — door, wave, plates, mini-boss, Tinnik, real ta | 1 | 403 |  |
| COMBAT | e2e/b1-telegraphs.spec.ts:62 | B1 K3: five boss telegraphs drawn as the real hit area | 1 | 129 |  |
| ChatGPT | e2e/cq2c-pike-eel.spec.ts:56 | CQ2-c: pike ambush lunge then deep water; eel circle shock | 1 | 77 |  |
| COMBAT | e2e/k1-ranged-feel.spec.ts:179 | K1 bow: three fingers with the left Fire hit a moving creature; mastery 0 / rank 5 / full, | 1 | 73 |  |
| COMBAT | e2e/k1-ranged-feel.spec.ts:179 | K1 sling: three fingers with the left Fire hit a moving creature; mastery 0 / rank 5 / ful | 1 | 73 |  |
| COMBAT | e2e/k1-ranged-feel.spec.ts:179 | K1 dart_rifle: three fingers with the left Fire hit a moving creature; mastery 0 / rank 5  | 1 | 72 |  |
| COMBAT | e2e/b1-boss-styles.spec.ts:37 | OD-2b stage 4: bosses move in their own way | 1 | 64 |  |
| ChatGPT | e2e/cq2-encounter-lineup.spec.ts:11 | CQ2: a mixed lineup — each creature winds up its own attack | 1 | 60 |  |
| COMBAT | e2e/b1-coop-boss.spec.ts:61 | B1 coop: host and guest hit the same server-owned boss with real taps @956x440 | 1 | 48 |  |
| ChatGPT | e2e/cq2f-boar-watches.spec.ts:10 | CQ2-f: by day a boar watches from afar; close in and it charges | 1 | 45 |  |

## SKIPPED
_none_

## COMBAT K7 outcome (after the run)

| spec | class | cause | fix | after |
|---|---|---|---|---|
| b1-hardcore-gate | RED | the test retried create/join within ms; the hub (G177, GROK) allows one attempt per 1.5 s → `join_slow`, never entered. Not a game bug: a person retrying takes longer and the start screen says "wait a second". | the test waits 1.6 s before each attempt | passes, 46 s (was 324 s red) |
| b1-aim-target | FLAKY | by day the held Murk slug melts (~36 bar/s); a frame covering two sim ticks let it dissolve away | the hold loop also keeps the bar full (same daylight shot) | 3/3 passes |
| b1-motion | RED (environment) | SwiftShader starvation: game time fell from ~0.4× to ~0.1× wall time as the 6-minute single-page run went on, and the page was OOM-killed once (`Target crashed`); one Tinnik attack cycle (~12 game s) then takes > 2 min, so the scenes cannot fit 600 s. Tinnik's behaviour is fine (headless: approach → wind-up → strike, phase-3 mud_wave / sink). | staging hardened (Tinnik kept inside his 32 m arena — outside it a boss goes quiet; keep-walking for the footfall puffs; the optional slam frame no longer fails the run) | still red here; follow-up K7-F1 done: 3 tests on fresh pages; the wind-up test steps the sim itself (`__tf.tick`, 50 ms a step) because even a fresh page runs at 0.02–0.1× game time (measured) — 3/3 green in 1.7 min, twice green each |

Lane map note for LEAD (`scripts/e2e-audit-report.mjs`): `cq2*` / `cq3*` specs are COMBAT's (CQ2/CQ3 queue items), not ChatGPT's.

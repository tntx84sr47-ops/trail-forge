# W2-04 checkpoint 5 — actual compiled core execution; NG gate ACK

New NG owner instruction #181/7604988673, read README + CLAUDE-INTEGRATION pinned f3ac32379fe1677516a632aaa01ddb9917b46075. W2-04 retains single coordinated device batch with W2-10/QA-F, no new ownership of NG graphics sources; initial WIP limits respected. No device request until accepted substantive tranche, one fixed private candidate; no public deploy. Current main b138a2c98e92843b44c204a3ea1627e14a136618 (#1246 E2E bootSettled changes), tested build below is older 5e33e153, not current main.

## Actual execution
Downloaded existing Pages artifact16469221173/run48672543944 (5e33e153c14c3f1d7ebac395516ee84c47327bf1); ZIP SHA256 6a337c53056851e9c1cd7e0f4d950eaab49b572553bf6f1b554caa6567576261 matches API, CRC OK. Extracted JS/map from original artifact.tar, no patch/transpile/mocks. Imported export t=createGame from game/assets/create-game-BSKN8Lva.js, SHA256 a04f7acfc39427cba0ea599a6701348639b54540cc083cf74a0f100503d5e6f0. Source map shows actual step uses TICK_HZ=20; direct normal look/move commands. Linux x64 Node22.16.0. Executed script in 94a55726ad86069c8ba157504fad497f5f529733, blob 281da76f3b180b01d094a39a525d4e6c716f9cc9 matches local git hash-object. Copy script to extracted archive root, run node W2-04-core-step-executed.mjs. Local raw receipt SHA256 7b4e5e9e9f3a59f63f83b44c2a9546487b3c9eb5cff59816bb325845b9f5cdfd. Script SHA256 0a1f82b2dc66126edf3fa702e9b15145ab1854a5adc38075d3d6195e5f3e13f9.

2 seeds (42,43), v1/v2, 2 repeats with reversed version order in second, fresh games, 100 warm steps each, 600 idle +1200 walk per game. 14400 timed steps, 720 simulated seconds total, 800 warm steps excluded, exit 0. Finite positions, exact tick increments; no position injection. Timing per g.step only, events drain and command timing separately, accelerated not wall-paced. Not a test of renderer, UI, network, GPU, client-side input, native or physical device. Not NG New Life playable acceptance; not a full route.

| world/phase | median mean ms | median p95 ms | median p99 ms | max ms | >25ms |
|---|---:|---:|---:|---:|---:|
| v1 idle | .456 | .727 | 1.338 | 8.046 | 0 |
| v1 walk | .447 | .732 | 2.432 | 8.500 | 0 |
| v2 idle | .631 | .983 | 1.553 | 8.133 | 0 |
| v2 walk | .678 | 1.150 | 1.639 | 20.070 | 0 |

All individual rows (ms, path meters):
rep seed v phase mean p95 p99 max path distanceRemaining villages pop resources
1 42 1 idle .8130 1.4051 3.5393 8.0463 0 154.03 4 34 483
1 42 1 walk .6320 1.0233 2.6859 6.5414 151.79 2.46 4 37 483
1 42 2 idle .7573 1.2089 2.3309 6.1567 0 349.12 4 33 1526
1 42 2 walk .9215 1.4619 3.9899 16.3425 213.53 135.59 4 34 1526
1 43 1 idle .4840 .7861 1.1391 4.8126 0 154.03 4 34 483
1 43 1 walk .4745 .8457 2.1778 5.5007 151.79 2.46 4 35 483
1 43 2 idle .6811 1.0624 1.7402 8.1328 0 349.12 4 34 1516
1 43 2 walk .6363 1.0641 1.3757 5.1222 214.50 134.62 4 35 1516
2 42 2 idle .5809 .9033 1.3660 3.1603 0 349.12 4 33 1526
2 42 2 walk .6324 .9629 1.2597 3.9436 213.53 135.59 4 34 1526
2 42 1 idle .4284 .6682 1.5365 6.3740 0 154.03 4 34 483
2 42 1 walk .4189 .6184 3.2497 8.4998 151.79 2.46 4 37 483
2 43 2 idle .5660 .8686 1.0687 1.5911 0 349.12 4 34 1516
2 43 2 walk .7206 1.2354 1.9018 20.0700 214.50 134.62 4 35 1516
2 43 1 idle .3411 .5632 .8357 1.1226 0 154.03 4 34 483
2 43 1 walk .3521 .5939 .9087 2.0833 151.79 2.46 4 35 483

V1 reaches within 2.46m of village; v2 covers 213–214.5m and remains 134–136m away. Therefore not equivalent completed paths, v1 rests late, no causal world-version overhead inference. ~52% descriptive difference in mean-of-steps median (v2 walk/v1 walk); all under 25ms, but no claim full client has no hitches. Warm/JIT/load differences visible across repeated runs. No optimization justified from this alone. Do not build duplicate simulation benchmark; this is a one-off diagnostic of an existing binary while full execution host blocked. Next useful test is actual approved scene route including rendering, not more core proxy counts.

## Native independent follow-up
Actual run48678798659 all four jobs success; read job149624245687. New M38 negative admission result 12/12 expected rejects, 61 checks/0 failures (wrong source/count/size/digest, edited manifest/descriptor, bitflip, truncation, wrong total/offset, nonfinite position and invalid index). No stage on malformed payload; canonical test-only follow-up. Existing software result 72/0, matched 873/0 repeated. Not new device acceptance; W1/W2-10 retain source, QA-F visual gate. No new workflow dispatch or edits. 

Suggestions #363: P0 obtain full private execution host for NG-01 route, compare actual equivalent moving segments not idle vs motion, pair render traces with step times; P1 treat 20ms core outlier as diagnostic not recurring defect, only optimize with repeatable source trace. Keep W2-04/10 single hardware batch. No production/main/merge/deploy changes; only review evidence/script. Next exact action W2-01/LEAD approve integrated candidate and host; NG08/02/03 ready tranche, WORLD confirm route, then real client and device evidence.

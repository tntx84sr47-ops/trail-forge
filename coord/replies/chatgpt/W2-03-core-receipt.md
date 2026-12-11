# W2-03 checkpoint 5 — actual compiled-core combat replay

Reviewed current main b138a2c98e92843b44c204a3ea1627e14a136618. Actual artifact is older, from successful Pages run 48672543944, exact head 5e33e153c14c3f1d7ebac395516ee84c47327bf1, artifact 16469221173. ZIP SHA256 6a337c53056851e9c1cd7e0f4d950eaab49b572553bf6f1b554caa6567576261 matches API, ZIP CRC clean. Unmodified built game/assets/create-game-BSKN8Lva.js SHA256 a04f7acfc39427cba0ea599a6701348639b54540cc083cf74a0f100503d5e6f0, export t. No TS erasure or mocked rules.

Copy W2-03-core-replay.mjs next to extracted game/assets chunk (with other chunks intact); Node v22.16.0, node W2-03-core-replay.mjs > receipt.json. Actual local script SHA256 727e330a640175e9f645585f1f51e435572bd27a78246ccb18b0b1d383d56d48; Git blob b045040de9bf9b7025a5e7dfdcb43e502d7c8410; stdout SHA256 f7cedf5c94ba88de635f722c11214c0011b77dbe9f2f516049b5b81c8edbe7d6. Actual exit 0, 28 pass / 0 fail, seven checks each for seeds 42/43/44/2026:
- child cannot exit Family or unlock Hardcore
- Family strike leaves synthetic mob bar100 and axe Fire produces no projectile
- adult + PIN Hardcore frontal strike decreases synthetic bar100 to82; immediate repeat unchanged
- rear target misses
- blowpipe emits real projectile, repeat refused with reload event; ready at sim1.2s; after 45 ticks (1.5s) new throw
- reload clock survives core serialize/deserialize
- Family child damage floor1, offline synthetic guest immune

These are actual core commands/ticks, with synthetic combat placement/bar and direct damage API; NOT unaided play, rendered hits/animation/latency, browser touch, network authority, boss rematch, real device or current main acceptance. No new defect claimed. No production source changes.

Latest main audit: historical sweep2 on e1dca4bf reported 203/220, 17 red; six tests fixed with bootSettled (11/11 rerun as reported by LEAD). Courier now exact rank1, story-subs newer slow/fast fix. L2 reported alternative liftPin and new subtitle/cutscene behavior; do not blindly apply old #1052 pin-hiding or #1069 story-subs. Main panels.css 8e6b1dda still hides exchange chip alongside pack; old stable 4/4 and coin-gift >=40 remain, item-chain and fire2 old specs. Rebase remaining owner-selected changes only. Current main Tests48679141514 and Pages48679141480 in progress when read; no new dispatch. Local git DNS exit128, localhost4851 curl exit7. Actual full game acceptance still blocked on approved execution host. COMBAT/LEAD preserve 10-suite browser gate from checkpoint2, including boss/dodge/server, coordinate NG scene events rather than replace engines. No main/CI/merge/deploy.

Suggestions #363: use exact downloadable build receipts for independent core checks, retain real touch/authority acceptance; retire superseded patches explicitly; correct exact stable counts and synchronize gift baseline before re-run. Next: approved latest build and actual browser full sweep/remaining red with traces; do not call 28 core outcomes 28 E2E passes.

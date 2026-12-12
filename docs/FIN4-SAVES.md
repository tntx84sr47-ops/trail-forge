# FIN-4: saves of older builds load into the current build

Owner rule: a family world is never broken by an update. `tests/lead-old-build-saves.test.ts` loads REAL saves written by
older builds of the game (not hand-edited JSON) into the current code, checks that coins, level, bag, seed, map, world version,
villages, tamed horse and camp buildings are all still there, plays 60 s, and saves + loads once more.

| file stem | written by commit | world | played |
|---|---|---|---|
| `old-build-aa55a86f` | 2026-12-06 `aa55a86f` | v2 | seed 7, 2.5 min, bag, 321 coins, level 6, tamed horse, 4 villages |
| `old-build-0108d167` | 2026-12-08 `0108d167` | v2 | same |
| `old-build-6e4160f5` | 2026-12-10 `6e4160f5` | v2 | same |
| `old-build-aa55a86f-v1`, `old-build-6e4160f5-v1` | same commits | v1 (the family's old world) | same |

Result on 2026-12-11 (main `eae8d4a8`): all 15 checks pass. A v2 save only loads into a v2 game (`saveFitsWorld`), a v1 save into a v1 game;
the client picks the version from the player's own save (`bootWorldV`: new worlds v2, family v1 saves stay v1, own autosave slot per version),
so a v1 family world is not forced into v2.

## Regenerate / add a build
```
git worktree add /tmp/old-<sha> <sha> && ln -s $PWD/node_modules /tmp/old-<sha>/node_modules
cp docs/FIN4-gen-save.ts.txt /tmp/old-<sha>/tests/zz-gen-save.test.ts  # createGame({seed:7,mapId:'moontrail',worldV}), addItem x5, coins=321, level 6,
                                                            # callHorse, 1500 ticks of 0.1 s (walking), writeFileSync(TRAILFRONTIER-SAVE v4 + serializeState)
(cd /tmp/old-<sha> && OLD_SHA=<sha> WORLDV=2 OUT_DIR=/tmp/out npx vitest run tests/zz-gen-save.test.ts)
```
then copy `<sha>.tfsave` / `<sha>.json` to `tests/fixtures/saves/old-build-<sha>.*` and add the stem to `CASES`.
Not covered here (FIN-4 items 2-4: two-phone room server, `deploy-server.yml` TF_BUILD_SHA (done without an owner secret: docs/liveops/BUILD-ID.md), restore workflow dry-run): those need the live room server / GitHub secrets.

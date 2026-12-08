# Desync probe (B1 K2) — LIVEOPS S-2388d1c

Dev and e2e only. Live players never get probes: the Cloudflare hub never turns them on, and the client ignores them without `?desync=1`.

## Run it
```bash
npm run build:server
TF_TEST=1 TF_PROBE=1 PORT=3896 node server/dist/tf2.mjs
# phones: http://127.0.0.1:4851/game/?desync=1&server=ws://127.0.0.1:3896/tf-ws
```
In the console: `__tf.net.desync.stats`. The e2e is `tests/e2e/liveops-desync-probe.spec.ts` (two phones, about 20 s of walking). It prints both phones' stats.

## What it answers
After every 4th frame tick, the hub sends each viewer that got a frame `{t:'probe', tick, hash, cmds}`. `hash` is `hashJson` of what the server thinks that viewer holds; `cmds` are the room's last 20 commands. On the client:

| check | compares | a mismatch means |
|---|---|---|
| **wire** (`wireOk` / `wireBad`, `firstBad`) | a shadow replica that only ever gets the snap and deep copies of the frames, against the server hash | the frame protocol lost or changed something: a real network desync. `firstBad` keeps the tick and the last commands. |
| **drift** (`drift[key]`, counted per probe) | the live replica the game is linked to, against the shadow, per top-level key | the client wrote into a server-owned object itself (prediction or local simulation). This is not always a bug. If the server does not change that key, no frame will correct it either. |

A probe for another tick than the last frame applied is `skipped`, not compared.

## First run (2026-12-08, family room, two phones, 20 s walking)

| phone | probes | wire OK / bad | drift (probes where the key differed) |
|---|---|---|---|
| adult (host) | 58 | 58 / 0 | boats 55, labor 55, player 55, horseLife 51, horses 1, vitals 1 |
| child (joined) | 34 | 34 / 0 | boats 31, slices 31, horseLife 29 |

Reading:
- The wire is bit-identical: no network desync.
- `player` on the host is the expected movement prediction.
- `boats` (the ferry in `shared/world/docks.ts`) and `horseLife` (horse trust and care, `shared/world/horse-*.ts`) are changed by the client's own simulation tick on both phones. These belong to WORLD / HORSE. Is the client copy ever shown when it differs from the server's?
- `labor` on the host and `slices` on the joined phone are written locally as well. These belong to COMBAT and Grok, who own the client prediction.

# W-C3 — cosmetic destruction with three-pinata

**Library:** `@dgreenheck/three-pinata` 2.0.1. MIT licence. Last release 2025-11. Client-only: it needs `three`, which the client already has (0.187). It has no other dependencies and no install scripts.

**Size:** `build/three-pinata.es.js` is 63 102 B raw and **15 887 B gzip** (measured). That is well under the OPEN-SOURCE-FIRST budget of 400 KB per stage.

**Adapter:** `client/src/physics/fracture.ts`.
- `pieces(key, spec)` returns the cached Voronoi pieces for a shape. When they are not ready it returns `null` and queues `prewarm` in idle time.
- `fractureNow` fractures immediately.
- Pieces are shared per shape key (our rocks come in 3 shapes), so a rock breaking costs no fracture work in that frame.
- The rules in `shared/` never see the pieces. Rooms, saves and replays are untouched.

## Fracture cost (Node 22, idle CPU in this container, three 0.187; not a phone; about 2× slower with the test suite running alongside)

| mesh | pieces | ms | triangles | same seed → same pieces | other seed differs |
|---|---|---|---|---|---|
| rock, icosahedron detail 1 | 8 | 18.5 | 920 | yes | yes |
| rock, icosahedron detail 1 | 12 | 18.2 | 1 538 | yes | yes |
| rock, icosahedron detail 2 | 12 | 28.7 | 1 960 | yes | yes |
| wall box 3×2.4×0.3, 2.5D | 12 | 8.9 | 916 | yes | yes |

A phone is likely several times slower; this was not measured on a device. At that speed one fracture would drop frames, which is why the adapter fractures once per shape in idle time and reuses the pieces.

Bench script: `client/scripts/bench-fracture.mjs`. Run it from `client/` with `node scripts/bench-fracture.mjs`.

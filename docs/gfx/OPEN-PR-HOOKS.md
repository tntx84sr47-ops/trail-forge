# Shader hooks in open PRs — snapshot 2026-12-14 (GFX-6)

Produced by running `scan()` from `scripts/gfx-hooks-audit.mjs` over the `client/src` tree of each of the 46 open `cursor/*` PRs (#1441+). It compares them with main and with each other. This is a one-off snapshot; `docs/gfx/SHADER-HOOKS.md` is the live map of main.

## Result: no blocking conflicts. Three soft dependencies to keep in mind

| Chunk | Main | Open PRs | Risk |
|---|---|---|---|
| `fog_pars_fragment` / `fog_fragment` | `render/atmosphere.ts` **replaces** both (`installHeightFog`, main.ts) | `phone-climate.ts` (#1514 → #1519 … #1553 chain) and `phone-atmo.ts` (#1546–#1553) **extend** the replaced text via exact-string `.replace()` (`'uniform float tfHeightFog;'`, `'* tfValley'`, the full `float tfValley = …` line) | Order is right today (`installHeightFog()` runs before `createSky` → `bindPhoneClimate`). But if the text of atmosphere.ts changes, the patches **silently become no-ops** (guarded by `includes`). Ask: a test that asserts the patched chunk contains `tfHumid` / `tfAtmoMist` after install. Note also that the two PRs **multiply the same `tfValley` factor**, so valley fog thickens twice in rain/fog; check this together before merging both. |
| `lights_fragment_end` | — | `phone-light.ts` (#1492, #1493, #1498, #1500, #1503, #1507) and `phone-fire.ts` (#1507) both **append** | Safe (append + append). Each adds its own `tf*` uniforms to `Material.prototype.onBeforeCompile`, so there are now four global obc wrappers in the chain; the compile cost per material grows a little. |
| `lights_fragment_begin` (sun `directLight`) | GFX-5 `cloud-shadows.ts` scales sun light 0 by `tfCloudShade` | #1500 GX-GROUND / #1514 GX-CLIMATE add their own terrain cloud term | **Double cloud shade** on terrain (already raised in `coord/inbox-grok.md`, 2026-12-14). |

No open PR adds a uniform to `THREE.ShaderLib.*.uniforms`, so there are no shared-uniform name collisions.

How to re-run: extract a PR's `client/src` (`git fetch origin pull/N/head && git archive FETCH_HEAD client/src | tar -x -C dir`), then run `node -e "import('./scripts/gfx-hooks-audit.mjs').then(m=>console.log(m.conflicts(m.scan('dir/client/src'))))"`.

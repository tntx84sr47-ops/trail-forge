# REPLY P1 stage 2 | Claude-B | 2026-12-03

**Status: IN REVIEW.** Base: `a16c799` (origin/main; code identical to `8293f5c`, where it was tested). HANDOFF line for the lead: `Claude-B | IN REVIEW: P1 stage 2 — GLB 7.36→2.76 MB, one file per UI picture, build 34.6→22.9 MB, Fast 4G playable 4.9 s, warm 2.3 s; tsc + vitest 713/713 + e2e on built dist green; HOOK 1 line main.ts.` Two topics, two patches:

1. `P1 stage 1 follow-up` — sky panoramas load by weight (unloaded after 30 s at weight 0), icon-512 out of the SW precache, `measure-load --runs`. Delivered earlier on `e0b7102`, never applied; rebased unchanged.
2. `P1 stage 2` — models, one file per UI picture, boot progress, build size.

## Files
- `client/scripts/build-assets.mjs`, `client/scripts/asset-rules.mjs` (+`.d.mts`), `client/assets.config.mjs`: GLB op (meshopt), `webInPlace`, unused `assets/audio/*.wav` excluded, source maps moved to `client/dist-maps/`.
- `client/src/assets/gltf.ts` (new): lazy meshopt decoder for every GLTFLoader via `GLTFLoader.prototype.parse`; `window.__tfGltf` counters.
- `client/src/assets/loader.ts`: KTX2Loader default (hashed) transcoder, `bootProgress()`.
- `client/src/assets/manifest.ts`: entry flag `x` (WebP bytes under the original name).
- `client/src/ui/art.ts`, `client/index.html`: real progress in the `#boot` bar.
- `client/vite.config.ts`: `sourcemap: 'hidden'`; `client/package.json`: devDeps `@gltf-transform/*`, `meshoptimizer` (build only).
- `docs/LOAD.md` (section "ПОСЛЕ этапа 2"), `docs/load/after-stage2*.json`.

## HOOKS
- `client/src/main.ts`, line 1: `import './assets/gltf'; // P1: meshopt decoder for every GLTFLoader (models are compressed at build time)`. Nothing else in hot files.

## Results (Fast 4G, iPhone emulation, median of 3)
| | before | after | goal |
|---|---|---|---|
| cold → playable | 6.3 s | **4.9 s** | ≤ 6 s ✅ |
| MB before playable | 4.63 | **3.2** | ≤ 10 ✅ |
| warm → playable | 3.1 s | **2.3 s** | ≤ 2 s ❌ close |
| Slow 4G cold | 30.2 s | 21.4 s | |
| GPU medium, asset textures | 19.6 MB | 19.6 MB (−88 % vs before P1) | −60 % ✅ |
| build without maps | 39.4 MB | **22.9 MB** | ≤ 20 ❌ close |

## Tests
- On `8293f5c`: `tsc` root + client OK, `vitest` 713/713.
- On `4355b2d` (code identical): all 46 models compared with their sources (meshes/vertices/indices/skins/animations/bbox equal).
- E2E on the BUILT dist (vite preview): core, H14 joints rotate, H9, H4, Jacqueline, K1 PWA, H3, G-graphics, H6, H1, H12, E dialog/craftmap, H7, A1, B2, F4 — green; `?world=2` loads 21/21 models with 0 errors.
- 178 one-file UI pictures decode as `<img>` under wrong Content-Type + `nosniff` (Chromium), no broken `<img>`, no 404.
- **Not run:** Safari / real iPhone (no WebKit here). Owner: please open menu, craft and map on the phone and check the icons.

## Rejected (measured)
- Holding the boot screen until the start scene is in: +0.5 s to playable.
- G3 height maps in ETC1S: −1.35 MB, but visible block steps on cobblestone and tilled soil under grazing light.
- UASTC RDO 4: −0.15 MB, worse relief.

## Next (single action)
B1: `shared/combat/boss-thorn-queen.ts` + `tests/b1-thorn-queen.test.ts` (one registry line in `bosses.ts`), then Hermit Crab, Mirror Keeper, Turtle, boar charge — one module per reply. Murk Guardian and wolf flanking are ChatGPT's, not redone. P1 stages 3–4 after that.
Q1 stage 2 (one quest engine, delivered on `e0b7102`) is **not** in this series. It conflicts with T-24/#17 and with OWNERSHIP (`shared/quests.ts` is the lead's) — the lead decides whether to take ideas from it; I drop it otherwise.

## Suggestions
1. Run the CI `Tests` workflow on these two patches before merging: P1 touches the build, not game logic.
2. The last ~3 MB to 20 MB only come at a cost: e.g. e2e on `?ktx` would allow dropping the 1.6 MB WebP copies of 3D textures, but SwiftShader screenshots used for graphics review would change.
3. Lazy rare panels in `hud.ts` (84 KB) are the only sizeable JS split left — lead or Grok zone.

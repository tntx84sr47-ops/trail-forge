# FAUNA-03C — distant geometry, shared palette and animation cadence
Base B pin 81b61f65c74beb3d7b6bcbeb66e824f9f97ad2a0, PR #886. Additive ART-only. Existing A/B and FAUNA-02 pinned resources remain unchanged. No host/runtime/AI/physics integration.

## Far candidate
Endpoint collapses preserve surviving bind positions, normals, skin weights, closed oriented manifold and rig. Link condition, local normal gate, compatible skin, protected sole vertices and tusk region. Initial ungated simplified candidates had 2/3/0 bind body crossings; added guard of changed triangles in bind + eight selected walk/trot poses, rejecting 5/6/4 candidates. Independent sampled audit below. Far uses original unrefined mid source for deer (916 triangles, not 1216 refined coat mid). Far has shared vertex pigmentation only, no textures/UV/tangents or separate hair; material/face markings may be lost. Original joints retained (21/21/33), four flat in-place clips walk/trot/idle/alert only. For other clips or non-flat host conditions retain higher LOD. No full sprint, terrain-adaptive far, reaction layer or real object manipulation tested; keep higher LOD for these. Host needs to treat unsupported overlays as non-flat/ineligible; no native consumer exists.
 
| Species | Actual near tris | Actual mid tris | Far tris | Far vertices | Minimum silhouette IoU (8 views) | Far glTF binary bytes |
|---|---:|---:|---:|---:|---:|---:|
| Deer | 1408 | 1216 | 596 | 300 | 85.57% | 91752 |
| Boar | 1108 | 1004 | 652 | 332 | 82.84% | 94008 |
| Raccoon | 1236 | 1044 | 678 | 341 | 89.66% | 97360 |
Silhouette software masks at fixed 52px height, eight horizontal angles, against unrefined mid source, not native silhouette, no material or LOD-transition quality claim. Far 1926 triangles vs 3752 near combined (-48.67%), vs 3264 refined mid (-41.0%). Three default in-memory far glTF documents at 30 fps generated; other six palettes not exported in this turn.
 
## Animation and LOD recommendations
Screen height hysteresis: near enter 120 px/leave below 96; far enter <=40 / leave >=52; hidden <=3 / reappear >5. Host supplies visibility, screen height, eligible flat state and clip; hidden is rendering advice, never simulation culling. No pop-free transitions or actual screen calculation. Stable per-species/tier palette key, three choices, fixed seed per variant (no per-individual textures). Shared flat pose tables keyed by species/clip/hz; interpolate root Y and local pitch with independent phase. Never use for terrain or host-specific reactions. No shared skinned instancing implemented.
 
| Species | 15 Hz <=20px max projected bound | Selected Hz at <52px | Bound at 52px | Max interpolated penetration at selected Hz |
|---|---:|---:|---:|---:|
| Deer | .443px | 20 | .773px | 1.747mm |
| Boar | .981px | 30 | 1.104px | 1.734mm |
| Raccoon | .731px | 30 | .853px | 1.068mm |
Computed displacement / source height * screen height, orthographic approximation; not actual camera measurement. At 15 Hz boar max sampled penetration 6.030mm; interpolation not exact ground lock. Exact base pose residual <1e-7m. 
## Actual tests
13,861 assertions, 3,456 sampled cached poses (15/20/30 Hz, 96 phases, 4 clips, 3 species), 864 crossing frames with zero detected same-component strict crossings, including individual boar tusks. Intentional body/tusk overlap excluded. Prior 576 exact flat pose probes zero detected body crossings after guard. Surviving source vertex/skin parity, closed manifold, Euler, original rig, default glTF streams, 3 palette keys per species over 1000 IDs, hysteresis boundary cases. Strict detector excludes coplanar/tangent/adjacent cases; sample only. Not external validation, Node filesystem CLI, native runtime, actual camera, hardware FPS, dynamic balance or device measurements.
 
## Calculated 90-animal example
30 animals per species, each 3 near, 6 mid, 21 far; all visible and flat walking/trotting, compared to all-near with SAME palette-sharing assumptions. 112560 → 71286 triangles (-36.67%), 111450 → 51198 render vertices (-54.06%), requested aggregate pose cadence 5400 → 2410/s (-55.37%), 12 far table keys. 90 visible both cases, no draw-call reduction asserted. Hypothetical 3 RGBA8 maps, no mips: 108 → 99 MiB under fixture's actual palette allocation; maximum possible 9 near + 9 mid palettes = 135 MiB if all resident, not measured. If 03B bounded mips loaded add ~32.81% texels. No per-animal private texture allocation. No performance guarantee; cadence is requested per-instance rate, not measured CPU.
 
[Source matched geometry comparison](FAUNA-03C-FAR-COMPARISON.svg). Software vertex-color comparison, not PBR/native render. 
## Reproduce
`node data/art-manifest/fauna03-far-audit.mjs`
`node data/art-manifest/fauna03-far-cli.mjs /tmp/tf-fauna03c`
CLI writes nine far palettes and scene cost fixture; filesystem execution pending.
 
## HANDOFF intake
2026-12-09 | ART FAUNA-03C | Suggestions: (1) P1 FAUNA-03D optical eyes, eyelids and blinking in close LOD, independent anatomical and native review; (2) P1 far silhouette/texture fidelity, true distant terrain-aware locomotion and reaction eligibility, native transition quality; (3) P0 existing ASSET-QA delta after pinned original scope, compare actual Apple memory/FPS/LOD popping and full import; (4) LEAD/WORLD read-only screen-space/eligibility adapter only after gate, no simulation authority changes; (5) append intake once to canonical registry. No merge/deploy.

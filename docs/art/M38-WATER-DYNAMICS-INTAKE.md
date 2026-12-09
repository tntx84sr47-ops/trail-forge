# M3.8 tranche 17 — portable dynamic micro-wave shading
Parent #904 at 8e464b16ed3eb9f0fed6438ca90bc056f1681c65. No runtime edits or deployment.

## Implementation
Six world-space analytic wave layers, .048–1.7m wavelengths, gravity-dispersion-inspired phase speed (art model, not a fluid simulation). Shore amplitude fades to zero at .05m depth and reaches full weight at .4m. Footprint filter fades each octave between .22 and .55 of its wavelength; fractional quality fades layers without a hard switch. Analytic slopes combine with the previous geometric normal. Height is a reference signal only, not applied to mesh or physics. Freshwater Schlick Fresnel estimates reflection weighting, not actual reflection or refraction.

| Candidate tier | Layers | Canonical samples | Max reference height (cm) | Max micro-normal change (degrees) |
|---|---:|---:|---:|---:|
| Mobile | 2 | 44,728 | 2.384 | 6.257 |
| Balanced | 4 | 44,728 | 2.816 | 8.691 |
| High | 6 | 44,728 | 2.859 | 10.216 |

11,182 unique Float32 positions, four time slices per tier, 134,184 evaluations. 358,816 canonical assertions plus 4,719 synthetic assertions passed on exact reference/test logic in V8. Maximum finite-difference derivative error 8.38e-9; unit-normal length error 2.23e-16. Duplicate position records agree in Float32 depth and geometric normal, therefore share wave inputs when world/weather parameters match. No geometry changes.

## Review tools
`node data/art-qa/m38/water-wave-model.test.mjs`
`node --input-type=module -e "import {waveShaderSource} from './data/art-qa/m38/water-wave-shader.mjs'; console.log(waveShaderSource(4))"`
Serve repository root over HTTP and open `data/art-qa/m38/water-wave-lab.html`. Matched CPU flat/dynamic shading, selectable tier, depth, wind, animation. Browser lab not executed; animation wraps at 600 seconds (diagnostic reset, not seamless), CPU canvas is not a benchmark. GLSL generated from JS constants; no shader compiler, native Metal, device or full Node test invocation available here.

## HANDOFF intake
- P0 ART/WORLD: integrate only after WD-4 and review host world coordinate convention, per-pixel depth, shared phase origin, shader precision and long-session time rebasing (no visible phase jumps).
- P0 PERF: compile 2/4/6-layer variants; profile actual fragment cost, overdraw, thermal and frame pacing. Tier names are proposals, not hardware assignments.
- P1 ART/M3.7: connect measured sky/exposure, roughness/specular lighting and real reflection/refraction options; coordinate rain and foam. No claimed current velocity or buoyancy displacement.
- LEAD append once to shared HANDOFF and regenerate registry. No merge or deployment requested.

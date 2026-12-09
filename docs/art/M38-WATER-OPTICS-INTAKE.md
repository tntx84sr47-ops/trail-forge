# M3.8 tranche 18 — water-column optical reference
Parent #907 at e67dee86134e3aef478c2b27824fe8f726c2a699. M3.7 lighting pinned to #853 at 7cf898a6962352c88db09878f7c04183884f1650, no edits to its branch. WORLD source pinned to merged #873 at b249ea89834a10ea691bfc93f87b1e54d8f0651b: the default branch's world pin changed during work, so the immutable earlier source was explicitly recovered. Do not treat this as current-main acceptance.

## Implemented
- Snell refraction direction with freshwater IOR 1.333, Schlick reflection weighting, RGB Beer-Lambert attenuation, bounded 40m optical path, simple water-column scattering. Coefficients are art candidates, not measured water chemistry.
- Supplied local reflection blended by explicit confidence, otherwise supplied sky fallback. No fabricated SSR hit, no scene sampling, no physical transmission through terrain.
- Bounded GGX-inspired direct sun/moon glint. Approximate artist-relative lighting, not fully energy-conserving radiometry.
- Shared M3.7 lighting inputs, no new weather clock or exposure owner. Separate horizontal diffuse bottom radiance proxy fixes the constant-lit-bottom baseline. Sky proxy is direction-independent.
- Wind, turbidity and bottom albedo are explicit review inputs; not gameplay simulation.

## Measured results
11,182 unique positions x two views x five weather/time presets = 111,820 optical evaluations per pass. Baseline 670,920 assertions, lighting adapter 111,823 assertions, 16,010 synthetic assertions: 798,753 total in V8, with import/assertion adapters. No extra triangles, no geometry modification. All reference directions had unit-length error <=3.34e-16 in baseline.

| Preset | Constant bottom mean linear luminance | Lighting-aware bottom |
|---|---:|---:|
| Day | .193370 | .185272 |
| Sunset | .181640 | .081047 |
| Rain | .174937 | .076657 |
| Storm | .152413 | .040231 |
| Night | .161273 | .014889 |

The corrected night proxy is about 90.8% darker than the constant-bottom baseline; this is not display luminance or a game screenshot. No post exposure/tonemapping. Sunset peaks can exceed the daytime mean, consistent with directional glint, not verified visual quality.

## Reproduction and limitations
`node data/art-qa/m38/water-column-optics.test.mjs` for synthetic assertions. The two recorded JSON audits preserve exact pins, settings and measurements. Canonical execution was through V8, not a checked-in full Node harness. No GLSL/Metal compile, no browser/native render, no CI/device FPS, no screenshot evidence. Runtime source, collision, world data, and deployment unchanged.

## HANDOFF intake
- P0 WORLD/LEAD: reconcile updated main world pins; review WD-4 and M3.7 integration; avoid a second lighting system.
- P0 ART/PERF: implement shader variant using actual scene depth/color and environment sampling with safe sky fallback; compare cost and precision on real Apple hardware. Avoid counting the sun twice in direct glint and sky reflections.
- P1 ART: calibrate absorption/scattering, roughness, glint bounds and rain turbidity against real material scenes; use shared exposure once.
- P1 QA: matched actual day/sunset/rain/night capture and grazing-angle tests, reject missing depth or invalid rays without visual spikes.
LEAD append once to shared HANDOFF and regenerate registry. Do not merge or deploy this draft without approval.

# M38-NATIVE-03D — shared water state and seam continuity
Claim #941. Parent #957 9820181fb94400480af8533588478d4b0f56078a. ART staging only, no main, live world, physics or lighting authority changes.

## Implementation
- combined_review_materials.gd: one shared dynamic ShaderMaterial across all lake and river blocks; explicit finite host frame inputs, six expected uniform names/types checked at activation. No per-block clock. Update the shared material once for each approved frame; no per-frame material reassignment after activation. Both shader gates default false; disable resets gates and foam. No shader compilation or renderer acceptance inferred from the uniform list.
- combined_review_swap.gd: capture exact original static material for each water node, require active water preview, identity root/mesh transforms, live node references, host native verification and bounded frame values. Validate all nodes before publishing a shared state; if approval revoked, invalid frame/interface, missing node or unexpected material occurs, restore every surviving water block to its own original static material. Static selection disables dynamics; restore disables and removes candidate before restoring originals. Host owns main-thread lifecycle and time/weather sampling. No per-block shader or new light, no material changes on terrain. Shader resource is immutable during preview; host must restore before switching shader/tier.
- Existing water shaders still render opaque diagnostic micro-waves and shoreline foam, with no displacement or screen reads. Full flow vector retained in payload; current shader does not implement physical vector advection. Do not claim native SSR/refraction, rain, caustics or boat/physics changes. User-facing visual tuning waits for actual matched frames.

## Actual canonical boundary evidence
Rebuilt exact pinned M1d lake/river geometry and decoded original channels from both spatial glTF partitions. Compare every pair of records at exactly equal Float32 XYZ in different nodes, separating same-kind and cross-kind pairs. Three host times (0,5,30s) × 3 wave tiers × 2 identical footprints = 18 CPU samples per pair. Wind .6, heading .7, foam .6.
| Span | Water nodes | Shared XYZ positions | Same-kind pairs | Cross-kind pairs | Frame comparisons |
|---|---:|---:|---:|---:|---:|
| 100m | 17 | 291 | 276 | 25 | 5,418 |
| 60m | 33 | 475 | 490 | 25 | 9,270 |

14,688 equal-input frame comparisons. Zero source-channel differences, zero calculated normal and foam deltas at all tested shared positions. Also 11 synthetic assertions including intentional depth/mask discontinuity detection. V8 CPU with import/assertion/encoding adapters. These are not shader execution or a full continuous seam proof: nonmatching vertices, actual raster derivatives, quantization, color transfer, visibility and material state on GPU are not tested. Counts from each partition overlap; 766 shared positions is sum over variants, not unique world positions. See golden-water-shared-frame-audit.json.

## Native host handoff (existing QA E/F)
Use verified expanded or compact payload from #943/#957, stage with explicit WORLD legacy visual lists. Hold both original and candidate scene policies constant within comparisons.
1. Capture baseline; select_static(true,false) for terrain candidate, then select_static(true,true) for static water. Do not activate dynamics before E verifies actual mesh channels, material and shader GPU compile.
2. Host supplies set_water_frame(time_s,wind,heading,foam,true) using approved M3.7/WORLD frame input. Check shared resource identity over all 17 or 33 water meshes. At identical camera and time, check actual bank seams, color, normal and foam at confluences and spatial boundaries. No independently running clock.
3. Test approval revoked (false), out-of-range time/foam, repeated select/restore and missing node in isolated review. All surviving water blocks should return to exact saved static materials; restore returns false when original/preview node lost. Then restore baseline. Compare actual frames and native logs; no automatic visual acceptance.
4. PERF records actual device frame times/thermal and compact-vs-expanded peak memory; no offline estimate masquerading as native result.

## Scope/status
03C and 03D independent source candidates prepared. Godot unavailable locally; native compile/actual renderer, Metal, canonical Node file export and WD-4 approval NOT RUN. Inspected QA #880/#881 latest comments: no returned M3.8 candidate screenshot or native result at this check. 03D actual engine defect repairs and 03E visual tuning remain blocked on real evidence; 03F consolidation needs LEAD and accepted native results. Keep all claimed under #941. Suggestions: prioritize one real native capture instead of more isolated approximations, QA E/F own independent evidence, WORLD owns integration, M3.7 owns lighting/time, LEAD append intake once. No merge or deploy requested.

# QA-D D5 — local support witness, fishing loadouts
Frozen #858 dfa8ba4ab6abb2e10e1e5082dcceaa7e399d1d5e, marine03-fishing.mjs blob e48f37e25e152d27482fcdcb1087848cfcd01323. Independent V8 run of exact generator, not engine physics. Extends D3 broad-phase AABB test with direct geometric vertical projection. No art source fixes.

For every loadout item, find local minimum vertex Y, retain distinct vertices within 3 mm of that minimum (dedup to 1 µm), transform by actual placement yaw and translation. Intersect vertical line at X/Z with all hull triangles whose supplied normal Y >= .15 using XZ barycentric coordinates; choose intersection nearest sample Y. Signed gap = sampleY - surfaceY. This is a sparse support-surface diagnostic, NOT a rigorous mesh collision, center-of-mass or stability test. Nearest upward-facing surface can be outer hull or inner wall, not necessarily deck. Thresholds are QA review thresholds, not existing design spec.

8 loadouts, 32 placed item variants, 288 projected bottom samples (including repeated placements across modes). Every point found an upward-facing triangle; no negative gap reported (nearest-surface definition). Minimum/maximum gap by item:
| Asset | Lake near | Lake mid | Coastal near/mid |
|---|---|---|---|
| Fish crate | .0005–.283314 m | .0005–.278981 m | .0005 m |
| Creel | .0025 m | .0025 m | .0025 m |
| Lantern | ~0 m | ~0 m | ~0 m |
| Net bundle | .002 m | .002 m | .002 m |
| Float line | .005 m | .005 m | .005 m |

D-13 P1: lake skiff crate only, 2 of 16 unique bottom samples have >20 mm gap, repeated in both net and line loadouts. The remaining sample points are close to a support surface. This is a potential unsupported portion of the crate over the narrow floor, not evidence of the whole crate floating or falling. Exact witness points in vessel local metres:
| Tier | Bottom sample [x,y,z] | Nearest upward-facing face (0-based) | Gap m |
|---|---|---:|---:|
| near | [-.347,.094,-.49] | 542 | .2809113548 |
| near | [-.347,.094,.13] | 686 | .2833142640 |
| mid | [-.347,.094,-.49] | 150 | .2789810436 |
| mid | [-.347,.094,.13] | 198 | .2789491983 |

Coastal counterpart all 16 samples .5 mm; no analogous witness. No whole hull penetration, actual rider clearance, collision shape or cart/horse ferry stability proven. Retest with deck-specific triangle classification and footprint support polygon, then matching camera, body and loadout; ART/WORLD decide whether crate needs narrower base, a support cleat or revised socket. Preserve existing net/line exclusivity. Do not move socket blindly: crate/creel and passenger clearances need retest.

Suggestions: P1 ART marine + WORLD inspect this lake-skiff witness before opt-in integration; QA-F capture crate-to-floor contact at equal camera scale, QA-D rerun sparse support after owner correction. Physical contact and runtime resource measurements remain BLOCKED without scene/hardware. 

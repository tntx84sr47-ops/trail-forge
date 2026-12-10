# QA-D D20 — consolidated 50-entry intake and pin revalidation

Main pin 1d03ed1301988f1d044de52d96afc51be8ea8c7b; QA checkpoint 94fee4e35de931ee9f5270effe4732155169b6d5. No claim of full execution of 50 tests today. W = previously or freshly reproduced numeric/source witness (can be conditional/diagnostic, NOT necessarily live defect); R = open integration/resource/design risk or optimization hypothesis; S = limited static retest PASS, downstream gate pending. Counts {"W":28,"R":21,"S":1}. Original priority retained, not an approval or reassignment. D-07 is the only recorded static resolution; other 49 remain unclosed, not 49 proven bugs. No corrupt/import P0 confirmed by D; QA-A/E own those gates.

## Pin check
PR #818 f432737b45f2be5e964b8523f0e72386e366b801; #826 0a77ee3fbe23ee78017277e60d904e323d24c93f; #858 0230a521cbc0f91b1668a5ebee1fb4349ba95670; #870 f033dc11580d1a77a675371607d9a3ecf0d09a9b: open, not merged, same inspected delta heads. M3.6 branch 2aa75874a927c9f940af07f5be181fbda70c2b88 unchanged. Frozen starting pins remain in #874, do not collapse into delta. Main tree nontruncated: 24/25 checked blob hashes match previously recorded. Changed builds.ts a983b70bf7fbb76d0021cd25fea834d30c88f1dc -> 3d0319c87d39c968a748c2a45a5bc4cc3e7e698b; current source adds workshopArt.release(id) but relevant selection, holder reset and fallback invalidation expressions still present. This does not exclude external fixes or mitigation elsewhere. D-14 manifest promotion not reverified separately; retain pending. Fresh V8 main rerun: D-27 witness returns new1,old (not new2); D-32 500/500 stale callbacks; D-33 unchanged key vis.join(','); D-20 same stored census 19/24 over triangles, zero over calls, not current render. No full Three/Node CLI/Apple rerun.

| ID | Priority | Evidence | Report | Finding | Proposed owner lane (not assignment) | Close evidence |
|---|---|---|---|---|---|---|
| D-01 | P1 | W | D1 | Boar support delta 7.27cm | FAUNA | Matched silhouette at LOD distance |
| D-02 | P1 | W | D1 | Rowboat support delta 6.48cm | MARINE | Matched hull/rowlock silhouette |
| D-03 | P1 | W | D1 | Hero mid only 12.6% fewer tris | ACTOR/LOD | Measure full assembly near/mid/far |
| D-04 | P1 | R | D1 | Horse +X vs actor +Z axes | ART/native | Explicit basis conversion + facing |
| D-05 | P1 | W | D2/D6 | Body cloth 23 normal witnesses | ACTOR | Retest exact face IDs and render |
| D-06 | P1 | W | D2/D6 | Torso metal 628 normal witnesses | M3.6 | Retest by primitive and shading |
| D-07 | P1 | S | D2/D6 | Shoulder normals 22 to zero | M3.6 | Static PASS; visual and import pending |
| D-08 | P1 | W | D3 | Wreck hull/plank LOD envelope | MARINE | Matched silhouettes at transition |
| D-09 | P1 | W | D3 | Vessel and prop LOD envelope | MARINE | Screen-space error per asset |
| D-10 | P1 | W | D4 | Complete brig rig 7272 near | MARINE | Full rig budget with actual renderer |
| D-11 | P1 | R | D4 | Marine instance high-water retention | MARINE | CPU/GPU lifetime profile, not leak claim |
| D-12 | P1 | R | D4 | Marine vertex-only indexing omits UV | MARINE/QA-C | UV-aware dedup before PBR integration |
| D-13 | P1 | W | D5 | Lake crate support gap ~0.28m | MARINE | Actual support polygon/contact |
| D-14 | P1 | W | D6 | Repaired head +319320 binary bytes; promotion review | ACTOR | Verify manifest and measured buffer cost |
| D-15 | P1 | W | D6 | Lamellar aggregate 29588/22244 tris | M3.6 | Matched full actor budget |
| D-16 | P1 | W | D6 | Links normals; rivet UV collapse | M3.6 | Retest witness/material use |
| D-17 | P1 | W | D6 | Torso UV collapse and welded incidence | M3.6 | Inspect UV/tangent mapping |
| D-18 | P1 | W | D7 | LOD ignores >=250ms visible frames | LOD | Visible long frames + recovery test |
| D-19 | P2 | W | D7 | Profile switch can return tier -1 | LOD | Bounds with direct switch; caller reset |
| D-20 | P1 | W | D8 | 19/24 historic scenes over lite tris | WORLD/LEAD | Matched fresh scene census |
| D-21 | P1 | W | D9/D11 | Remote gear stateless thresholds | ACTOR | Per-slot sticky LOD with wardrobe refresh |
| D-22 | P1 | R | D8 | Aggregate population admission | LEAD/ART | Measure scene replacement cost |
| D-23 | P2 | R | D10 | Lite NPC indexing opportunity | ART/WORLD | Indexed visual equivalence and real savings |
| D-24 | P2 | R | D10 | Lite NPC frustum culling disabled | WORLD | Host and conservative animated bounds |
| D-25 | P1 | W | D11 | 7 material mutations missed by rig batch | WORLD | Three tests + immutable baked class |
| D-26 | P2 | R | D11 | Remote resource lifetime | WORLD | Ownership and repeated join/leave |
| D-27 | P1 | W | D13 | Sticky selection transient ordering | WORLD | Seeded oracle + real caller |
| D-28 | P1 | W | D12 | Fallback box origin and ownership | WORLD | Actual Three bounds/disposal |
| D-29 | P2 | R | D12 | Ready-but-missing-model rebuild loop | WORLD | Conditional load failure test |
| D-30 | P2 | R | D12 | Aliased/repeated disposal calls | WORLD | Ownership/idempotence as required |
| D-31 | P2 | R | D12 | Partial build stage omitted at distance | WORLD/ART | Confirm intended visual stage |
| D-32 | P1 | W | D14 | Stale shadow capture callback | WORLD/LEAD | Recapture then shadow restore |
| D-33 | P1 | W | D14 | Shadow partition omitted from key | WORLD/LEAD | Same order with changed near boundary |
| D-34 | P2 | R | D14 | Instancer first-part shadow flags | WORLD | Mixed policy contract if needed |
| D-35 | P2 | R | D15 | Collapsed terrain index overhead | WORLD | Profile compact vs fixed grid |
| D-36 | P2 | R | D15 | Morph bounds endpoint coverage | WORLD | Conservative bounds/camera/earthworks |
| D-37 | P2 | R | D15 | Delta and build overlap | WORLD | Worker delay/no-change/morph tests |
| D-38 | P2 | R | D16 | Downward river winding convention | WORLD/native | Explicit DoubleSide or consistent basis |
| D-39 | P1 | W | D16 | Synthetic sharp bends fold | WORLD | Actual generated paths + joins |
| D-40 | P2 | R | D16 | Transparent river overlap | WORLD | Real overdraw and blend order |
| D-41 | P2 | W | D17 | 10s dt splash burst | WORLD | Verify real dt clamp, resume |
| D-42 | P2 | R | D17 | Croc ID history not pruned | WORLD | Population lifecycle |
| D-43 | P2 | R | D17 | Water effects teardown ownership | WORLD | Scene dispose/retain checks |
| D-44 | P1 | W | D18 | Story deck visual 3.2m vs physical 4m | WORLD | Foot/rail collision and shared dimensions |
| D-45 | P2 | W | D18 | Extreme sloped deck top offset | WORLD | Valid grade geometry contact |
| D-46 | P2 | R | D18 | Regional bridge art clamp | ART/WORLD | Explicit dimensions contract |
| D-47 | P1 | W | D19 | Conditional oblique span shortfall | WORLD | Actual crossing geometry and bank support |
| D-48 | P1 | W | D19 | Conditional repeated intersection | WORLD | Full generated crossing dedup |
| D-49 | P2 | R | D19 | Static merge drops vertex color | WORLD/ART | Actual painted prop equivalence |
| D-50 | P2 | R | D19 | Roadside stats stale on no-context | WORLD | World switch telemetry |

## Suggested integration sequence
First route narrow reproducible source witnesses D-18/21/25/27/28/32/33 to existing owners (no new P0 escalation, honor queue and max3 P0/lane). Then source asset witness fixes D-05/06/13/16/17 and assembly contracts D-03/04/10/14/15/22. D-44/47/48 need matched physics/crossing check. Keep conditional and optimization items distinct; don't delay unrelated isolated import or downgrade close-up art merely to pass an unmeasured cap. Each fix must be on new pinned SHA, reproduce before, pass after, include actual render/native evidence when required.

# M35-LIT-10A — local contact field (isolated candidate)

Owner: continuation of report-agent M3.5 lane. This is a review-only side branch from #849, not a replacement for the existing M35-LIT-09 work or independent QA #874. Attempt to post an ownership comment to #849 failed; no canonical reservation update claimed.

## Delivered
- Geometry-derived, direction-independent patch-space contact proxy, derived from actual V11d.8 glTF positions and triangle indices. Ground primitive excluded; node translation deliberately ignored for matched local coordinates.
- 128x128 field on 0.6m patch; 14mm radial falloff, 24mm height cutoff, strength capped at 0.38. Max combination avoids double-counting duplicate/overlapping triangles. Boundary taper reduces edge seams.
- 2068 legacy / 4386 enhanced non-ground triangles. 49,155 executed JS checks (order invariance, range, empty field, low/high test and activity); exact fixture metrics in M35-LITTER-CONTACT-METRICS.json. Additional Node test file provided but Node CI not run.
- Mean attenuation legacy 0.15304 / enhanced 0.13799. Active texels (attenuation > .01) 9688 / 9158. This is a proximity metric, not artistic quality or physically traced AO; higher density does not imply stronger contact.

## Reproduction
```sh
node --test data/art-manifest/m35-litter-contact-field.test.mjs
```

## Acceptance and suggestions for LEAD
- P1 ART: inspect matched native captures with contact off/on; retain separate non-repeating field, apply to ambient term only; do not darken portable albedo or direct light. Avoid double AO with SSAO. Ground/soil color variation remains material-authored, not derived from dynamic shadows.
- P1 ART: benchmark texture/vertex sampling and validate edge continuity across adjacent world patches. Current edge fade is a diagnostic, not proven seam-free terrain mapping. Confirm metric resolution and texture budgets before adoption.
- P1 ART: M35-LIT-09 remains awaiting acceptance; preserve curved needle near/mid/far cost 70/25/5 triangles. Replacing 68 low tufts with 70-triangle versions would add 4420 triangles to the 4514 triangle density patch; require distance budget, not blanket upgrades.
- P1 M35-LIT-11: unified stable LOD anchors, cap budgets, test camera movement and hysteresis, no actual GPU claims.
- P1 WORLD: authoritative Golden terrain/road/water masks required for M35-LIT-12. M35-LIT-13 regional palettes and mip metrics; M35-LIT-14 hashes and native handoff.
- P0 QA/WORLD/LEAD: keep WD-4 held until Godot/Metal and physical Apple measurements, independent QA and CI. No main edits, merge, deploy, native render or artistic acceptance.

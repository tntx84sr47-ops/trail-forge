# M3.8 tranche 16 — water appearance candidate
Parent #903 at 7f8f73b55539d4111ada9638a065d15c61292bc0. No runtime edits, source hydrology or deployment.

## Results on pinned canonical scene
- 18,802 triangles unchanged. Positions, UVs, depth, flow and indices retain original array identity.
- 11,182 unique Float32 XYZ positions receive shared angle-weighted geometric normals and a shared depth palette. 13,392 expanded vertex records differ from prior flat normals. Maximum geometric normal tilt 24.494 degrees, not a wave effect.
- Same-position depth spread ≤1.08e-13 m. All shared appearance attributes exactly agree at the same Float32 XYZ, including across lake/river.
- Linear RGB freshwater palette uses smooth transitions at .05, .8 and 4m. Artist-selected candidate, not measured optical coefficients.
- Foam eligibility is 0–1, fades to zero by .35m depth, stronger with source direction-vector magnitude. This magnitude is not current speed. Roughness mask .15–.40, no live shader application.
- Real water-only glTF assembled in memory: 11,242 indexed vertices, 832,300 raw bytes vs 742,364 (+89,936, exactly 8 bytes per vertex for two Float32 masks). Normal buffer length unchanged. Float32 max unit-normal error 2.98e-8.
- 191,778 canonical attribute/binary assertions + 2,026 synthetic assertions executed in V8 with assertion adapters. No Node CLI execution, independent validator, native rendering, GPU timing or device measurement.

## Reproduce
`node data/art-qa/m38/water-appearance.test.mjs`
`node data/art-qa/m38/export-golden-water-appearance.mjs /path/to/pinned-world-checkout /fresh/output`

The glTF is still opaque diagnostic PBR. _FOAM and _ROUGHNESS are custom scalar channels; a renderer must implement them. The existing flat material roughness remains .22. No reflection, refraction, animated foam, wave, or photorealism claim.

## HANDOFF intake
- P0 ART/WORLD: review 24.5-degree local normal tilt and visual envelope against hydrology; implement separately filtered micro normals, avoid broad shading cliffs.
- P0 ART/PERF: choose packed mask representation and explicit tier budgets; do not ship redundant Float32 attributes if masks can be derived in shader.
- P1 ART/M3.7: coordinate shared sky/exposure with native water shading; compare shoreline foam, depth coloration and specular response under matched sun/rain/night.
- P1 QA/WORLD: run Node exporter, independent glTF validation and actual matched camera capture after WD-4 approval. LEAD append intake once and regenerate registry.

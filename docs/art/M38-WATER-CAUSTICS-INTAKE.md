# M3.8 tranche 20 — caustic focusing and presentation FX alignment
Parent #911 at d8ac0f166adbafaa12b6503746cbc369ef5a4988. Pinned WORLD, M3.7 and MARINE inputs are recorded in golden-water-caustic-audit.json. No runtime edits.

## Implementation
- Forward refraction ray Jacobian on a locally horizontal bottom plane, using the two low-frequency layers from the existing wave model. Bounded contrast, depth/turbidity/sun/footprint gating; rejects folded mappings instead of inventing a focus. This is a forward focusing signal, not a reconstructed receiver-space caustic texture. The canonical test assumes valid receivers at water triangle centroids, not actual bottom mesh visibility.
- Existing MARINE wake and splash output can be reprojected from pre-smoothing review water to visual water, restoring the .03m review bias and existing .018m effect offset. Rejects invalid or dry vertex/edge midpoint/centroid samples and excessive visual lifts. No modifications to source mesh or boat simulation; sampled tests are not exhaustive triangle clearance.
- Default-branch searches for caustic, footstep and wading returned no results. That does not establish absence of a provider. No new actor events, animal simulation or fake contacts introduced.

## Evidence
18,802 centroids x two time samples x five existing lighting presets = 188,020 caustic samples. 594,142 canonical assertions plus 1,018 synthetic assertions passed in V8. Gain ranges:
day .940093–1.085565; sunset .903462–1.183263; rain .975532–1.031796; storm .993798–1.007420; night 1–1 (disabled). No folded mappings in this sample; no claim of physical energy conservation.
Existing MARINE-06 scripted route: 101 frames, 4,980 cumulative accepted effect triangles, zero rejected, max vertex offset error 4.17e-17m. Route only exercises .03m review bias, not the maximum junction lift. Synthetic fixture exercises .10m lift plus .03m bias, rejects >.12m lift and dry probes. No native render, shader compile, GPU timing, actual device, full canonical Node CLI or gameplay test.

## Reproduce
`node data/art-qa/m38/water-caustics.test.mjs`
Canonical audit executed in V8 with import/assertion adapters and immutable blob pins; full Node runner not included.

## HANDOFF intake
- P0 WORLD/MARINE: approve authoritative live water query, review contact offset and actual junction clearance. Test wet/dry boundary and slopes; sampled reprojection does not guarantee entire triangle visibility.
- P0 ART/PERF: implement receiver-space caustic mapping with true bottom/depth receiver, proper filtering and light visibility; measure cost on approved Apple renderer, avoid multiple illumination ownership. No claim of actual caustic rendering yet.
- P1 WORLD/FAUNA/QA: identify and document canonical footfall/wading events and event IDs, then consume them with a bounded presentation pool. Do not create a second movement/contact simulation.
- LEAD: append intake once to shared HANDOFF and regenerate registry; no deployment or merge requested.

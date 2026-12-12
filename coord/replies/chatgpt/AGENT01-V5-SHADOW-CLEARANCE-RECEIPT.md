# Agent01 V5 — actual Three shadow camera diagnostic and bounded clearance proposal, 2026-12-10 ET

## Provenance and scope
Existing official artifact16472310479/run48679141480, build b138a2c98e92843b44c204a3ea1627e14a136618, local ZIP SHA256 07504f517f86bd0938ad6b23b1204fb6a18f049239cab53d769e046b57b88c44 reverified. Current inspected main391f253d89616754385bc0d84a968a48eafd9a01 retains original sky.ts blob f7eb27bf9d1c2ac9dc6b7b913d1ebda2e77248cf. Four actual source variants in local disposable reconstructed artifact root: original f7eb27bf, existing V1 a9b60a30c2bc1e5b25aea00d56543dc2289b3e2a, V1 + exact existing #1033 four-line V5 projection range hunk 0969c761bd4159cb119a98c2eb4c7b1e3fb5324b, V5 + proposed minimum directional key clearance 03ffc7c8531dd6f59c752594dd755531b7b0eb3a. Unique source insertion and exact reversal for both additions. No change to original artifact or production source. This is a review proposal for existing M37/QA-D/PERF owners, not a second shadow system or approved integration.

## Actual execution
Node22.16 + actual Three r187, actual createSky, DirectionalLightShadow.updateMatrices, OrthographicCamera.updateProjectionMatrix and Vector3.project. Temporary optional Vite env access in recovered ui/art.ts only, restored exact Git blob a877ece667f5d6dea4719ec5ba3bbc10541aa9b9. Deterministic clock, no GPU. Initial diagnostic omitted initialization of the camera projection, so original camera matrix still had default constructor settings; corrected diagnostic explicitly initializes projection once, as actual Three WebGLShadowMap does on shadow allocation. Do not use initial baseline counts. Final executed script local/remote exact blob f75577930499c9e371f7e21c2da32b2d011c6547 commit b71bf345497b716dc1fd875fd4cd821c4c35c1a8, script SHA256 92d5cc993ac3ebebecbdf5a9feb592a3054f642313df1604045fda076732641c. Raw final JSON SHA256 721eb418457daddd557f7c14b5d23048d32fc927be070ff3d0b7caa559b1919d, exit0. Prior corrected projection-only three-variant diagnostic exited1 at existing V5 64 residual cases, script blob4a3cec700e2827548f56c83c7413d698922f782c receipt SHA256 b7f2a4041c7a2dd91e6c706964eb084b81ed46390fe0c5ac7917a0d71609b04d.

1440 time-of-day samples x4 quality inputs x4 positions =23040 configurations per variant, 92160 total. Clear weather only. 27 representative points of a light-camera-aligned test box (half extents 24/24/40m) per configuration, 622080 points per variant. Test box is a diagnostic, not approved scene caster budget. Main passes character.root.position into sky.update, so these are synthetic player/target positions, not actual traversal. This exercises createSky default shadow settings, not full gfx runtime tier/span/snap/governor. No actual shadow pass, shader image, device or FPS measurement.

| Variant | Target inside | All 27 points inside | Individual points inside |
|---|---:|---:|---:|
| Original |1956/23040|332/23040|64872/622080|
| V1 |256/23040|64/23040|6336/622080|
| V1+V5 |23040/23040|22976/23040|621504/622080|
| V1+V5+clearance review |23040/23040|23040/23040|622080/622080|

All four finite matrices and fixed map/span/bias/radius/castShadow checks 23040/23040. V5 and clearance each 44 projection updates after initialization across this particular sequence; depth span89.5m. Existing V5 fails chosen box at time indices371,372,1068,1069 /1440, 16 each; source distance26.78–27.60m, near.5/far90. Directional key approaches target during day/night blend; some test casters are then behind near plane. Clearance review min44m, max196.73m, same quantized range, same direction and relative celestial position as V1 across23040/23040 (maximum combined vector error4.83e-13). Proposed source insertion before celestial.copy, only AFTER V1+V5 selected, exactly:

```ts
      // Review-only: preserve key direction while leaving room for near-player shadow casters.
      const keyDistance = sun.position.distanceTo(cameraPos);
      if (keyDistance < 44) sun.position.sub(cameraPos).setLength(44).add(cameraPos);
```

Reconstruct in previous artifact root from exact V1, apply #1033 range hunk then above clearance insertion, verify blobs; run node --import ./loader.mjs shadow-clearance-replay.mjs with recovered Three, temporary optional Vite env shim, restore source after. Do not apply this alone to original sky. V5 remains HOLD_PERFORMANCE: coverage increases actual potential caster count, so same map and no new pass do NOT imply same frame cost. Real quality runtime can change span/map and snap target, require real caster census, fixed scene and device comparisons, matched water/sun/transition frames, especially around 06:11–06:12 /17:48–17:49 simulated day time. 44m selected for diagnostic with 40m depth margin; owner should confirm actual caster domain. No default change.

## Integration status and routing
LEAD integrated #1016 NPC fix in #1259 current main391f253d, reports actual 12/12 unit tests with Three, but story E2E startup failed on baseline too and capture didn't reach chapter1. Do not repeat that packet. W1 native #1021 corrected rocks run48683973325 confirms only color clamp conformance, no rendered pixel change; material parity diagnosis belongs existing W2-10/ART/WORLD, no parallel rock work. W1 combined native job pending. M37/QA-D/PERF review this actual V5 residual and decide whether to include clearance in existing shadow packet; LEAD real source/build/render and same scene/device performance acceptance. No main/workflow/foreign branches/merge/dispatch/deploy. Local git clone DNS128 remains.

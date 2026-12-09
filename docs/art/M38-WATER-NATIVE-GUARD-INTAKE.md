# M3.8 tranche 25 — native staging boundary hardening
Parent #917 at 4b9bb53aa95ba05d6c082fecc1727e444bf62f31. ART only, no hooks, main or godot/** changes. WD-4 and native approval remain separate.

## Fix
Existing CLI verified the supplied hash but accepted some ambiguous glTF structures and did not compare world provenance with its pinned configuration. The strict guard now verifies expected WORLD revision/blob list, unique manifest file, bounded file size, unique water nodes as scene roots, one mesh/triangle primitive per surface, exact attribute names, accessor identities, integer counts, base64 shape, normalization and linear color range. The previous exact binary decoding and winding conversion still own attribute content. Resource limits are review-package policy, not universal glTF limits. Not a general Khronos validator, sandbox or proof of origin; a self-consistent manifest is not a digital signature. The writer remains exclusive-create.

## Evidence
Actual Linux Node v22.16.0 subprocess test: 81 assertions, 30 CLI invocations, one valid export, 20 malformed documents and 8 bad manifests rejected with no output, existing output preserved. All five local tested files matched Git blob hashes; first run hit an ambiguous Node assertion message in the test itself, corrected and full rerun passed. Synthetic input only.
Separate V8 canonical in-memory full terrain+water assembly with immutable WORLD #873 inputs: 11,242 vertices, 18,802 triangles, 44,968 mask bytes. Strict guard output exactly matches the prior decoder's serialized payload. glTF JSON 3,587,958 characters; manifest structure accepted using placeholder hash, not actual canonical disk hash. No full canonical Node filesystem run, native readback, shader compile, Godot, actual screenshot, Metal, FPS or deploy. Godot absent in current Linux container.

## Reproduce
`node data/art-qa/m38/water-native-guard.test.mjs`
Then use the original staging export CLI and updated export-water-native-payload.mjs; see #915/#916/#917. The current WORLD source is not silently accepted; the pinned revision remains required until a coordinated delta audit.

## Suggestions
- P0 WORLD/QA E: execute the native readback probe and actual renderer compile in the existing review worktree, preserve raw logs and actual backend identity. QA A independently validates canonical disk export.
- P0 QA F: matched real captures and restored material, not another illustrative animation. PERF actual device timing.
- P1 ART: fix only observed import/render defects; stop speculative water features pending native evidence.
- LEAD append intake once; no deployment or merge request.

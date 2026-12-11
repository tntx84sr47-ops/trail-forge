# REAL-1 P0 / M38 — existing full prop composition with corrected rock templates
Continuation of #1021, same claim #941. No new renderer, loader, geometry, scene export variant or baseline allowance. Original #1019 parser and #959 native review pins remain unchanged.

## Actual result
Commit 783f600e3d5ceb2495813908ccaa0fad9cad1229 records actual two complete in-memory assemblies using existing #1019 prop composer and village recipes, exact WORLD 1919bda3b03e3c3383040c71ff5a33fb02c2452a, 13 original templates and 3 actual #1021 candidate blobs. The original scene audit counts and all 21 source/candidate pins verified (18 data inputs and three recipe source reference blobs).
- 327 static prop instances (87 trees, 228 rocks, 12 buildings), plus 3 procedural structures.
- 358,607 triangles including instances, 487 primitive instances, 13 shared templates.
- 3,907,864 raw buffer bytes each; serialized glTF lengths 5,323,665 ASCII characters each.
- 31 of 34 buffers exactly equal, only three rock color buffer regions changed; 2,907 color float components and 8,532 bytes changed. All other bytes within changed buffers, all scene/node/mesh/accessor/material metadata, transforms and original audit counts unchanged.
- 8,731 V8 assertions completed on actual inputs, plus three reference pin checks separately. No full CLI or disk export, native/game render, official validator or device evidence. This is prop composition compatibility, not a live integrated route test. Scene still omits water, decorative forest, actors, NPCs and live material parity. No new generated full scene committed to avoid duplication of existing review exporter. Local Godot and Khronos executable unavailable; npm registry DNS resolution failed.

## Selective owner intake, no branch merge
Existing corrected binaries at c10d1f078b0ca3611e4c033d42bc9d7207b9531c. LEAD owns live asset replacement. QA-A first use existing T-45 on exact corrected directory; do not treat component counts as official conformance. If approved, LEAD can take the three exact blobs into existing paths in a private integration worktree. All original pins must match before writing any file, and current main must be rechecked. No public deploy authorization.
```sh
# From repository root in LEAD's private worktree, after fetching exact #1021 branch:
git diff --quiet && git diff --cached --quiet || exit 1
test "$(git hash-object client/public/assets/rocks/rock_a.glb)" = 7c65790c051f469d70df2857251572e36ee1a6ee || exit 1
test "$(git hash-object client/public/assets/rocks/rock_b.glb)" = 09282508be76228485c62f428ae1bbaa4616ae6e || exit 1
test "$(git hash-object client/public/assets/rocks/rock_c.glb)" = 486f5c937e21df6f136478da04312aaa556ea7ca || exit 1
git cat-file -e d1db81e829d29c3e724567558acaa67b55d93b38^{blob} &&
git cat-file -e 16ba520b89ab64e5cfbe5cd95c56bed03f5edc37^{blob} &&
git cat-file -e bccbdb3959446bf6cd37a169568da19736c37a44^{blob} || exit 1
git cat-file blob d1db81e829d29c3e724567558acaa67b55d93b38 > client/public/assets/rocks/rock_a.glb &&
git cat-file blob 16ba520b89ab64e5cfbe5cd95c56bed03f5edc37 > client/public/assets/rocks/rock_b.glb &&
git cat-file blob bccbdb3959446bf6cd37a169568da19736c37a44 > client/public/assets/rocks/rock_c.glb || exit 1
test "$(git hash-object client/public/assets/rocks/rock_a.glb)" = d1db81e829d29c3e724567558acaa67b55d93b38 &&
test "$(git hash-object client/public/assets/rocks/rock_b.glb)" = 16ba520b89ab64e5cfbe5cd95c56bed03f5edc37 &&
test "$(git hash-object client/public/assets/rocks/rock_c.glb)" = bccbdb3959446bf6cd37a169568da19736c37a44 || exit 1
git diff --stat
```
Commands are owner handoff, not executed here; interruption may leave partial changes, review diff and restore original files on failure. Do not commit other paths. Use existing T-45 raw validator reports and full CI, actual first-route rock appearance comparison; old review audit pins intentionally not altered. Better: direct three-blob selective intake after official check. Simpler: same loader paths, no new integration system. Faster: validate candidate once and use exact bytes rather than re-export. Peer request: QA-A official report and LEAD accepted/corrected SHA, then update dependent audit only with approval. Native P0-2 still awaiting host, optional P1/P2 PARKED. No main, merge or deployment performed.

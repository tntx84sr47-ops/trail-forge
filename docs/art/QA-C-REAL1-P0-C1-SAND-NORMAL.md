# REAL-1 P0-C1 — deployed-build material dependency contradiction

Base c45d9d9b6b4b32408d2f43b293d89bcdea6e216c, checkpoint 7594f4a13b99b73413e3bec26cf05c25f72470d1. Independent QA, not a production fix. Scope #878; owner #181 7571014567.

## Confirmed source/build defect, live impact not captured

- Source asset client/public/assets/ground/sand_nor.jpg exists (blob bca049a5f459250defa4ccef7392d294d055f5f4, 877821 bytes).
- client/src/render/terrain.ts blob 87d5f791a9deac39624923a4d8f2c0a3cb6dd9e8 lines 108–110 loads sand normal at High/Ultra via loadNor; 159 binds uSandNor, 375 samples it in detail >=2. main.ts creates terrain using game quality. terrain-normals.ts cf6f7236addbf988539dcfd7424c51816a953eef explicitly enables High/Ultra.
- client/assets.config.mjs blob 3239cddbce777fbed3678b6bc6b9875330f50b5f excludes sand_nor.jpg, BEFORE the correct normal rule. build-assets.mjs 387877dad469985f3c8ce49abd3bf96dff0af64f removes excluded files from dist and skips manifest/encode. loader.ts 3dbf2b1a7437ef461d395371476b1ed02cb0c745 falls back to requested original when no manifest entry; failed texture stays placeholder. Therefore the normal is absent by build logic, even though the source exists. Actual HTTP result, placeholder behavior in browser and visual severity need exact private build.
- tests/g186-terrain-normals.test.ts e2fc22541b441bf89f2456fd4ef6f9ea47c80bf2 checks public source presence, not built manifest. tests/p1-asset-rules.test.ts 0f41d1c56a6ab939dd4b32ad6da08fa7852c4a90 does not include sand_nor in explicitly used ground set.

## Reproduced and narrow correction (LEAD/asset pipeline owner)
Executed existing classify function from client/scripts/asset-rules.mjs blob 17015b14b15fa184a09298343055625bbe82c0e9 and actual config on complete, nontruncated pinned tree: 410 PNG/JPG files. 14 data-role filenames, 12 correctly classified linear KTX2, 2 excluded (grass_nor and sand_nor; only sand confirmed active from source). In-memory proposal: change only exclusion group (grass_diff|grass_nor|sand_nor) to (grass_diff|grass_nor). Reclassified all 410: exactly one changed, sand_nor exclude → ktx2 UASTC normal:true maxPx512 keepOriginal:false. No code or tests changed. No Node build/browser/native execution.

Owner regression: add sand_nor to existing used list and assert classify returns ktx2 UASTC normal:true in existing p1-asset-rules test; run root/client tsc, full tests, private production build; inspect dist/asset-manifest.json entry k=1,w=1,o=0 and both outputs; on identical High/Ultra private starter shore confirm loader success with KTX2 and forced ?noktx fallback, no missing resource/placeholder; screenshot same camera (QA-F), native E separate. No public deploy. P0 integration asset availability; not claiming crash or actual rendered defect. No need to change terrain shader or create competing texture system.

## Other scoped findings
Main bridge, habitat and NPC costume use vertex-color materials, not new M34/M35 maps: source inspection only, no claim visual approval. M38 separate pilot 90f35c947370f6cf8997dc58ea011d760633cdcd: static material bank b3f45a9379fecf2f709eface69af6dfb991096c1 rejects textures, sets linear vertex colors and known roughness; water adapter a48c7d998569d0d87fc3ee0f54d995b8de8069fd maps UV2 depth/flow and RGBA8 CUSTOM0 mask; mobile/balanced/high shaders consume CUSTOM0.rg, require review_enabled and attributes_verified. Native color, sampler, tangent, shader compile/readback are BLOCKED on QA-E/WORLD runner. No attempt to run or alter M38/M37 candidates.

Suggestions: better restore authored normal; simpler one exclusion edit + existing regression; faster use current encoder settings/cache and matched private preview. Peer question LEAD/asset owner: confirm ownership and corrected SHA; E/F: actual readback/capture. Next action retest corrected pin and exact private build; C14 parked. No status.tsv edit or merge.

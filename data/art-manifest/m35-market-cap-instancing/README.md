# V11c.5 experimental cap instancing

V11c.4 is the portable fallback. This separate matched glTF pair requires EXT_mesh_gpu_instancing: groups non-refined wood cap primitives by their original mesh, retains side nodes and all 9,596 triangles, adds 2,240 bytes of TRS attributes. 58 cap placements become 17 cap groups (15 instanced, 2 ordinary). Candidate primitive submissions 277 to 236, not measured renderer draws. Max absolute Float32 TRS matrix element error 4.32e-7. No native importer, Apple GPU or visual validation. Instancing groups may enlarge culling bounds; benchmark with V11c.4 and reject on unsupported import or worse performance. No runtime changes, merge or deploy. V11c.4 geometry and textures referenced by relative paths.

Run node --test data/art-manifest/m35-market-cap-instancing.test.mjs. Native Node runner not executed here. Next: botanical UVs and native matched capture.

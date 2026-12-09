# M38-NATIVE-03C continuation — native compact reader and approved receipt
Claim #941. Parent #946 at 7b33ce05a11521548943f9e3558a52a2726ac0fa. ART-owned staging only; no godot/**, collision, main or live scene changes.

## Implementation
- native/combined_compact_reader.gd loads bounded files (manifest 64 KiB, descriptor 256 KiB, binary 16 MB), verifies host-supplied independently approved manifest SHA256, source provenance, both file sizes/digests and canonical inventory. Fixed file names; no manifest-supplied arbitrary paths. Reads explicit little-endian streams with ordered 4-byte alignment, rejects missing/overlapping/misformatted data and nonzero padding. Derives UV2 magnitude in native float math; the exact native readback tolerance remains an engine gate.
- combined_review_swap.gd stage_compact() expands one block at a time and reuses the same mesh/material validation and builders as stage(). Candidate root stays detached until every block and final stream consumption passes. Reader releases binary/descriptor after staging. No full expanded JSON is constructed by this path; per-block arrays and all resulting meshes still allocate memory. No measured peak-RAM or load-time reduction. Original expanded path stays available.
- verify-compact-native-receipt.mjs checks independently approved manifest digest, compact file hashes, original verified expanded file digest, full decoded channel equality and deterministic re-encoding. Print source/nodes/bytes/hash for host. This is an ART identity check, not an independent Khronos/QA acceptance. Host must obtain trusted inputs from approved review, not trust self-supplied hashes. Native loader is for controlled review directories, not hostile concurrent filesystem.

## Actual tests
Node v22.16.0 Linux: `node verify-compact-native-receipt.test.mjs` returned 17 assertions / 10 child-process executions, exit 0. Exact Git blob identity checked for combined-native-compact.mjs f9ecedbb3a3f095d827918cf90ea3345b0388e0b, verify-compact-native-receipt.mjs 37cb27859e82a42dbecaae3acf92366ef3ccef47, test 08333d85ba5bf60be0230fde0c099fe92aeaa105. Synthetic nine-vertex fixture, actual Node crypto/files/subprocesses. Valid receipt accepted; wrong approved digest, damaged/missing/symlinked/oversized resource, changed expanded bytes, rehashed changed package and rehashed binary with changed color rejected. Full canonical export still not executed on disk. Godot absent; GDScript reader and stage_compact are authored, not compiled or executed.

## Handoff
From full reviewed checkout, run existing #943 and #946 exporters, then:
```sh
node data/art-qa/m38/verify-compact-native-receipt.test.mjs
node data/art-qa/m38/verify-compact-native-receipt.mjs <compact-dir> <independently-verified-expanded.json> <approved-manifest-sha256>
```
WORLD supplies exact source dictionary, approved manifest hash, expected node count and binary length from verified receipt to stage_compact(). 100/100m: 42 blocks / 2,700,820 binary bytes; 60/60m: 114 / 2,803,056. Host must keep explicit legacy node lists and restore controller before teardown. QA E compares actual native ArrayMesh channels for both expanded and compact path, including color, masks, UV2, index, AABB, and rejects malformed files. QA F uses existing matched capture workflow. PERF measures load peak and renderer costs on device. No new independent QA framework. WD-4/native acceptance/Metal still pending. LEAD append intake once; no merge or deploy requested.

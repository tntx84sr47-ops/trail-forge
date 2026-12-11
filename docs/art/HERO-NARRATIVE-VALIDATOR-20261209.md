# HERO-PERF-11 — actual glTF validation of authored motion exports
Previous 50864b7e17d939a640d13a782762e9b3bb333c5c, #1009 / #1010. No new animation or geometry; no production, web lab, importer, source asset or other agent branch edits. No new gate, use existing QA-A / T-45. 

## Provenance and actual execution
Reused validator recovery documented by M38 #1021: public vendored compiled glTF-Validator JavaScript 2.0.0-dev.3.10, flwmxd/QuadSimplify a3c752077faa12cfc6538ef63b112c9cd23478d5, tools/gltf-validator/package/gltf_validator.dart.js blob fde3c816678a25c5f5bfdf73ecfde3b096f30c4a. Executed unchanged in V8 with CommonJS exports and Promise microtask scheduling. Same reported version as project locked package; npm tarball integrity not established, not independent formal locked T-45/CI. Initial queueMicrotask attempt unavailable; Promise scheduling succeeded. Input exact frozen #874 commit aaa9db6e7baa6ff7ace96b17a123c8bea9778794, portable body blob c343cb865887a248614cc2e1e235a1938fbd779b. Reconstructed export documents via exact fetched appendNarrativeAnimations and motion module functions, not CLI wrapper files (wrapper extras not validated in this pass). validateString(format:gltf,maxIssues:0,writeTimestamp:false), no filtering or truncation. 

| Document | Animations total | Errors | Warnings | Infos |
|---|---:|---:|---:|---:|
| Original portable |4|0|6391|5|
| Nine B + two reduced comparison |15|0|6391|5|
| Age14 six gestures |10|0|6391|5|
| Age25 six gestures |10|0|6391|5|
| Age42 six gestures |10|0|6391|5|
| Age70 six gestures |10|0|6391|5|

Every candidate message array exactly identical to baseline (compared serialized full messages before compacting). No new validator issues. All warnings ACCESSOR_JOINTS_USED_ZERO_WEIGHT; Cloth 5432, Skin 625, Leather 334, Sole 0. Four unused TEXCOORD_0 infos and intentional empty HeadAttachment node info. Do not remove UV/head attachment merely to eliminate infos. The initial attempt to write all six full raw reports in one tool request failed with h2 body read error; reran all six and saved compact exact-parity receipt at data/art-manifest/hero-narrative-validator-receipt.json, commit b4d0b59f288b7ac337724f6d17dc2b643a321219. Raw untruncated message arrays were compared in memory, not persisted. 
## Warning causality diagnostic
Scratch-only zeroing of nonzero JOINTS_0 slots with exactly zero WEIGHTS_0, no asset output. 6391 slots, 6391 changed bytes of 505808 embedded binary; 12321 unchanged slot checks; byte-level diff limited to target slot addresses. No nonzero weight, active joint index, position, inverse bind or animation byte changed. Validator reports 0 errors, 0 warnings, same 5 infos, untruncated. Mathematical LBS term at zero weight is zero; this is not actual device or native behavior verification. No changes to actual source asset, no candidate binary committed. Script hero-narrative-zero-slot-diagnostic.test.mjs at f787a4a111f5e8da86ed73c7a8333da4e1b03972. Diagnostic only; asset exporter owner should canonicalize padding indices at generation if approved, not hand-edit released asset. 
## Next
QA-A #876 / LEAD: run existing locked validator on actual generated files (including wrapper extras), compare raw reports. Current source baseline is not warning-free. Coordinate asset-owner exporter correction and preserve exact original nonzero slots, verify native import and matched actual appearance. #935 and agent08 still own web integration/visual acceptance; no duplicate work. Godot, browser, device, Node CLI, current skinned visual, public deployment not run. 
Per-commit suggestions: b4d0b59f... retain exact baseline parity and run actual locked T-45; f787a4a... canonicalize only zero-weight padding in original exporter after owner approval, never change active weights; this report: use existing integration gate, no speculative new animation additions until actual playback.

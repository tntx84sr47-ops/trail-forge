# M3.8 tranche 24 — executed Node preflight and native readback probe
Parent #916 at 301cec1b27a3f8206667e910a4afedcdd3182ec7. Existing QA A/E/F own independent exporter validation, import, and matched capture. This is an ART-specific readback test, not a replacement QA framework. No hot files, godot/**, main, deployment or runtime changes.

## Actual execution
Linux Node v22.16.0, normal ES module loading, node:assert/strict and node:crypto; no V8 import adapters. Three existing files reconstructed in local scratch and verified using git hash-object against exact repository blobs; the new fixture was also checked against its committed blob. Ran node water-native-preflight.test.mjs, exit 0, 12,353 assertions. Synthetic fixtures exercise UINT16 and UINT32 index conversion, unchanged source document, depth/flow and normalized masks, 11 malformed document variants, 3,072 bounded CPU wave samples and shader source gate checks. Generated mobile/balanced/high shader Git blob SHA values match all three existing files. This is real Node execution, not actual GPU shader parity, not full canonical pipeline execution or official glTF validation. See water-native-preflight-evidence.json.

## Native test supplied, not executed
native/water_native_preflight.gd exercises the existing adapter on a provenance-bearing staged JSON payload. Reads back ArrayMesh position, normal, UV2, custom RGBA8 bytes and indices. Loads each shader, checks default-disabled parameters and restores the original material override. Reports JSON and nonzero exit on failed checks. CPU-side resource readback only, no render viewport, no claim of shader compilation. Godot is not installed in the execution container; no native run, screenshots or device metrics.
Godot 4.5 Mesh documentation confirms the custom format/array API: https://docs.godotengine.org/en/4.5/classes/class_mesh.html ; shader vertex inputs: https://docs.godotengine.org/ru/4.5/tutorials/shaders/shader_reference/spatial_shader.html .

## Reproduction
Run from the ART branch:
```sh
node data/art-qa/m38/water-native-preflight.test.mjs
node data/art-qa/m38/export-golden-water-staging.mjs <pinned-world-root> <new-staging-dir>
node data/art-qa/m38/export-water-native-payload.mjs <staging-dir> <new-payload.json>
```
WORLD/QA may stage the adjacent native/ directory into their isolated Godot 4.5 review worktree, then:
```sh
godot --headless --path <isolated-project> --script res://<staged-native-path>/water_native_preflight.gd -- <absolute-payload.json>
```
Keep the original log and exit code. Verify the payload manifest independently before running. A successful headless result is not Metal or shader compilation evidence. Next run actual visible viewport on approved renderer/backend and record compiler logs and matched captures through existing QA F. WD-4 approval still required for native runtime integration.

## Suggestions
- P0 WORLD/QA E: execute exact readback probe; verify UV2 precision, custom byte readback, material override restore; route any failures to ART with raw engine output.
- P0 QA F/PERF: actual native rendering, same camera/weather/exposure, compatibility and Mobile/Metal backend proof; capture fallback and restore, 2/4/6 layer timing.
- P1 ART: only after evidence, fix observed compile/visual defects rather than adding unvalidated effects. LEAD append intake once and reconcile stack; no merge or deployment requested.

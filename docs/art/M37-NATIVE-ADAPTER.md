# M3.7 — Godot first native tranche (staged for WORLD)
Base reviewed: main 691737bba8f354ad70494ff9569fcdac058ac752; prior M3.7 head 73d705c. OWNERSHIP.md reserves godot/** for WORLD/LEAD. New sources are staged under data/art/native, **not imported into Godot, not merged, not installed**. No hot-file edits.
## Deliverables
- m37-light-sampler.gd: GDScript port of existing cyclic/weather/zone sampler. Linear RGB internally, directions toward source.
- m37-light-adapter.gd: explicit opt-in, one existing directional light, private Environment copy, no extra lights or passes, baseline restoration, production gate requiring actual Metal Mobile/Forward+ and acceptance/ownership. Sky material/geometry left unchanged in this first tranche. Uses nonlinear sRGB setters for light colors, relative gain anchored to current pilot noon, same existing fog pass. Fog density mapping and exposure are tuning candidates, not physical renderer equivalence. Directional rays travel along local -Z; preview uses one dominant sun/moon source, not simultaneous keys. Tone mapper, background sky and existing shadow resolution left unchanged. Shadow distance bounded by baseline. Other visual features OFF; no Frontier X activation.
- m37-native-parity.json: generated from exact pinned JavaScript sampler and manifest; 180 input vectors, 5,040 finite numeric components, covering time wrap/key boundaries, 4 weathers, three blend values and six zones. Tolerance 2e-5 proposed for float32 Godot Color/Vector3. Reference generation succeeded; GDScript parity NOT executed.
- test_m37_native.gd: headless candidate harness checks parity, actual node property changes, direction sign, invalid inputs and restoration. Not executed; Godot unavailable here.
- m37_capture.gd: isolated SceneTree runner loads the real exported pilot world using existing TfWorld, one environment/key and the WD fixed camera spot. Saves before.png, after.png, restored.png and report.json; actual renderer mismatch exits 3, headless exits 2. No gameplay hero in this environment-only capture; no benchmark. Not executed, no native screenshots yet.

## WORLD installation (review branch only)
From repository root after merging/copying the M3.7 staged assets into a private Godot worktree:
```sh
cp data/art/native/m37-light-{sampler,adapter}.gd godot/scripts/
cp data/art/native/{test_m37_native,m37_capture}.gd godot/tests/
cp data/art/native/m37-native-parity.json godot/tests/
cp data/art/cinematic-lighting-v1.json godot/data/
godot --headless --path godot --import
godot --headless --path godot --script res://tests/test_m37_native.gd
godot --path godot --rendering-method mobile --rendering-driver metal --script res://tests/m37_capture.gd -- --expect_method=mobile --expect_driver=metal --spot=forest --zone=forest --hour=17 --weather=clear --out=user://m37-forest
```
Repeat camp/village/forest, 06:30, 13:00, 17:00, 20:00 and rain. Compare same camera/world/viewport; original production lighting is static, so this is baseline vs authored lighting, not identical native time-of-day implementations. Run restore capture to detect leaks; visual equality needs inspection, no byte equality claimed. Use separate output directories per condition. Capture runner is not a replacement for TfBench. On iOS export WORLD must expose approved QA entrypoint; do not assume desktop CLI works on phone.
## Acceptance and safety
Native parsing/import/headless test, renderer capture and independent parity tolerance check first. Then calibrate against grey card, actual portable PBR and real sky; validate transition through day/night and restore on error, scene exit, device loss. Production host must call restore before releasing ownership, never run competing lighting writer or let untrusted inputs grant admission. Existing test gates are host-owned; preview flag is only for isolated QA runner, never in normal play. No platform support inferred from configuration; current project defaults Compatibility outside feature-tag overrides. Real Metal device WD-4/M3.8 still pending. Use existing TfBench for single-view performance after visual check; capture runner doesn't measure frame stats or thermal. No production hook requested until WORLD accepts and tests the standalone candidate.
Sources: Godot 4.5 Environment, Light3D, Color and RenderingServer class reference. https://docs.godotengine.org/en/4.5/classes/class_environment.html ; https://docs.godotengine.org/en/4.5/classes/class_light3d.html ; https://docs.godotengine.org/en/4.5/classes/class_color.html ; https://docs.godotengine.org/en/4.5/classes/class_renderingserver.html .
Suggestions: P0 WORLD copy/parse and run parity+restore tests; P0 QA collect three actual captures per condition on Mac Metal; P1 ART calibrate native sky/exposure/ambient against grey card and PBR before adding effects; P1 WORLD use approved iOS QA entrypoint and existing benchmark for device acceptance. LEAD intake. HOOKS: none; no deployment.

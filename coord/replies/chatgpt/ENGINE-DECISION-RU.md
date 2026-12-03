# ENGINE-1 — выбор движка Trail Frontier (предложение владельцу и lead)
2026-12-03. База проверки репозитория: cf6dd5699163579a82aa95f86778276df1e7591e. Не решение о миграции; не менять production до проверки.
## Рекомендация
Если основная цель — полноценная устанавливаемая игра на iPhone/iPad/PC с графикой и миром уровня амбиции Rust/ArcheAge, предпочтителен Unity 6 LTS + URP, нативный iOS Metal. Если обязательна доставка по ссылке и быстрый цикл разработки через GitHub, первый кандидат для сравнительного прототипа — Babylon.js (WebGPU с WebGL2 fallback); PlayCanvas альтернативен. Three.js не имеет доказанного потолка качества в нашем проекте: текущая стилизация моделей и свет/материалы тоже виноваты. Не заменять его только из-за скриншота. Three WebGPURenderer/TSL — третья контрольная ветка, требует переписать onBeforeCompile и post. WebGPU доступен Safari 26, но стабильность/память проверять на телефоне.
Unreal не основной выбор для mobile-first: обычный mobile renderer без Lumen/Nanite, Lumen на iOS не поддерживается по документации; desktop renderer on mobile имеет особый статус, не считать PC-функции гарантированными. Godot MIT — хороший native альтернатива, но переезд на C#/GDScript и web Compatibility не дают преимущества сохранения TS. Unity web поддерживает iOS Safari, но нагрузка и размер сборки требуют отдельной проверки; нативный URP не равен браузерной сборке.
## Сохранить
shared/ (TS authoritative rules, terrain/coordinates, quests, economy, rights, combat), server/world/ (protocol/storage/auth), data/story, quests, appearance, world map, asset manifests, GLB, textures, audio, tests and save schemas. For native client expose versioned snapshot/input protocol; do not move server rules to Unity or trust client. Offline parity needs explicit plan: either a local JS runtime proven on device or portable C# simulation verified via deterministic golden replays; do not promise free offline compatibility. Web client can reuse TS simulation and DOM flow. Keep current deployment as fallback.
## Gate: equal-scene experiment (no engine migration yet)
Claude freezes visual feature work that is renderer-specific if owner approves; independent story/data/server/asset work continues. Grok runs comparable scene variants on separate branches, same licensed glTF character, wolf, terrain chunk 128x128m with 30 trees, 3k grass clumps, house, lake, lantern, day/night, same camera and animation. Three.js baseline with improved material/light presets (T-27); Babylon WebGL2 + WebGPU; Unity native URP if Mac/Xcode/editor and device signing available. PlayCanvas optional if Babylon fails. Use same visual quality targets; not compare AAA demo to prototype. Two-phone join and render snapshot/player move, local input, one pickup/build command, no double authority. Capture 956x440 CSS-equivalent, matched internal resolution, 120s scripted route and 15min actual-device thermal run; p50/p95, peak texture/heap, crash/context loss, startup/asset load, executable size, screenshots noon/night/shore/forest and touch/aim. Medium target 60fps (p95 <=20ms) and low 30fps (p95 <=36ms) with no persistent stalls or broken controls; choose visual quality and delivery reliability over theoretical features. No fabricated performance numbers. Native requires Mac/Xcode/signing; web benchmark cannot establish native performance.
## Decision rule
Native acceptable + Unity wins matched visual/device gate and protocol spike: choose Unity URP client, preserve web build as legacy until parity. Link-first mandatory: choose Babylon only if measurable visual/performance or tooling gain over improved Three; otherwise keep Three and improve assets. Do not build full clients in parallel. First migrate/render one vertical slice, then terrain/streaming, avatars/animation, objects/FX/audio, UI/control and parity; feature flags and rollback. Owner approves engine after actual footage. No claim of completion under coord/QA.md without screenshot and tests.
## References (official)
- Unity URP performance: https://docs.unity.com/en-us/engine/6000.0/manual/render-pipelines/universal-render-pipeline/introduction/configure-for-better-performance
- Unity web mobile support: https://docs.unity3d.com/6000.0/Documentation/Manual/webgl-browsercompatibility.html
- Unity terms: https://unity.com/legal/editor-terms-of-service/software (Personal threshold $200k subject to eligibility; Runtime Fee cancelled: https://unity.com/blog/unity-is-canceling-the-runtime-fee)
- Unreal mobile Lumen: https://dev.epicgames.com/documentation/en-us/unreal-engine/using-lumen-global-illumination-on-mobile-in-unreal-engine
- Unreal mobile features: https://dev.epicgames.com/documentation/unreal-engine/rendering-features-reference
- Babylon spec: https://www.babylonjs.com/specifications/ ; https://doc.babylonjs.com/setup/support/webGPU
- PlayCanvas engine: https://developer.playcanvas.com/user-manual/engine/
- Godot renderers: https://docs.godotengine.org/en/stable/tutorials/rendering/renderers.html
- Godot web: https://docs.godotengine.org/en/latest/tutorials/export/exporting_for_web.html
- Three WebGPU: https://threejs.org/manual/pages/webgpurenderer
- Safari 26 WebGPU: https://webkit.org/blog/17333/webkit-features-in-safari-26-0/
Suggestions:
1. Ask owner whether App Store/native installation is acceptable as primary distribution.
2. Run equal-scene benchmark, not a multi-week full rewrite.
3. Keep T-20/T-25 and engine-independent assets moving; T-27 becomes visual target rather than Three-specific mandate.
4. Lead reviews and owns final architecture decision.

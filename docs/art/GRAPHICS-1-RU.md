# GRAPHICS-1 / T-27 — Trail Frontier: направление визуального развития
Статус: **проект для реализации Grok / ревью Claude**, не выполненный рендер-патч. База `81a71b46123f590d885f50430f9cb7d034b9ff37`. Параметры в data/graphics-direction.json — предлагаемые стартовые бюджеты, не измеренный FPS. Цель владельца: не игрушечная графика, а материальный, обжитой мир уровня эстетического направления Rust / ArcheAge, с собственным стилем и семейной читаемостью. Не копировать ассеты, персонажей, интерфейс или логотипы этих игр.

## 1. Что именно должно измениться
Три опоры: природный масштаб и правдоподобные поверхности (Rust); дальние планы, архитектурные силуэты, живые люди и цветовой ритм (ArcheAge); собственная лунная мифология (Тропа). Реализм прежде всего в пропорциях, объёме, фактуре, контактных тенях, плотности и разнообразии мира. Не пытаться получить его усилением bloom, насыщенности или количеством случайных объектов.

Одна композиция на кадр: передний план — трава/камень/перила с ясным масштабом; средний — человек, работа, тропа, узнаваемый дом; дальний — горный хребет, маяк, силуэт леса. Цвет не означает опасность сам по себе: Хмарь имеет отдельный фиолетовый визуальный язык; тёплый фонарь — ориентир. Днём естественная нейтральная зелень, сумерки медно-синие, ночь читаемая без пурпурного фильтра на лицах. Семейный мир не становится хоррором. Не рисовать текст поверх центра прицела.

## 2. Аудит существующего кода (main на указанной базе)
- main.ts уже использует ACESFilmic, SRGBColorSpace, EffectComposer + SSAOPass + UnrealBloomPass + OutputPass; composer отключён для mobile/Android/iPhone/iPad, software и bench: документирован риск чёрного кадра. НЕ включать глобально. Сначала direct-render и тест offscreen, затем opt-in.
- sky.ts: солнце 0.4 + 2.15*day, hemisphere 0.28 + 0.55*day + 0.3*night, ambient 0.28+, дополнительный fill 0.32+. Вместе это заполняет тени; grade и экспозиция 1.12–1.2 ещё поднимают картинку. Предложение: сократить постоянный fill, не уничтожить ночную читаемость.
- Тени: PCFShadowMap 2048², область 56 м, radius 4.5 в atmosphere. DrawGovernor снимает тени при >146 calls в direct path и не восстанавливает до смены tier. Это может превращать объём в плоский кадр. Сначала сокращать число casters и стоимость, затем отключать тени. Стабилизировать объём теней привязкой к texel grid.
- terrain.ts: единая плоскость 1600 м, high 180 сегментов (~8.9 м на ребро), slope только по X, splat из вершин, 6 прямых троп от лагеря. T-25/T-26 требуют 2 км и граф дорог. Не заменять координаты самостоятельно. Согласовать 64-м чанки с T-26, использовать производную X и Z, детальные близкие вершины, швы без трещин.
- glb-forest.ts: при объединении моделей удаляются UV, цвет листвы поднимается ×1.9, всего несколько видов. Инстансинг хорош, но фактура коры исчезает, а объём листьев заменяется цветом. Сделать атлас коры/листвы, сохранить UV; убрать глобальное усиление после сравнения.
- main.ts: герой createHeroAdult, Jacqueline/Adam stylized/compact, GLB rig доступен, но не автоматически выбран. Нужны настоящие силуэты, одежда, суставы, анатомия и анимация; не повышать количество сегментов старых сфер как замену новой модели.
- terrain.ts createWater уже умеет depth colour, Fresnel, waves, foam и sky reflection. Дополнять существующий shader, не заводить второе озеро.
- loader.ts уже поддерживает KTX2 с WebP/JPG fallback, приоритеты core/near/far. Паковать карты материала, а не грузить четыре JPEG для каждого кустика.

## 3. Конкретный порядок реализации
### GFX-A — контрольный вертикальный срез
В одной ветке, без изменения симуляции: лагерь, озеро, лесная дорога, один фасад дома, лицо взрослого. Зафиксировать seed, час, погоду, камеру и одинаковое разрешение. Получить BEFORE/AFTER на каждом, не утверждать результат по лабораторной сетке. На первом шаге не заменять весь мир.

### GFX-B — свет, тени, воздух
Подключить presets через существующий profileFor, отдельно управлять тремя бюджетами: screen DPR, shadow casters, post. Начать с direct path на всех tier. День: intensity sun 2.35, hemisphere .52, ambient .10, fill .12, ACES exposure 1.0. Вечер: цвет солнца теплее, яркость ниже, sky fill холоднее; ночь: отдельная moon/key, multiplier 1.25, источник рядом с фонарём не выжигает лицо. Сохранить текущую кривую timeGrade и согласовать замены, иначе двойное экспонирование. Цвет тумана берётся из sky palette; коэффициент 0.0014 clear, 0.0025 rain, 0.0045 storm — менять плавно, не прибивать горизонты серым. Не использовать CSS grade, если тот же эффект уже применён в ACES/post. Не трогать DOM HUD.

Shadow span 48m medium/72m high; 1024/2048, шаг 4.7/3.5 cm. На каждом перемещении камеры snap центра к шагу по light-space X/Y, не по world X/Z. Только ближайшие главные деревья, здания, игроки/звери в радиусе 45m. Статическое окружение повторно не рисовать при неподвижной камере/солнце, но движение/ветер/игроки требуют обновления. Contact/blob остаётся на low и при failover; на medium его opacity уменьшается под прямой тенью. При смене shadowMap type/material — единожды, не в frame loop.

### GFX-C — terrain/materials
Near ring: шаг геометрии 1m (до 64m), mid 2m (64–192m), far 4–8m; CPU heightAt один и тот же, швы stitch/skirt. Не менять shared/terrain.ts отдельно от T-26; земля у ног и коллизии обязаны совпасть.
Слои grass/dirt/rock/sand: макроцвет в 8–32m масштабе, микротекстура 0.8–2.0m, triplanar для крутой скалы. Маски дорог по ближайшим сегментам графа T-25, чанковая маска/текстура вместо глобального массива 59 сегментов. Трёхслойный край тропы: колея, плотная земля, трава. Шум фиксирован в world space, не дрожит при ходьбе. Камни и мокрый берег имеют отличную roughness, не блестят как пластик. Использовать OR(M) packed channels R=AO, G=roughness, B=metalness; sRGB только для albedo/emissive. Normal/ORM — linear/NoColorSpace. Мипы и anisotropy 4 по умолчанию; KTX2 fallback проверять. Референс: не одна коричневая текстура на всех подземных модулях: камень, дерево, мокрый шов, налёт, металл; вариации в атласе, 0 лишних draws для каждого модуля.

GLSL-эскиз для terrain.ts (вставлять в существующий onBeforeCompile, не добавлять второй fog hook):
```glsl
vec3 tfWeights(vec3 n, float wetness, float road, float shore, float macroK) {
  float steep = 1.0 - clamp(n.y, 0.0, 1.0);
  float rockW = smoothstep(0.22, 0.56, steep) * (1.0-road);
  float sandW = clamp(shore,0.0,1.0) * (1.0-rockW);
  float dirtW = clamp(road + 0.10*macroK,0.0,1.0) * (1.0-rockW) * (1.0-sandW);
  return vec3(rockW,sandW,dirtW);
}
// grassW = max(0.,1.-sum); renormalize all 4 weights.
// wetness is a separate material response, NOT a biome selector.
float tfWetRoughness(float dryR, float wetK) {
  return mix(dryR, max(0.30,dryR*0.56), clamp(wetK,0.,1.));
}
```
Compute slope from normalized world normal or central differences in both axes. If a normal-map shader patch blends tangent-space normals across projections, renormalize and transform each projection consistently; do not blend raw RGB. Cache program key by variant and chain existing height fog/wind callbacks. Avoid GLSL reserved identifiers (patch, sample, input, output, filter).

### GFX-D — vegetation and rocks
Deterministic scatter per 64m chunk and biome, seed hash(chunk,species,slot). Low 1.5, medium 3, high 5 grass clumps/m² only within near grass range; sparse beyond. Clump = 2–3 crossed tapered leaves, vertex bend, no translucent overdraw; cutout atlas alphaTest .45–.55, optional dither at LOD transition. No grass in water, interiors, paths, collision zones. Tree clusters rather than uniform circles: 5–9 trees with clearing, age variants; trunks with roots and bark, crown with layered leaves and branching. Maintain silhouettes from near meshes to impostor atlas. For near crown material, approximate leaf transmission in key light (not emissive): backlight max .12–.20, AO underneath; wind existing wind.ts. Preserve setAimTunnel, including shadow/depth variant; confirm target unobstructed and no floating shadows.

### GFX-E — water
Keep water vertex waves on high, medium normal waves, low simplified animated normal/Fresnel not solid blue. F0=0.0204, Schlick pow(1-dot(N,V),5); reflection from existing sky, absorption depth via stable water/terrain heights, shallow sand visible; foam only where depth <0.35m or at authored rapids. Suggested absorption per meter RGB (.22,.10,.055) clear lake; muddy variant (.40,.24,.19), colors calibrated in linear. Waves 0.025–0.08m lake, sea 0.10–0.30m, reduce on shallow shore. Sun glint narrow and energy-limited; no full-screen white. No planar reflection pass on phone until profiling. For rivers T-26 use polyline strip + flow direction, not 2km lake disc.

### GFX-F — people, animals, structures
Hero 18k/8.5k/2.5k tris, NPC 12k/5.5k/1.8k, wolf 7.5k/3.2k/800 as initial LOD0/1/2 limits. 1–2 shared material sets; one 1k atlas per shared body/clothing set; 512 normal/ORM if enough. Reuse rigs & animations, do not break control radius, sockets, collision, casts. Adult 7–7.5 heads, child ~5.5–6, toddler ~4–4.5, no miniature-adult anatomy; silhouette recognizable at 48px. Character looks T-13, NPC bible T-19. Face variation: jaw, eye spacing, nose, age, posture, asymmetry; not hue-swapped same head. Clothes show tailoring, wear at seams, pockets with purpose. 3D surface texture is not a portrait billboard. Walk/stop/turn/lean with weight transfer, feet stay on ground; no sliding; existing capture mechanics remain family-safe. Wolf shape: low chest, muzzle taper, shoulder/hip mass, bent hind hock and ears; raven: tapered beak, rounded neck, wing/flight silhouette; raccoon: ringed tail, dark eye mask, small rounded ears, broad hindquarters. T-11 follow-up, not generic box monsters.
Structures: modular beams with visible joints, scale planks 10–25 cm, stone block edges/weathered mortar, roof overlap, occlusion under eaves, lived-in work areas. Texture variation from atlas, not arbitrary noise. No emissive neon except magical surfaces. New asset sources must be original or verified compatible licence; record URL/licence/attribution in asset manifest. Do not copy Rust/ArcheAge art.

### GFX-G — optional post on hardware that passes
Keep existing mobile blacklist until explicit opt-in test. Allocate separate half-res AO and quarter-res bloom; prefer baked AO/contact first. AO radius .65m and max .24 darkening, bloom threshold 1.2 strength .12 radius .35; only bright lantern/sky glint, not white shirt. Render targets linear, one output transform (OutputPass). Probe render target framebuffer completeness; render deterministic color-check scene and read pixels once at init or feature toggle, compare expected channel intervals, not every frame. If exception/black/NaN/context loss: disable composer, restore render target=null, viewport and scissor, dispose invalid targets, direct render. resize: synchronize renderer, composer DPR, targets, AO dimensions, camera projection; do not double scale. Software/CI default direct but ?gfxPost=probe can exercise failure path; do not claim phone performance from SwiftShader.

## 4. Budgets and adaptation
Targets at 956x440 CSS, device DPR capped by JSON: high internal ~1625x748, medium ~1291x594, low 956x440. Medium is preferred initial on iPhone 17 Pro Max; high opt-in or auto after measured stability. 60 fps high/medium (p95 <= 20ms frame target in route benchmark); low 30 (p95 <= 36ms). These are requirements, not claims of performance. Measure 120s traversal plus 15min thermal run on device; report p50/p95, worst 1% frames, draw calls incl. shadows and post, triangles, resident texture estimate, device/OS, quality changes and context losses. Budget values in JSON cap total frame incl. passes; if 180 high conflicts with current 146 guard, keep current threshold until the new caster controller passes smoke. Distinguish GPU memory estimate from measured JS heap. Do not exceed texture resident budget by loading whole map at startup.
Sequence under load: reduce post, shadow casters/update rate, distant density, DPR (0.1 steps), only then lower tier. Leave HUD and controls responsive. Reenable gradually after 60s headroom; no 5s ping-pong. Keep saver a true low profile. Reuse geometry/material/atlas; dispose only when refcount zero. Keep aim tunnel and avatar shadows during degradation. Chunk loading ring 2 near + prefetch ring; avoid synchronous allocation on move; eviction with hysteresis.

## 5. QA gates — no Done until real-client screenshot and tests
Existing baseline: docs/shots/dungeon-textured.png (956×440, real client lab, recorded by Claude before T-27). It shows textures present on modular pieces but is NOT evidence of updated lighting or finished dungeon composition. Use ?moblab=1&dungeons=1 to reproduce. New shots required from same commit as implementation. Source here: pinned GitHub file in report. No synthetic concept picture as QA.
Capture 956×440 touch context, same seed and exact pose, screenshot before/after:
1 camp noon, 2 forest overcast, 3 shore sunset, 4 village night, 5 ridge distant landmark, 6 coast rain, 7 dungeon torch, 8 hero face/child, 9 wolf/raven/raccoon at 24px, 10 ADS/hip with grass; plus 48px character thumbnails and loading UI. Include frame metrics JSON and shader console log. Verify screenshots not blank/missing mesh (color variance and known landmarks; then human review). Pixel comparison needs thresholds only for same seed/time and same tier. Device screenshots separate from SwiftShader.
Acceptance: no flat plastic face, no uniformly saturated green foliage, no hard UV seams/checkerboards, no tree floating, no path through water, no missing fur or body parts, no black frames, no HUD shifts. Night route and character distinguishable on phone. Camera and collisions unchanged. Unit tests profile monotonicity, finite colors, terrain weights sum=1, deterministic scatter, LOD boundaries/hysteresis, fallback, resize; run tsc, vitest, e2e smoke aim, gather/drop/pickup, craft/build/capture, quest toast, two-player join. Keep docs/shots paths in handoff. Baseline shot alone does not satisfy T-29.

## 6. Handoff split
Grok: GFX-A/B first, then C/D/E; Claude: T-26 terrain anchor contract + shadow/perf gate + QA; ChatGPT: T-13/T-19 assets, T-11 animal silhouette art, material palette and feedback from real screenshots. Do not merge unreviewed parameter file as runtime configuration.
Suggestions:
- Compare A/B neutral daylight before adding any post; if flat, correct lighting/materials first.
- Prioritize one rich 30–60m scene and prove 60fps on the actual phone; only then expand.
- Preserve family readability and aim while upgrading art.
- Request real client before/after from Grok and review in the shared folder; no paper completion.

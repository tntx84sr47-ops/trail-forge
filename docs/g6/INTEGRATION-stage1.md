# G6 Stage 1 — точечная интеграция (не применяется автоматически)

Проверенная удалённая база: `tntx84sr47-ops/trail-forge`, `main` commit `1a0fbccd41777193c86161b88fac8a5e1779f0df`. Это не подтверждение локальной ветки G5-ART/O1. На этом SHA `client/src/mobs/dungeon-view.ts` и `client/src/fx/world-emitters.ts` возвращали 404; соответствующие контракты взяты из переданных G4/G5 пакетов. Никаких изменений в GitHub не сделано. Не копировать старые G4/G5 файлы поверх принятой игры.

## 1. Добавляемые файлы

Скопировать только `client/src/g6/{region-model,region-view,region-lab}.ts`, `client/public/assets/painted/g6/region-atlas.png`, `tests/g6-region.test.ts`, `docs/g6/*`. `tools` и `previews` не нужны runtime. `region-model` чистый TS, `region-view` только view, `region-lab` только параметр. В манифест загрузки добавить ленивую ссылку при необходимости, не preload атлас.

## 2. Main — адаптер жизненного цикла

Рядом с `const scene = new THREE.Scene(); const sky = createSky(scene);` (261–262 проверенного SHA) добавить **объявления** после создания `water` (строка 266):

```ts
let regionView: import('./g6/region-view').RegionView | undefined;
let regionModule: typeof import('./g6/region-view') | undefined;
let regionPromise: Promise<typeof import('./g6/region-view')> | undefined;
let regionLabDispose: (() => void) | undefined;
const ensureRegionView = async () => {
  if (!regionPromise) regionPromise = import('./g6/region-view').catch(e => { regionPromise = undefined; throw e; });
  const m = await regionPromise;
  regionModule = m;
  if (!regionView) regionView = new m.RegionView({
    scene, sun: sky.sun, hemi: sky.hemi, skyUniforms: sky.uniforms,
    heightAt: (x,z) => game.heightAt(x,z),
    waterLevel: () => game.waterLevel, waterRoot: () => water,
  });
  return m;
};
```

`regionModule` не нужен, если вызывающая сторона хранит возвращённый модуль; не оставлять неиспользуемую переменную при `noUnusedLocals`. Не делать глобального eager import рендера. Никакого вызова ensure в обычной игре до наличия реальной привязки региона. О1 вызывает `await ensureRegionView()` при первом входе в мир с сюжетными регионами, затем передаёт **существующие** координаты из канона:

```ts
const m = await ensureRegionView();
m.regionModel.configure(game.state.mapId, authoritativeVisualBounds);
// authoritativeVisualBounds: RegionBounds[]; id, mapId, x,z,radius, lanternX,lanternZ.
for (const s of authoritativeRegionStates) m.setRegionState(s.id,s.state,s.progress);
regionView?.setSurfaces(authoredWallDecalPlacements);
```

`authoritativeVisualBounds`, `authoritativeRegionStates`, `authoredWallDecalPlacements` — имена примеров для передаваемых O1 данных, **не переменные, объявленные здесь**. Реальные состояния и границы не создавать в view. В текущем API границы мягкие круговые, для произвольных полигонов O1 должен передать подходящую геометрию/согласовать расширение. При загрузке другого сохранения `regionModel.reset()` до configure. При смене карты configure заново и передать состояния; очищение текущей карты не изменяет другую. При выходе из мира `regionLabDispose?.(); regionView?.dispose(); regionView=undefined; regionModule?.regionModel.reset();` (либо использовать сохранённый модуль). Не делать визуальный прогресс источником квестовых событий.

`setRegionState(regionId, 'murk'|'clearing'|'clear', progress)` — идентификаторы G5: `crossroads,lake,forest,meadow,ridge,lighthouse,heart`. Прогресс `0..1`, любое конечное число зажимается. Обычный вызов с progress — строго управляемый внешней системой, никаких самостоятельных completion events. В lab `clearing` без progress — демонстрационное 18 секунд; визуальный clock ограничивает большие dt, фон не догоняет сюжет. Частичное очищение Ила — `setRegionState('lake','clearing',p)` и остановить p на заданной величине; состояние `'clear'` только при полной очистке. Если глава требует геометрически иной формы волны, передать другой визуальный центр через configure, не менять квестовую логику.

**Кадр**: вокруг существующего блока строк 1301–1302:

```ts
// AFTER sky.update, weather.update, настройка scene.fog, camera, BEFORE render
regionView?.beginFrame({ x:p.position.x, z:p.position.z, dt,
  previousCalls:renderer.info.render.calls,
  low:game.state.batterySaver || game.state.quality==='low',
  night:game.state.timeOfDay<.22 || game.state.timeOfDay>.78,
});
try {
  if (useComposer && composer) composer.render();
  else renderer.render(scene, camRig.camera);
} finally { regionView?.endFrame(); }
```

Это не заменяет `sky.ts`, `atmosphere.ts`, `terrain.ts` и не меняет ветвление compositor. `endFrame` восстанавливает все временные изменения fog/sky/light/water, чтобы не накапливалась окраска и другие регионы не наследовали её. Оригинальный `bench?.sample` остаётся после блока. Не использовать поверх второго независимого постпроцессора Хмари без проверки.

**Lab**: перед `requestAnimationFrame(frame)` на 1389 (после полного setup игры):

```ts
if (new URLSearchParams(location.search).get('regionlab') === '1') {
  void ensureRegionView().then(async () => {
    const { mountRegionLab } = await import('./g6/region-lab');
    if(regionView) regionLabDispose = mountRegionLab(regionView,
      () => ({x:game.state.player.position.x,z:game.state.player.position.z,mapId:game.state.mapId}),
      () => renderer.info.render.calls);
  }).catch(e=>console.warn('G6 region lab',e));
}
```

Лаборатория подставляет демонстрационную область вокруг игрока, не сохраняет изменения. Выбор 7 регионов, murk/clear, progress slider, 18 s, перецентровка, цифры слоёв. Сцену основной игры не останавливает. Тестировать без `?audiolab=1`. Не включать lab обычному игроку. Если O1 подаёт authoritative snapshots каждый кадр, подавить их только на время dev lab, затем восстановить.

## 3. Audio — НЕ менять банки / исходные тембры

В `client/src/audio/ambience.ts` добавить `import { regionNatureGain } from '../g6/region-model';` (чистый singleton, не тянет three.js/атлас). В `sync(args:World)` (проверенный SHA, строка 37) существующее вычисление `const v=k==='wind'?...` **заключить в скобки и умножить на `regionNatureGain(k)`**. Сохранить всю исходную формулу, dawn/dusk, setWildlifeBed, setTargetAtTime, sparse frogs. Вне региона gain ровно 1; Хмарь снижает wildlife до 4%, воду до 50%, ветер/дождь остаются. Музыка, шаги, эффекты, master, mute, лимитер и бюджеты голосов не меняются. Не вызывать второй AudioContext. `beginFrame` обновляет локальный sample; синхронизация ambience может отставать на существующий интервал .25s и её штатное сглаживание. При dispose/reset мира сбрасывать `setRegionAudioSample(0)`.

## 4. G4 и существующая фауна — подключить без создания животных

Если G4 `WorldEmitters` уже интегрирован: передавать `useG4Butterflies:true` в конструктор view **только** после реальной проверки, что `gpu.emit('butterfly',...)` работает. В G4 world-emitter обернуть только ambient branch условием `regionModel.sample(x,z).murk < .6` или плавно умножать число декоративных emission на `1-sample.murk`; сбор, огонь, дым, пыль не трогать. В очищенном регионе брать 1–3 бабочки/пыльцы из существующего пула, не создавать отдельные draw calls. Никаких вторых GPU-pools. Базовый fallback рисует маленькие атласные бабочки и птиц, если G4 недоступен. `onWildlifeVisual(id,clear,wave)` — необязательный callback при изменении ступени 5%, может передать интенсивность в существующий вид возвращающихся зверей. Не выполнять spawn, command, сохранение, изменение wildlife population. Авторитетный O1 спавн после восстановления остаётся внешним; реальный spawn-визуал на существующем риге требует этого подключения и не утверждается сделанным.

## 5. Декали на постройках / вода / бюджеты

`setSurfaces([{id,x,y,z,width,height,rx,ry,rz}])` — координаты **плоскостей на поверхности** существующих объектов, с небольшим смещением наружу; max 24 ближайших стеновых декали, общий cap 56. Не угадывать положение стены по origin постройки. Использовать W1 surface anchors из принятого репозитория. Без них работают только ground decals на пологом сухом грунте. Вода использует уже существующий `water-surface` ShaderMaterial `uShallow/uDeep`, только временный tint; при очистке возвращает оригинальную прозрачность/цвет, не создаёт новый водоём и не меняет физику. Глобальные свет/туман/цвет воды следуют **позиции наблюдателя**, а растительность/декали — локальной волне. Глобальная окраска — осознанная дешёвая аппроксимация, не spatial volumetrics. Не пытаться заставить туман очищаться попиксельно всей сцены без дополнительного shader-прохода.

Слой состоит из двух instanced planes batches с `forceSinglePass=true`, 56+96 экземпляров, максимум 304 tris. Не бросает тени. Нет point lights. Если предыдущая сцена близка к 145 calls, число дополнительных слоёв уменьшается; Low максимум один. Это **оценка**, а не гарантия всей сцены ≤150, особенно если base превышает 150 сам. Не измерялся compositor/драйвер iPhone. При нулевом draw headroom остаются только palette/fog/audio.

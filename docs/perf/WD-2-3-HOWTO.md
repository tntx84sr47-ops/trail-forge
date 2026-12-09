# WD-2 / WD-3 — Godot на настоящем iPhone и Mac (инструкция для Виктора)

Цель: те же **три сцены, та же камера, те же цифры**, что и у веб-замера WD-1 (docs/perf/WD-1-HOWTO.md), но в Godot — на Mac (Metal) и на iPhone (Metal и Compatibility). Один общий контракт: `shared/world/bench-contract.ts` (мир v1 seed 42, сцены camp / village / forest по 120 с, один полный круг камеры на сцену, 60° обзора). Таблицу результатов заполняем в `docs/perf/DEVICE-2026-12.md`, раздел «Matched rows». **Считаются только ряды с настоящих устройств.**

Займёт около 1–1,5 часа (Mac ~30 мин, iPhone ~45 мин с первой настройкой Xcode).

## Что нужно
- Mac с Apple Silicon (M2), macOS 14+, **Xcode** (бесплатно из App Store), вход в Xcode своим Apple ID (бесплатного аккаунта хватает).
- **Godot 4.5** (MIT, бесплатно): godotengine.org → Download → macOS. Положить `Godot.app` в «Программы».
- Репозиторий на Mac (`git clone`), кабель для iPhone.
- В Godot один раз: Editor → Manage Export Templates → **Download and Install** (шаблоны экспорта 4.5).

## A. Mac (WD-3), ~30 минут
Самый быстрый путь — запуск проекта прямо движком Godot, по одной команде на рендерер (Терминал, из папки репозитория):

```bash
/Applications/Godot.app/Contents/MacOS/Godot --path godot --rendering-method mobile --rendering-driver metal -- --bench=1 --expect=mobile/metal
```

```bash
/Applications/Godot.app/Contents/MacOS/Godot --path godot --rendering-method forward_plus --rendering-driver metal -- --bench=1 --expect=forward_plus/metal
```

```bash
/Applications/Godot.app/Contents/MacOS/Godot --path godot --rendering-method gl_compatibility --rendering-driver opengl3 -- --bench=1 --expect=gl_compatibility/opengl3
```

Каждая идёт ~7 минут (разогрев + 3 сцены × 2 мин), окно не трогать. В конце в Терминале строки `| … |` и `TF_BENCH {…}`; тот же отчёт сохраняется в файл (путь в поле `file`). Скопировать строки в таблицу.

Установленная сборка (как просил план): Godot → Project → Export → **macOS** → Export Project → zip → распаковать → запускать так же, только вместо `/Applications/Godot.app/Contents/MacOS/Godot --path godot` — программа внутри приложения: `TrailFrontier.app/Contents/MacOS/*` (там один файл). Первый запуск: правый клик по приложению → Открыть (подпись «ad-hoc», без нотарификации).

**Нагрев:** после трёх прогонов — длинный: добавить `--stress=30` (30 минут по кругу), и если стабильно — `--stress=60`. Строки «stress loop N» показывают, падает ли FPS со временем.

## B. iPhone (WD-2), ~45 минут
Два приложения-замера: **Mobile (Metal)** и **Compatibility**. Замер стартует сам при запуске, в конце — таблица и кнопка **Copy report**.

1. Godot → открыть `godot/project.godot` → Project → Export → выбрать **iOS bench Mobile (Metal)**.
2. Поле **App Store Team ID**: ваш Team ID (Xcode → Settings → Accounts → ваш Apple ID → Personal Team). **Не коммитить** этот файл с вашим ID: после экспорта `git checkout -- godot/export_presets.cfg`.
3. Export Project → выбрать пустую папку (получится проект Xcode) → открыть `.xcodeproj` в Xcode.
4. В Xcode: вверху выбрать свой iPhone (по кабелю) → вкладка Signing & Capabilities → Team = Personal Team → ▶ Run.
5. На iPhone первый раз: Настройки → Основные → VPN и управление устройством → доверять разработчику → снова Run.
6. Подготовка как в WD-1: без энергосбережения, яркость 50 %, без чехла, не на зарядке, горизонтально, **не трогать ~7 минут**.
7. В конце нажать **Copy report** → вставить в Заметки/Сообщения → прислать (или вставить в таблицу).
8. Повторить сразу же (телефон уже тёплый): так видно троттлинг.
9. То же для **iOS bench Compatibility**.

**Память и нагрев на iPhone:** во время прогона в Xcode → Debug navigator (⌘7) → **Memory** (записать пик) и **Energy Impact**; ощущение нагрева записать словами. В Godot нет API температуры, поэтому в колонке Thermal стоит «n/a» — заполняем вручную.

## C. Необязательно: Golden Scene (M1d)
Основной замер — пункты A и B (сцены camp / village / forest мира v1, они зафиксированы). Если останется время, тот же замер на будущей «золотой» сцене (окно 500 × 500 м мира v2: лагерь, брод, Лейксайд с рынком и конюшней):
- Mac, Godot: к любой команде из пункта A добавить `--golden` после `--`, например:

```bash
/Applications/Godot.app/Contents/MacOS/Godot --path godot --rendering-method mobile --rendering-driver metal -- --golden --bench=1 --expect=mobile/metal
```

- Веб (iPhone Safari, Mac Safari/Chrome): та же ссылка, что в WD-1, плюс `&golden=1`, например `…/game/?bench=1&golden=1&secs=120&tier=high`.

Сцены в отчёте называются `golden-camp`, `golden-river`, `golden-market`. Ваше семейное сохранение такой запуск не трогает.

## Если красная надпись FALLBACK
Значит запросили один рендерер, а запустился другой (например, Metal недоступен и Godot ушёл в OpenGL). **Это тоже результат**: так и пишем в таблицу. В командной строке Mac такой прогон заканчивается кодом 3.

## Как читать
Колонки matched-ряда одинаковые у веба и у Godot: устройство | runtime | backend (что реально рисовало) | сборка | качество | сцена | секунд | внутреннее разрешение | средний FPS | p50 / p95 / p99 мс кадра | 1% low (= 1000 / p99) | кадров > 33 мс | FPS первой → последней трети | вызовы | треугольники | текстуры MB | память MB | нагрев | заметка.
- **Цель** (как в WD-1): средний ≥ 55 FPS, 1% low ≥ 40, почти нет кадров > 33 мс, нет падения к концу сцены.
- Сравнивать только **одинаковое**: то же устройство, то же разрешение, та же сцена. Godot-пилот сейчас беднее по картинке (дома — коробки, нет NPC и причалов), поэтому его FPS — потолок движка на этой карте, а не «Godot быстрее»; это записываем в заметке и в выводе WD-4.

## Честность
- В облаке (программная графика) Godot даёт ~2–3 FPS: это проверка записи, **не устройство**.
- Ни одной цифры с Mac/iPhone в репозитории нет, пока вы их не прислали.

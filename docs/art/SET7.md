# Набор 7 (третий ИИ) — что где лежит и как оценено

Все файлы в `client/public/assets/` (только прозрачные версии; зелёные оригиналы не храним).

| Папка | Что | Оценка |
|---|---|---|
| `painted/buildings/*.png` (384 px) | 24 постройки + 8 версий `_wip` (каркас): tent_small/big, cabin_log/big, workbench_1/2, furnace, campfire_ring, well, fence_section/gate, chest_wood, storage_crate, door_wood/lock, farm_plot_dry/planted, drying_rack, water_barrel, lantern_post, dock_pier, boat_rowing, market_stall, wagon_cart | отлично, чистые края; годятся как картинки в меню стройки/крафта и как референс моделей |
| `fx/*.png` (1536×256, 6 кадров по 256) | 18 лент эффектов: craft_sparks, craft_golden_burst, campfire_flame/smoke, footstep_dust, water_splash, leaves_chop, wood_chips, stone_chips, fireflies, rain_drops, level_up_ring, heal_pulse, dart_hit, net_throw, lasso_swirl, capture_success, scare_lines | годно для частиц (рисованные, проще по стилю); огонь плоский — для костра лучше 3D-частицы |
| `sky/sky_{dawn,day,sunset,night,storm}.jpg` (2048×512, бесшовные по горизонтали) | панорамы неба | хорошо; для купола неба/фона |
| `sky/cloud_01..08.png`, `sky/water_{light,dark}.jpg` | облака (обрезаны по контуру), плитка воды 512 | облака хорошие; вода: виден ромбовидный повтор, лучше шейдер с нормалями |
| `screens/*.jpg` (1920×1080) | loading_lake_sunset / camp_night / forest_dawn, title_background, menu_background | хорошо; свободное место для названия сверху слева есть не везде |
| `painted/sprites2/*.png` (≤256) | 30 растений/деревьев-вариантов | СЛАБО: апскейл из маленького листа, пикселизация. Брать только как дальний декор; основной набор — `painted/sprites/` (набор 3). Просить перерисовать в нативном разрешении |
| `ui2/*.png` | 67 элементов UI (слоты, табы, кнопки с состояниями _pressed/_disabled, рамки полос, заливки, тумблеры, джойстик, окна) | годно, но размеры подобраны самим ИИ и углы не идентичны: для 9-slice подбирать border по каждому файлу и проверять растяжение |
| `client/public/icon-*.png`, `manifest.webmanifest` | иконка приложения (новая: топор + костёр) и maskable-версия | готово, PWA использует их |

Не подключено к игре (ждёт задачи R9 для второго ИИ): буквально всё, кроме иконок PWA.

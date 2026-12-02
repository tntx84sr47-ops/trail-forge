# R9 — подключить набор 7 (арт) в клиент
Описание ассетов: `docs/art/SET7.md`. Порядок по пользе для игрока:
1. **Экран загрузки/титул**: фон из `assets/screens/loading_*.jpg` (случайный из трёх), `title_background.jpg` для главного меню, `menu_background.jpg` под панели. Тексты поверх, безопасная зона слева сверху для названия.
2. **Небо**: заменить градиентный фон на купол/цилиндр с `sky_dawn/day/sunset/night/storm.jpg` с плавным смешиванием по времени суток и погоде; облака `cloud_0N.png` как медленно плывущие billboard-ы.
3. **Эффекты**: загрузчик спрайт-лент (`fx/*.png`: 6 кадров × 256 px, 8–12 fps) как billboard-частицы: craft_sparks на каждый `craftHit`, craft_golden_burst на `craft`, footstep_dust при беге, water_splash на `splash`, wood_chips/leaves_chop на `gatherHit` дерева, stone_chips на камне, level_up_ring при повышении уровня, scare_lines при испуге животного, capture_success при поимке. Лимит: не более 40 активных спрайтов.
3. **Меню стройки/крафта**: картинки построек `painted/buildings/<id>.png` в карточке рецепта для расставляемых объектов (рядом с иконкой), `_wip` для стадии строительства.
4. **UI**: `ui2/` для слотов хотбара (`slot_empty/selected/locked`), полос (`bar_frame_*` + `bar_fill_*`), тумблеров, джойстика (`joystick_base/knob`), кнопки действия (`action_button_round`), табов. 9-slice border подобрать вручную по каждому файлу и проверить на 390×844.
Проверка: tsc, vitest, скриншоты 390×844 в `docs/shots/R9-*.png`, push в main. Размер публичных ассетов не увеличивать (JPG/PNG уже оптимизированы).

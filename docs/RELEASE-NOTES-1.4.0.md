# Trail Frontier 1.4.0 — что нового / What's new

Draft by LEAD, 2026-12-11, from what is merged on `main`. Nothing here was seen on a real phone by the writer; the owner's 15-minute check is in `coord/OWNER-GUIDE.md`.
Сводка для семьи: простыми словами. Версия игры — строка внизу меню ☰ (версия и код сборки).

---

## По-русски

### Что нового
- **Лошади стали настоящими.** У лошади тело, шея, голова, гриву видно; ноги сгибаются в коленях; седло и сумки меняются от того, что надето на лошадь; белые «носки» на ногах; под дождём шерсть темнеет. Когда ты едешь верхом, папа сидит в седле (а не внутри лошади), а когда лошадь стоит — она стоит и не «бежит на месте».
- **Герой выглядит как человек.** Тело целиком (футболка — короткие рукава, жилет — голые руки, шорты — голые ноги), настоящее лицо и причёска по тому, что выбрано в создании героя, рюкзак слегка покачивается при ходьбе. Когда ты останавливаешься, ноги мягко встают на место, а не «щёлкают».
- **Деревни живее.** У жителей лица, своё телосложение и своя манера двигаться (стоят, идут, говорят и здороваются по-разному), соседи кивают друг другу; у очага и колодца видны миска и ведро, на дворах мастеров — заготовки, у торговцев — лотки с образцами; деревни имеют нужды, лавки и склады; можно перевозить грузы между деревнями (ранги курьера), торговать своим прилавком, продавать сделанные инструменты.
- **Мастерские и кузница.** У верстака во время работы лежит заготовка (топор, лопата…), у горна раздувается огонь; в окне крафта видна полоска профессии (например «Tailor · rank 0/5»), можно искать рецепты по ингредиенту.
- **Мосты, переправы, загоны, коновязь, лодки, фонари** — нарисованы заново: мосты с перилами и опорами, ограда загона и коновязь с поилкой, лодки с вёслами, фонари разных краёв.
- **Время суток.** Теперь **3 часа светло и 1 час ночь** (раньше сутки проходили за 4,8 минуты). Погода меняется спокойнее — раз в 10 минут.
- **Небо и свет** стали точнее: направление солнца, высота солнца и луны, тени.
- **Рюкзак и журнал.** Кукла персонажа с ячейками одежды, подсветка «лучше, чем надето», наборы (Охота / Стройка / Сбор / Путь), значки главного/побочного/пройденного квеста, счётчик стрел и камней на быстрой панели, красная вспышка на сломанном предмете. Сломанные вещи всегда можно починить — они не пропадают.
- **Камера** больше не «съедает» семью: когда что-то заслоняет Адама или Жаклин, они плавно становятся полупрозрачными.
- **Загрузка мира быстрее**, рельеф плавнее при раскопках.
- **Сохранения.** Сохранения прошлых версий (проверены сохранения от 6, 8 и 10 декабря, и старый мир «v1», и новый «v2») открываются: монеты, уровень, рюкзак, деревни, лошадь, постройки на месте.
- **Язык.** Только русский и английский; `?lang=ru` / `?lang=en` в ссылке переключает язык сразу.

### Правила, которые не менялись
Семейный и Классический режимы — никого не убиваем (успокоить / поймать / победить). Убивать можно только в Хардкоре (для взрослых). Огнестрела нет вообще: ближний бой, луки, арбалеты, праща, духовая трубка. Пока ты не в сети, твой герой неуязвим. Семейные миры никогда не удаляются сами и не ломаются обновлениями. Сломанное снаряжение чинится, а не пропадает.

### Известные недостатки
- На iPhone в людных местах (деревня с лошадью) около 40 кадров в секунду; это принято. Заметно медленнее — скажи, где именно.
- Стремян у седла пока нет; подол короткого рукава слегка «ступенькой»; моргание у героя и жителей ещё не включено.
- Новые «кинематографические» сцены (приезд в лагерь, туман, фонари) пока только для просмотра по ссылке `?cutscene=…`; сами по себе не запускаются.
- Расширенный вид героя (новая голова, рубашка с планкой, брюки с поясом, сапоги, шея, глаза) — только для пробы на компьютере по длинной ссылке (`coord/OWNER-GUIDE.md`); на телефоне не включается.
- Региональные постройки деревень и новые материалы (дуб/железо на лодках) — после релиза.

---

## In English

### What's new
- **Horses look like horses.** Body, neck, head and mane; legs bend at the knees; saddle and bags follow what is equipped; white "socks"; the coat darkens in the rain. When you ride, dad sits in the saddle (not inside the horse), and a standing horse stands still.
- **The hero looks like a person.** Full body (tee = short sleeves, vest = bare arms, shorts = bare legs), a real face and hairstyle that follow the creator, the backpack sways as you walk, and when you stop your feet settle softly instead of snapping.
- **Livelier villages.** Villagers have faces, their own build and their own way of moving, speaking and greeting; neighbours nod to each other; you may see a bowl and a pail at the hearth and the well, piles at craftsmen's yards and sample trays at traders; villages have needs, shops and storage; you can carry goods between villages (Courier), run your own stall and sell tools you made.
- **Workshops and forge.** A workpiece lies on the bench while you craft, the bellows work at the furnace; the craft sheet shows your profession strip ("Tailor · rank 0/5") and recipes can be searched by ingredient.
- **Bridges, crossings, pastures, hitching rails, boats and lanterns** were redrawn: railed bridges with posts, pasture fences, hitching rails with a trough, boats with oars, regional lanterns.
- **Time of day.** **3 hours of daylight and 1 hour of night** (a whole day used to pass in 4.8 minutes). Weather changes more calmly — every 10 minutes.
- **Sky and light** are more accurate: sun direction, sun and moon height, shadows.
- **Bag and journal.** A character doll with clothing slots, "better than worn" highlight, loadouts (Hunt / Build / Gather / Travel), main/side/done quest icons, arrow and stone counts on the hotbar, a red flash on a broken item. Broken gear can always be repaired — it never disappears.
- **Camera** no longer hides the family: when something blocks Adam or Jacqueline they fade smoothly.
- **Faster world loading**, smoother ground while digging.
- **Saves.** Saves from earlier builds (checked: 6, 8 and 10 December, both the old "v1" and the new "v2" world) load with coins, level, bag, villages, horse and buildings intact.
- **Language.** Russian and English only; `?lang=ru` / `?lang=en` in the link switches at once.

### Rules that did not change
Family and Classic modes are non-violent (calm / capture / defeat). Killing exists only in Hardcore (adults). There are no firearms anywhere: melee, bows, crossbows, the sling and the blowpipe. Offline characters are invulnerable. Family worlds are never deleted automatically or broken by updates. Broken gear is repaired, never deleted.

### Known issues
- About 40 FPS on iPhone in busy places (a village with a horse); accepted. If something is clearly slower, tell us where.
- No stirrups yet; the short-sleeve hem is slightly stepped; blinking for the hero and villagers is not on yet.
- The new cinematic scenes (arrival at camp, mist, lanterns) are preview-only via `?cutscene=…` and do not start by themselves.
- The extended hero look (new head, shirt with placket, trousers with belt, boots, neck, eyes) is a desktop-only test via a long link; it does not turn on for phones.
- Regional village buildings and new materials (oak/iron boats) come after the release.

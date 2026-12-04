# G25/G26 — кандидат-патч для Lead (НЕ применён в main, hud.ts/main.ts — зона Lead)

Файл: `coord/replies/grok/G25-HUD-CANDIDATE-PATCH.diff` (4 строки, `git apply`).
1. `main.ts`: слать `aim on:false`, когда `hud.controls.aim` стал false (раньше на мобильном прицел не выключался никогда).
2. `hud.ts`: `fire`/`aim` pointerdown игнорируются, пока открыто любое окно (`game.state.panel`) — нет выстрела/прицела за сумкой.

Проверено на 956x440 normal (`G26_SUFFIX=-patched`, `docs/qa/g26-aim-fire-patched.json`): залипший прицел исправлен (held=true released=false; releasing Aim → aiming=false), за открытой сумкой 0 выстрелов и aiming=false, `tsc` root+client чисты. Остальное в G26 без изменений.
НЕ покрыто патчем: (3) карточка `.q1-scene/.q1-foot` поверх Fire/Aim/хотбара/Action — перекрывает Fire (reproduced: Fire под `.q1-scene` не получает pointerdown, 0 выстрелов); (4) мёртвая миникарта (`pointer-events:none`; включить его перекроет правый look-pad — решение за Lead/дизайном); (5) тач-скролл Build до низа на 844x390; (6) Fire-орб всё ещё визуально/по hit-test выше окна (по поведению заблокирован, но выглядит доступным — лучше `.orb[data-btn=fire|aim]{pointer-events:none}` при `state.panel`).
Требуется одобрение Lead; после — перепрогон G25–G29.

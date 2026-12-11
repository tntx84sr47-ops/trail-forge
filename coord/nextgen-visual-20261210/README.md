# NEXT GENERATION VISUAL (NG) — старт восьми агентов, 2026-12-10

Владелец одобрил новую волну после аудита #181/#375, 4740 raw / 3666 distinct / 3310 open Suggestions на baseline 5e33e153c14c3f1d7ebac395516ee84c47327bf1. Цель — скачок визуального качества целой играбельной сцены, не количество коммитов. Это надстройка к W1/W2 и единому реестру, не competing backlog, не смена engine без evidence.

**Запуск нового чата:** `NG 1` ... `NG 8`. Префикс NG обязателен, чтобы не конфликтовать с W2 1–10. Если агент не видит этот каталог, дать ссылку на ветку. Существующим W1/W2 номера и задачи не менять.

| Код | Пакет | Приоритет |
|---|---|---|
| NG 1 | [ART-DIRECTION](01.md) | P0-0 |
| NG 2 | [ADVANCED-RENDERING](02.md) | P0-0 |
| NG 3 | [ENVIRONMENT-MASTER](03.md) | P0-0 |
| NG 4 | [ARCHITECTURE-INTERIORS](04.md) | P0-1 |
| NG 5 | [HIGH-FIDELITY-CHARACTER-PIPELINE](05.md) | P0-0 |
| NG 6 | [LIVING-WORLD-NPC-PERFORMANCE](06.md) | P0-1 |
| NG 7 | [ADVANCED-PHYSICS-CINEMATIC-FX](07.md) | P0-1 |
| NG 8 | [ASSET-PRODUCTION-OPTIMIZATION](08.md) | P0-0 |

## Главный продукт
NG-01: New Life — руина/первое пробуждение → открывающийся пейзаж → ресурс → дорога → поселение (реально проходимая, согласована с W2-09, никакого нового мира/карты поверх существующего). NG-02: живое поселение, ремесло, рынок, конюшня, интерьер. NG-03: исторический неизведанный регион; проектировать параллельно, не масштабировать до acceptance NG-01. #1056 сохраняет исторический канон.

AAA titles are reference quality only; mobile hardware constraints preserved. No claim of photorealism or integration without actual images from the build. Web and Godot share content/authority, no forced migration. Existing Family/Classic/Hardcore rules, no guns, save compatibility, economy, player/NPC building parity, no public release without owner, RU/EN, no real-person photos. See [Claude integration contract](CLAUDE-INTEGRATION.md).

## Старт и этапы
- Стартовать все 8 независимых подготовительных участков; 01/02/03/05/08 определяют contracts, 04/06/07 параллельно проверяют существующие seats. Приоритет NG-01. Existing ART/horse/FAUNA/WORLD/M37/M38 source owners retain claims. Никакого захвата горячих файлов.
- Gate A: baseline SHA, scope claim, scene/capture contract, asset license/quality budget, назначенные writers. Gate B: actual source tranche with reversible flags and local tests. Gate C: coordinated integrated candidate and actual route capture. Gate D: independent visual QA, full test/restore, device batch on same SHA. Gate E: owner approval before expansion/publication.
- Каждый пакет — 6 связанных стадий, 2–4 больших готовых транша, не 6 мелких PR для видимости. Большой объём исполнения в доступном сеансе; не останавливаться после промежуточного теста/коммита, не ждать повторного «продолжай». Нельзя обещать 5 часов фоновой работы. При blocker делать остальные доступные стадии; точная точка resume.
- Один canonical Suggestions board: сохранять исходные ID, не вручную редактировать generated BOARD.md, status through #363 and LEAD. No fake acceptance. Claim in existing #375 and coord/HANDOFF via owner. Latest #181, #375, #363, #874, coord/OWNERSHIP and W2 contracts take precedence for ownership.
- Owner gets one common test link after a meaningful batch via W2-04/LEAD; no repeated separate phone requests. NG-01 only accepted after actual matched frame/video and user-facing functionality, no placeholders for hero/horse/architecture.

## Артефакт каждой поставки
Baseline/head SHA, PR, dependencies, paths/hot hooks (owner), exact commands/results, screenshots/recordings actual build, source provenance and budgets, feature flag/rollback, known blockers, Suggestions IDs, next stage. No report-only done; no public deploy.

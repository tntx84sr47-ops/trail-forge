# Porting map — legacy Wild Trail → Trail Frontier

Protocol: each row closed only with evidence (shared module, `data/*.json`, test, or shot).

| Old feature | Where in new game | Status | Evidence |
| --- | --- | --- | --- |
| Moontrail terrain / zones | `shared/create-game.ts` + `maps/moontrail/*` height/meta; client terrain | ported | `tests/game-core.test.ts` moontrail spawn; shot `docs/shots/P1-terrain-splat.png` |
| Living world fauna | `data/animals.json` + fauna tick in `create-game` / `client/src/actors/fauna.ts` | ported | `tests/game-core.test.ts` animals length |
| Natives / villages | `data/natives.json` + NPC roles/moods in `create-game` | ported | native UI in HUD; `docs/shots/P1-lake.png` |
| Trail Science tree | `data/science.json` + `scienceUnlock` command + science panel | ported | panel `science`; nodes in JSON |
| TrailGear / equipment | `data/gear.json` + player slots | ported | gear catalog JSON |
| Horses | `data/horses.json` + mount/dismount + horse AI | ported | `tests` mount path; horses in state |
| Homestead / farms | `data/homestead.json` + farm_plot / labor / trade pack | ported | `tests/p4-labor-trade.test.ts` |
| Pets Luna / Bagel | `data/pets.json` + `state.pet` + `petCommand` | ported | `tests/parental.test.ts` pet feed |
| Adam companion | `state.companion` + GLB Adam + carry | ported | toggleCarryAdam; shots camp |
| Jacqueline | `CharId` jacqueline + textures | ported | character swap / textures |
| Mini-games / pets lanes | `/legacy/#pets` hub → root Wild Trail pets screens | legacy | `legacy/index.html` |
| Capture tower (old UI) | `/legacy/` → root `index.html` | legacy | `legacy/index.html` «Вышка отлова» |
| Safe chat phrases | `data/chat.json` + `shared/chat.ts` | new (P9) | `tests/parental.test.ts` |
| Bug report pack | `client/src/bug-report.ts` | new (P8) | `tests/bug-report.test.ts` |
| Photo album | IndexedDB only (`client/src/save/photo-album.ts`) | new (P11) | never written to repo |

## Data rule

Catalogs live in `data/*.json`. Simulation rules live in `shared/`. Client only renders and issues `GameCommand`s — no duplicated economy logic.

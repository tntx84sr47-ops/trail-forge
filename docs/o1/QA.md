# O1 acceptance list (QA01–QA17)

The "§12" document was not available, so this is my own list. Each row is checked by `tests/e2e/o1-story.spec.ts` (real CDP touches, SwiftShader) or `tests/o1-story.test.ts` (shared logic).

| # | Check | Where |
|---|-------|-------|
| QA01 | Fresh game: no card, no prompt, no story pin | e2e |
| QA02 | At the lantern the prompt appears (>= 44 px) and a real tap opens the card | e2e |
| QA03 | Tapping the card reads it; lantern lit; moon fawn appears | e2e |
| QA04 | Card never overlaps the Action orb, gather bar or world prompt (956x440) | e2e |
| QA05 | Iva + mistlings: prologue ends, chapter 1, diary + museum filled | e2e + unit |
| QA06 | Marta: choices only on the last line, 44 px targets, tapped for real | e2e |
| QA07 | No materials: bridge not built, nothing lost | e2e + unit |
| QA08 | Materials: bridge built, chapter 2 | e2e + unit |
| QA09 | Boat station: progress bar, only the open window counts, HP never drops | e2e + unit |
| QA10 | Net station: Il calmed, lake brightens, diary "Lantern at the bottom" | e2e + unit |
| QA11 | Lake Lantern is not lit in O1 | e2e |
| QA12 | Four profile cards change real settings (child mode, auto camera) | e2e |
| QA13 | Little Explorer: three games by real taps fill museum slots | e2e |
| QA14 | Museum grid: 13 slots, filled ones listed | e2e |
| QA15 | RU and EN card text is translated (no raw keys, no Cyrillic in EN) | e2e |
| QA16 | Card inside the viewport, text >= 14 px at 874x402 and 956x440 | e2e |
| QA17 | Optional quest "Signatures on Jacqueline's cast": the sun game has nine 44 px dots that only accept the next one; Marta and the fisher's wife sign by real tap (canon speakers on the card); Adam's sun counts; the cast comes off at the campfire into the museum | e2e |

Canon: card lines and Iva's pages 1 and 4 are read from `data/story/*.json` (`tests/story-canon.test.ts`). The museum now has 13 slots.

Also in unit tests: Marta's deal path (4 fibre), station order, walking away pauses, save/load round trip, no deaths in Family mode.

Shots: `docs/o1/shot-*.png`. Not verified: real GPU / iPhone, multiplayer sync beyond the shared state hash.

## Bench after O1 (`docs/bench/after-o1-844x390.json`, ?bench=1, SwiftShader)
Max draw calls low 123 / medium 136 / high 135 (budget 150), max tris 1.27M. An earlier run with live Marta/Iva rigs showed 150 at the hill point, hence the baked NPCs. A spot probe at chapter 2 (high) read 109-143 calls. Fresh-game bench shows only the lantern; the full-story scenes were probed by hand, not in the bench path.

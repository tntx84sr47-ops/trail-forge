# Story content (canon texts, ru/en)

Written by Claude (story designer) from the story bible «Trail Frontier — сюжет, квесты, данжи, боссы, мобы». Texts are canon; engines (Q1 quests, U1 loading screens, G6 cutscenes) consume them and must not invent their own lines.

| File | What | Consumer |
|---|---|---|
| `data/story/journal.json` | 21 diary pages of Keeper Iva: `n`, `id` (`iva_01`..`iva_21`), `region`, `unlock` (chapter key), `ru/en {title,text}` | Q1 (journal reward `iva_NN`), museum, journal UI |
| `data/story/act1-dialog.json` | Prologue, optional «cast_signatures» quest, chapters 1–3: `scenes[]` with `id`, `quest`, `step`, `lines[{who,ru,en}]`, optional `choices[{id,ru,en,next}]`, `note` (design intent for the engine). `speakers` maps `who` → display name | Q1 (step → scene), O1 vertical slice |
| `data/story/tips.json` | 20 loading-screen tips | U1 loading screens |
| `client/public/assets/g6/cutscenes/*.json` | `lines` rewritten to canon (Iva only speaks as a diary page until the finale); camera/cues unchanged | G6 cutscene player |

Rules kept in the texts: no gunpowder; Family wording (calm, catch, light — nobody dies); Iva appears in person only at the Moon Heart; Lake Lantern is lit in chapter 3 (after Il the lake only partly clears and page `iva_04` tells that the Lantern is on the bottom); the cast quest is optional and has no timer; `hero` is whichever adult player is present (display «Папа» by default, the engine may substitute the player name).

Adding chapters 4–16: same scene format in `data/story/act2-dialog.json` etc.

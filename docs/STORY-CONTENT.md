# Story content (canon texts, ru/en)

Written by Claude (story designer) from the story bible «Trail Frontier — сюжет, квесты, данжи, боссы, мобы». Texts are canon; engines (Q1 quests, U1 loading screens, G6 cutscenes) consume them and must not invent their own lines.

| File | What | Consumer |
|---|---|---|
| `data/story/journal.json` | 21 diary pages of Keeper Iva: `n`, `id` (`iva_01`..`iva_21`), `region`, `unlock` (chapter key), `ru/en {title,text}` | Q1 (journal reward `iva_NN`), museum, journal UI |
| `data/story/act1-dialog.json` | Prologue, optional «cast_signatures» quest, chapters 1–3: `scenes[]` with `id`, `quest`, `step`, `lines[{who,ru,en}]`, optional `choices[{id,ru,en,next}]`, `note` (design intent for the engine). `speakers` maps `who` → display name | Q1 (step → scene), O1 vertical slice |
| `data/story/tips.json` | 20 loading-screen tips | U1 loading screens |
| `client/public/assets/g6/cutscenes/*.json` | `lines` rewritten to canon (Iva only speaks as a diary page until the finale); camera/cues unchanged | G6 cutscene player |

Rules kept in the texts: no gunpowder; Family wording (calm, catch, light — nobody dies); Iva appears in person only at the Moon Heart; Lake Lantern is lit in chapter 3 (after Il the lake only partly clears and page `iva_04` tells that the Lantern is on the bottom); the cast quest is optional and has no timer; `hero` is whichever adult player is present (display «Папа» by default, the engine may substitute the player name).

| `data/story/act1b-dialog.json` | Chapters 4–6 (Thorn trail, Breakwood, Root caves) | Q1 |
| `data/story/act2-dialog.json` | Chapters 7–10 (Horses, Fair and Hay Hill, Old mines, Mountain Lantern) | Q1 |
| `data/story/act3-dialog.json` | Chapters 11–14 (Hurricanes, Invasive guests, Sunken galleon, Surf Lighthouse) | Q1 |
| `data/story/act4-dialog.json` | Chapters 15–16 + epilogue (Sink, Moon Deer, Festival); Hardcore spare/not-spare choice | Q1 |
| `data/story/start.json` | S1 texts: title, profiles, creator, world/join/owner, chat, wardrobe, first spawn | T-12 |

Village elders (new names, canon from 2026-12-03): Lakeside — Marta; Forest — Grandpa Saveliy (woodcutter); Meadow — Greta (horse breeder); Ridge — Foreman Boris; Coast — Ranger Rosa. Jacqueline's horse from chapter 7 is named by the player (default «Звёздочка» / Starlet).

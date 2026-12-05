# Owner UX — craft XP, horse after lasso, purple grove monsters

**From:** Viktor 2026-12-05 (RU): craft/work give no XP; horse stuck after lasso; purple monsters near groves, can't kill, unclear what they are.

**Grok G139:** craft character XP + profession coverage, Mount on-screen button, Family murk tip. Place/farm XP still needs a Lead hook.

## 1. Craft / work XP

| Symptom | Cause | Fix |
|---|---|---|
| Craft does nothing to the XP bar | `completeRecipe` never called `gainXp`; only tools/clothes got profession XP | `craftOutput` now `gainXpP2` + `toast.xp_earn`; materials/build→smith, food→forager |
| Gather felt empty | XP was silent until level-up | HUD XP bar pulses on change (`xp-pulse`) |
| Place cabin / plant plot | Still no XP (place/farm branch skips `craftOutput`) | **Lead:** one line in `completeRecipe` after place/farm — call `gainXp` or shared `craftLearn` |
| Village jobs / packs | No character XP by design (E10/contracts) | Optional ITEMS soak later |

## 2. Horse after lasso

| Symptom | Cause | Fix |
|---|---|---|
| Toast «накинул лассо» then stuck | Mount lived only in pause menu as «Седло»; toast didn't say Ride | Toast → «Лошадь твоя — нажми Верхом»; menu label **Верхом**; `#tf-mount` orb when a tamed horse is within 160 m |

## 3. Purple monsters (Family)

| Symptom | Cause | Fix |
|---|---|---|
| Violet things circle / drain legs; can't kill | B1 murk / mistlings — Family calm bar, not HP; dart/net/lasso or light | `#tf-murk-tip` with name + «не убивают — успокой дротиком/сетью или светом» |

## Who owns what next

| Lane | Action |
|---|---|
| **Lead** | `completeRecipe` place/farm → character XP (≤3 lines) |
| **ITEMS** | Optional: production job XP or keep “earn by hand only” |
| **COMBAT** | Optional: first-night murk tutorial toast |
| **Viktor** | After deploy: craft planks → see +XP toast; lasso → tap **Верхом**; night mist → tip chip |

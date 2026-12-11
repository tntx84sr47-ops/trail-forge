# NG06 checkpoint14 — historical real character geometry, measured shoe clearance

Main now 914dbe91bdafdc6e6a2e5efca9dffd7b1408bf49. Exact current Grounding da4f7d6c72524259917da9e6ca723b6b35ea62cc, Poser27ec97592951d284f80b3da1a0e2b39d169bd6c8, adult factory a4cfc17b5ec063c9c30627d8cc996e8972e96c33, character d502f04ee02a1cca483de1c3c4c432397f770eca unchanged. Historical official Pages artifact16559919542, run48855808320, Node22.16 + restored actual Three r187. Actual compiled adult male/female, Jacqueline createHeroStylized, Adam createAdamCompanion factory geometry and compiled Poser.update. Default appearance without equipped gear or textures. Exact exclusive candidate Grounding aa919d88bc7393c18da08b12885ba4f745025dfa injected into actual Poser; wrapper release before FK, controlled contact gate, travel turn input zero. This is NOT a full patched Poser build: no active cinema/action/carry, no complete gate parity, no rendered pixels. Three height functions synthetic flat, planar slope .10*x+.12*z, stairs .20*floor(z/.55); walk and stationary pivot, 30/60Hz, 3 seconds, four rigs. Baseline and candidate-off legs/body snapshot parity6480 frames exact0; 45360 measured off + six mode updates, 21194628 deduplicated foot mesh vertex samples. Foot vertex counts adult208/208, female208/208, Jacqueline451/761, Adam260/260. Actual source child geometry per foot minimum local Y -.129999995, adult -.0089999996, Jacqueline L-.1100000069/R-.1599999964; existing rest=.1 in all, Adam root scale .78. Jacqueline stiff left excluded from IK by existing policy; do not interpret her left ankle error as solvable by shoe offset. All samples are vertices of default foot descendants, not continuous collision or visual acceptance.

## Geometry calibration diagnostic
Separate actual executed source mutation only replaces sole offset expression with measured -minY per foot; six modes off. Same matrix, 6480 baseline parity exact0; 12960 measured frames,6242184 vertex checks. Signed deepest vertex offset: penetration >0, gap when all vertices above local height. Count samples absolute deepest offset >10mm, mean abs offset mm, walk 272 stance samples per row:
|Rig/terrain|old count→calibrated|old mean→new mm|
|---|---|---|
|hero flat|272→22|86.36→5.59|
|hero slope|272→269|56.18→34.12|
|hero stairs|270→129|89.66→70.36|
|female flat|272→13|78.31→4.75|
|female slope|272→270|48.72→32.69|
|female stairs|268→109|87.99→68.99|
|Jacqueline flat|272→138|54.64→22.94|
|Jacqueline slope|272→272|81.65→42.67|
|Jacqueline stairs|272→166|158.99→120.30|
|Adam flat|272→0|22.92→.50|
|Adam slope|272→0|31.45→8.32|
|Adam stairs|272→52|53.53→32.56|

HOLD adult and Jacqueline general sole calibration: adult slope changes hover to penetration, adult flat max ankle target residual increases ~2→66mm (male); Jacqueline stiff left and asymmetric shoe dimensions require separate rig review. Adam first candidate only, current main independent review patch adam-default-sole-review.patch uses authored .13 offset on default unmodified shoe with empty named gear socket and ?adamsole=1, otherwise baseline; not the exact executed diagnostic mutation; not applied via git CLI/tsc/real runtime. Never stack blindly with exclusive package. Adam stairs still poor (52/272 and ankle residual133.54mm). Existing six modes real shoe sample tests on adult flat/slope had zero penetration >10mm but substantial gap found in second diagnostic, not contact success. Adult slope support ankle >10mm8→5 male,1→0 female. Jacqueline flat penetration272/272, Adam flat272/272 before calibration, existing sole1/2 did not fix.

Exact locally executed files ng06-real-rigs.mjs SHA256 46b03b6a5fa6c0b57bf86369d49117ece7c608ade9d3bdca193b4967b8e046be, result20a24fa101916d7817c8f98d1a85b8a0ebc46c108992871a98002cda91e43626. ng06-sole-calibration.mjs SHA256 53b36849397eb3b735fb1f1b030bfc04d74ed50043fd73d687dcca8821f13755, result d87eeecd0a36b4b9ee68ae047bdddc51b4f6284b66c0c959c3c6258b70347dc7. Owner archive supplied separately, scripts expect sibling ng06-artifact/game/assets and ng06-checkout/client with restored r187 and exact candidate source. No main, CI, deploy, renderer or GPU changes. Next actual Adam-specific guarded patch replay, adult dynamic heel/toe support and pelvis reach, stair trajectory, Jacqueline distinct cast-leg clearance without overriding disability.

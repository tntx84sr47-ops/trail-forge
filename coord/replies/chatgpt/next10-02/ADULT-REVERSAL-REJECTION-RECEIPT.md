# NG06 checkpoint36 — abrupt lateral reversal counterexamples; no candidate admitted

Main observed 06342635368f21eeda9442bb04366e0d4742ae15; Grounding unchanged da4f7d6c72524259917da9e6ca723b6b35ea62cc. Read HANDOFF. Review branch only. Existing checkpoint35 side exit V3 (Grounding 27fa2b0d773afb72285dfcc910ed2971de58dfe5) remains previous offline reference, not main. New four variants attempt an explicit per-foot swing continuation on reversal angle >2.4rad: capture last horizontal target and current interpolation progress, retarget over remaining phase, retain landing anchor; V2 also preserves late same-frame landing, V3 bounds horizontal target changes at 4.5m/s including landing, V4 admits earlier swing progress q<.80 only. No root write, no physical COM or authored stop/transfer step. V3 is archived as REJECTED-adult-reverse-v3.patch, exact blob 9906afc9bac14e5374d1b26d8071a4e06749f562; output candidate fee904f100d4be859ce65c86b6f911c5dd6f08b4. Remote hash verified. Do not apply; default off. Local replay used complete candidate source, not a rebuilt production client.

Actual historical six compiled rig factories and Poser, Three r187 / Node22.16, exact locomotion pinned, previous chain, sole metadata and pre-FK restoration harness. Nine completed 3s replays: 146880 actual model updates, 57944160 repeated ground-loop shoe vertex observations (not unique, additional AABB loop excluded), 36720 exact base/off snapshot comparisons, 24480 exact child snapshot comparisons. Root position parity verified per update. Trace-only runs excluded. Matched modes base/off/checkpoint35/new. Six reversal instants .95/1.15/1.35/1.50/1.75/2.05s; fast 1.5m/s at60Hz variants1/3/4; V4 at30Hz fast and60Hz .75m/s. Three additional single-timing runs V1/V2/V3 at60Hz 1.5m/s. Final input-path probe with four different paths at60Hz. No other movement or terrain guards exercised in this matrix. AABB overlap and ankle order reversal are diagnostics, not mesh collision. Max ankle frame step is root-local adjacent sample displacement over complete route, not physical velocity.

Single 1.50s reversal, four adults, flat, fast60:
|Metric|Prior|V1|V2|V3|
|---|---:|---:|---:|---:|
|Max ankle frame step mm|312.50|312.50|296.15|150.25|
|Ankle target errors>10mm|0|0|7|12|
|Abs deepest stance contact error>10mm|0|0|5|10|
|Swing penetration>10mm|0|0|0|1|
|Selected stance material-point pairs>10mm|0|0|8|12|
|Shoe AABB overlap|0|0|0|0|

Six timing stress aggregate fast60:
|Metric|Prior|V1|V3|V4|
|---|---:|---:|---:|---:|
|Max ankle frame step mm|316.79|316.79|281.79|316.79|
|Ankle order reversal frames|7|7|10|7|
|Shoe AABB overlap|34|33|48|33|
|Ankle target errors>10mm|21|21|30|21|
|Abs deepest stance contact error>10mm|14|14|21|14|
|Swing penetration>10mm|1|1|2|1|
|Selected stance point pairs>10mm|21|21|33|21|
V4 at30Hz fast and60Hz slow leaves aggregate counts and maximum exactly unchanged: fast30 max387.37mm, slow60 max333.38mm. Thus no meaningful general improvement without regression; REJECT all. Trace demonstrates sandals at frame92 switched from swing to stance and target jumped from world X2.665 to2.327m when travel reversed; boots remained in swing with q=.96864 and remaining interpolation collapsed into one frame. These are distinct causes. Moving the ankle target toward its old position instead can extend the next stance beyond reach as externally controlled root reverses.

Separate input-path diagnostic using previous V3 controller only, 4 adult looks flat, fast60; linear velocity reversal over .40/.60/.80s centered at1.50s, position integral continuous. Harness paths differ, not same-input A/B; no gameplay input changes. Walk state maintained. Abrupt max312.50mm, zero order/AABB errors; .40s max289.61mm with3 order/11 AABB errors, .60s max324.00mm with2/14, .80s max313.50mm with1/2. All zero stance ankle/contact and swing penetration>10mm. Slowing the root alone is insufficient because side admission/phase can reset near zero speed. No runtime changes to input owner files.

Required next integration design: explicit stop request and deceleration ownership agreed with input owner; pending swing lands at reachable target before transfer, preserve valid support until committed landing, use a distinct low-speed double-support transfer and resynchronize phase only at safe contact; check externally authoritative root envelope, prevent long stance beyond reach, evaluate phase timing and actual foot/shin/cloth collision, then COM transfer. Immediate action cancellation stays authoritative. No visual render/current client full build/tsc/device timing, no actual terrain/action/gear/LOD stress. No main, CI or deploy changes. Do not stack any rejected patch.

Archive ng06-reverse-review-evidence.zip CRC clean SHA256 b8ede8563a7ac98948d07427a8b5541fdfbfd4dd351f4b766fe6dce190dc4073. Includes four candidate sources, pinned prior V3, replay runners, all nine JSON/logs and trace logs. Requires prior historical ng06-artifact/game/assets, restored Three, locomotion.ts and earlier checkpoint source dependencies. Reproduce: node ng06-reverse-run.mjs 60 rev3 1.5; node ng06-reverse-stress.mjs 60 rev3 1.5; node ng06-reverse-stress.mjs 30 rev4 1.5; node ng06-reverse-stress.mjs 60 rev4 .75; node ng06-reverse-input.mjs 60 v3 1.5.

Suggestions: LEAD/CHAR/input owner coordinate explicit stop/transfer authority and reachable landing envelope before further socket/phase tuning; retain checkpoint35 as offline reference only, reject four new candidates, require native current-client visual evidence and build before admission.
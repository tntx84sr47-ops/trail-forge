# Hero vertical slice — authored anatomy, 2026-12-08
Base c514e5496ee78a334d1cd53150d019e8dd4ac325. #800 integrated earlier #793 snapshot and passed root/client tsc, but latest full-body files were absent on main; restored them from #793 head. No duplicate gameplay/actor system or production hook. 
## Source provenance
MakeHuman (makehumancommunity/makehuman, master): base.obj blob d26635e9326e3cca30778fd7b9c00062b03cce09, CC0 asset header, 19,158 source vertices including helpers; selected body faces wholly y>=6, 4,244 original head vertices, 4,435 UV-separated render vertices, 8,440 triangles. Eyes low-poly.obj, CC0 header; 96 render vertices, 172 triangles. Source blob hashes in hero-authored-head.json. Source male-young target caucasian-male-young.target blob c3b82f92c5ced85599199cd184b0faf3b3fc6881; adult pilot only, no automatic racial or age assignment. Eye helper match maximum 0.00000693 source unit. Original brown_eye.png blob bda1b4b0d94f4b7b34ca4f58063eab04f05cd2e7, corresponding brown.mhmat marked CC0. Source data bundled only in standalone lab for now. Skin uses prior procedural PBR microdetail, not authored skin photo; hair is cropped scalp cap, not strand hair; body still prior procedural clothed pilot, not full authored rig. 
## QA
[{"part":"head","vertices":4435,"triangles":8440,"valid":true},{"part":"eyes","vertices":96,"triangles":172,"valid":true}]; PNG signature true. Source validation only. No tsc, actual render or device FPS in this environment. Standalone Vite /src/labs/hero-vertical.html: original vs authored face and weighted full outfit, same existing Poser + flat ground, idle/walk/run/stop, pause/turn/PNG. No screenshot claimed. Production makeHero remains unchanged. 
## HOOKS
LEAD: review asset source/license, run root/client tsc, start client Vite and open /src/labs/hero-vertical.html, inspect head/eye/neck alignment, original vs actual new body in motion, capture matched iPhone 844x390/956x440 and MacBook M2; test performance and gear; only then choose opt-in production hook. No auto replacement of age-14 hero or other identities. 
## Suggestions
1. Move to fully authored clothed hero with retopology, weights and corrective shapes at shoulders/hips/hands.
2. Obtain licensed UV-matched skin albedo/normal/roughness, actual hair and face animation targets; preserve customization.
3. Develop age-14 to adult shapes on same topology and rig, with explicit age rules.
4. Store compressed assets separately from code before production; enforce draw, memory and LOD budgets.
5. Require real in-engine paired video before claiming visual milestone; avoid accumulating disconnected labs. Append journal and regenerate suggestions at integration.

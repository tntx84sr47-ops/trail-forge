# HERO NEXT-GEN — LEAD decisions (2026-12-11, owner order: «HERO — приоритет. Прекрати диагностику. Исполнитель с реальным Blender, запусти #1387, утверди H01–H16, организуй производство единой модели персонажа»)

Parent plan: issue #1380 (H01–H16). This file is the LEAD record: executor, approved boundaries, handovers, stop list, what the owner must still decide.
Existing owners keep their assets until a handover is WRITTEN in the table at the bottom (nobody overwrites `data/art-manifest/hero-authored-*.json`, `client/src/render/gfx/hero-*`, `client/src/actors/hero-*.ts`, #890/#910/#826/#888 branches, saves, gear IDs).

## 1. What was actually executed today (not a plan)
| Fact | Evidence |
|---|---|
| **Real Blender runs in the cloud session.** `pip install bpy==5.0.1` (official wheel, PyPI is on the allow-list) in a Python 3.11 venv: import, glTF export/import, Cycles CPU render, `.blend` save/reopen all work. Any Claude cloud session can do the same: `bash scripts/hero/setup-blender.sh` | `scripts/hero/setup-blender.sh`, `docs/hero/g0/receipt.json` (Blender 5.0.1 build a3db93c5b259) |
| **#1387 (H15 G0) launched and PASSED** with real Blender. Two real defects in its scripts found and fixed on the way: (1) Blender ≥ 4.1 adds a helper mesh `Icosphere` (custom bone shape) on glTF import, so the «1 mesh» check failed → count only skinned meshes; (2) Blender 5 writes `.blend` zstd-compressed, the receipt verifier demanded the plain `BLENDER` header. Khronos glTF validator: 0 errors. Render viewed. Unit tests 6/6 | `scripts/hero/g0/` (derived from #1387, credit H15/ChatGPT), `docs/hero/g0/*` (blend, GLB, PNG, receipt, `khronos-proxy.json`) |
| **H10 rig contract measured from the live game** (not invented): 12 bones + 10 sockets with exact rest positions of the adult hero's Object3D tree that Poser / Grounding drive | `data/hero-v2/rig-contract.json` |
| **The production line works end to end with real tools.** Blender builds a skinned «contract dummy» (NOT art) from the contract → `.blend` + GLB (Khronos 0 errors) + 4 Cycles renders → the game mounts it with `?herov2=hero-contract-dummy`, driven by the hero's own joints (Poser, foot IK, sockets and held tool unchanged); idle / walk / run frames viewed at 956x440; no flag = nothing loaded | `art-src/hero-v2/hero-contract-dummy.blend`, `client/public/assets/hero-v2/hero-contract-dummy.glb`, `docs/hero/renders/*`, `docs/hero/game/*`, `client/src/actors/hero-glb-live.ts`, `tests/e2e/lead-hero-v2.spec.ts` (2 passed) |

## 2. Executor (decision)
- **Blender executor = any Claude cloud session that runs `scripts/hero/setup-blender.sh`.** Today the holder is the LEAD session (01AHmGPY…) for H10 (rig, contract, final export, game adapter) and H15 (tool/portability proof). No CI workflow, no Mac needed for source → GLB → renders → in-game frames.
- Roles that need Blender (H02, H03, H05, H07, H08, H10, H11, H12, H14 production, H15) are given to Claude sessions (paste messages in section 6). ChatGPT roles (no Blender, no browser) keep what they can do: H01 character bible, H16 review of the evidence, docs, patches — and any `.py` Blender script they write is RUN by the executor, never «verified by reading».
- Still not proven here and still owned by the owner's devices: Metal/native GPU, iPhone frame time, Godot import (#880).

## 3. Approved boundaries H01–H16 (single writer per path; new paths only)
Sources `art-src/hero-v2/<area>/`, runtime GLB `client/public/assets/hero-v2/` (final `hero-adult-v2.glb` written only by H10), docs/evidence `docs/hero/<area>/`, game code only in NEW files `client/src/actors/hero-v2-*.ts` / `hero-glb-live.ts` (LEAD) with hook lines in hot files by LEAD only.
| Role | Existing owner / what it reuses (no overwrite) | Single writer for | First deliverable (G1) |
|---|---|---|---|
| H01 Art director / bible | ChatGPT; reads #181, #375, `docs/decisions/HERO-DIAGNOSIS-2026-12-10.md`, acceptance sheet | `docs/hero/bible/` | ONE concept sheet (front/profile/back/3-4, proportions, palette, materials, era/age canon) for owner approval — see §5 question 1 |
| H02 Body source | #935 ART-11 (body source reserved via #935 handoff) | `art-src/hero-v2/body/` | licensed/CC0 base mesh with provenance + Blender retopo/UV/bakes, editable `.blend` + GLB + turntable — BLOCKED on §5 question 2 |
| H03 Head | #935/#937/#826 (heads exist: reconcile first) | `art-src/hero-v2/head/` | head sculpt/topology matched to H02 neck seam, neutral + close-up turntable |
| H04 Skin & materials | H15 renderer, H03 mesh | `art-src/hero-v2/materials/` | albedo/normal/roughness for face/neck/body/hands, matched-light A/B |
| H05 Eyes & facial rig | #937/#910/#826/#888 (their geometry is consumed, not rewritten) | `art-src/hero-v2/face-rig/` | eye geometry, lids, blink/gaze/expression shapes + closure render |
| H06 Hair | Agent01 / #888 | `art-src/hero-v2/hair/` | hairline, cards, brows/beard, close + gameplay LOD |
| H07 Hands & feet | #935D | `art-src/hero-v2/hands-feet/` | anatomical hand/foot with deform loops, grip matrix to the contract sockets |
| H08 Wardrobe | #935C/D, Agent01 garments (opt-in stays) | `art-src/hero-v2/wardrobe/` | one complete starter outfit (tunic/belt/shoes), pattern-based, layered |
| H09 Secondary physics | none (new) | `client/src/actors/hero-v2-secondary.ts` | bounded cloth/belt/pouch/hair motion with tiers; after H10 freeze |
| H10 Rig & deformation | LEAD (this file); #877 verifies independently | `data/hero-v2/rig-contract.json`, `art-src/hero-v2/rig/`, final export, `hero-glb-live.ts` | rig + weights on the real body, exported skeleton, pose matrix (the contract dummy is the proof of the interface) |
| H11 Locomotion | grounding patches (NG06 foot IK merged), COMBAT/WORLD for physics | `art-src/hero-v2/anim-locomotion/` | walk/run/sprint/stop/turn/idle clips on the contract, stride matched, foot-contact flags |
| H12 Action animation | ITEMS/COMBAT timing, horse owner | `art-src/hero-v2/anim-actions/` | gather, craft, carry, sit, mounted contact retargeted, item timing kept |
| H13 Life & performance | #1009 HERO-PERF-01, H05 | `client/src/actors/hero-v2-life.ts` | breath, gaze, idle variation, speech timing through the existing animation state |
| H14 Family / age / body variants | #181 canon | `art-src/hero-v2/variants/`, `docs/hero/variants/` | adult female genuine body, Jacqueline, Adam on the SAME contract; fix child front-view blockers |
| H15 Render / portability | #874/#876–#881 keep native QA authority | `scripts/hero/`, `docs/hero/portability/` | done today for Blender/glTF/Cycles (§1); next: budget table (tris, atlases, bones) per tier |
| H16 Independent visual QA | #874/FIN-3/W2-08 evidence | `docs/hero/qa/`, new `tests/e2e/hero-v2-*.spec.ts` | baseline captures, defect list, no self-approval, no art |
| LEAD | W2-08 integration authority | hot-file hooks, the opt-in build, rollback, merge order | `?herov2=` flag chain, default never changes before the owner sees the result |

Integration rule that makes this safe: **the game keeps its own joints**; the new character is a skinned mesh whose bones copy the old joints (`hero-glb-live.ts`). Poser, Grounding, saves, gear IDs and the held-tool sockets do not change. A new body only has to respect `data/hero-v2/rig-contract.json`.

## 4. Stop list (effective now)
1. No more tool-smoke / diagnostic / «BLOCKED» reports about Blender: it runs (§1). A PR or comment without an asset (`.blend`/GLB/PNG) or integration change is not accepted for HERO.
2. No procedural «mannequin» presented as the character (#1380 says it itself). The contract dummy is a dummy.
3. No parallel engine, no second gameplay skeleton, no default change, no overwrite of existing owners' files without a handover row below.
4. Binary budget: `.blend` ≤ 10 MB each in git (compressed), textures separate and ≤ 2k for the gameplay LOD; bigger sources go to the owner's storage with a hash in `art-src/hero-v2/SOURCES.md`.

## 5. What only the owner can decide (LEAD recommendation in brackets)
1. **Style canon.** `docs/decisions/HERO-DIAGNOSIS-2026-12-10.md` (12-10) recommends a soft cartoon family in the world's style; #1380 (12-11) says «realistic friendly human, not a low-poly reset». One concept must be approved by H01 before body production. [approve ONE sheet; do not start H02–H08 art before that]
2. **Base mesh source (H02).** The only way to a real human mesh is a legal, production-grade base: (a) MakeHuman/MPFB2 CC0 base + system assets as a build-time authoring tool (outputs are CC0; the GPL/AGPL tool is not shipped); (b) a purchased/licensed model you supply; (c) a contracted artist in Blender. LEAD tried today: PyPI `makehuman` 1.3.2 is code only (no base mesh); attaching `makehumancommunity/mpfb2` to the session was refused by the permission layer. [(a): allow the session to read `makehumancommunity/mpfb2` and the MakeHuman assets repo, or put the CC0 asset zip somewhere reachable; then H02 starts the same day]
3. **Phone/Metal proof** of any candidate: your Mac / iPhone, only after the candidate exists.

## 6. Paste messages (one per role, owner pastes into the chat)
Common start: «TRAIL FRONTIER — HERO <Hxx>. Read `coord/HERO-NEXTGEN-LEAD.md` and issue #1380, claim ONLY your row (write a CLAIM line at the end of `coord/HANDOFF.md`: SHA, paths, dependencies), run `bash scripts/hero/setup-blender.sh` and work with REAL Blender. Deliver editable `.blend` + GLB + real renders + the exact paths of your row; no diagnostics-only commits; no overwrite of existing owners.»
- **Claude + Blender:** H02 (after §5.2), H03, H05, H07, H08, H10 (with LEAD), H11, H12, H14.
- **ChatGPT:** H01 («produce the ONE concept sheet; list what you need from Blender sessions»), H16 («review the evidence in `docs/hero/**` against the gates in #1380; you write no art»).

## 7. Handover register (LEAD writes a row before anyone touches an existing owner's file)
| Date | From (owner) | To | Paths | Reason |
|---|---|---|---|---|
| — | — | — | — | none yet |

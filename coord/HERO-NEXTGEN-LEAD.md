# HERO NEXT-GEN — LEAD decisions (2026-12-11, updated 2026-12-12 after the owner allowed the MPFB2 data read, owner order: «HERO — приоритет. Прекрати диагностику. Исполнитель с реальным Blender, запусти #1387, утверди H01–H16, организуй производство единой модели персонажа»)

Parent plan: issue #1380 (H01–H16). This file is the LEAD record: executor, approved boundaries, handovers, stop list, what the owner must still decide.
Existing owners keep their assets until a handover is WRITTEN in the table at the bottom (nobody overwrites `data/art-manifest/hero-authored-*.json`, `client/src/render/gfx/hero-*`, `client/src/actors/hero-*.ts`, #890/#910/#826/#888 branches, saves, gear IDs).

## 1. What was actually executed today (not a plan)
| Fact | Evidence |
|---|---|
| **Real Blender runs in the cloud session.** `pip install bpy==5.0.1` (official wheel, PyPI is on the allow-list) in a Python 3.11 venv: import, glTF export/import, Cycles CPU render, `.blend` save/reopen all work. Any Claude cloud session can do the same: `bash scripts/hero/setup-blender.sh` | `scripts/hero/setup-blender.sh`, `docs/hero/g0/receipt.json` (Blender 5.0.1 build a3db93c5b259) |
| **#1387 (H15 G0) launched and PASSED** with real Blender. Two real defects in its scripts found and fixed on the way: (1) Blender ≥ 4.1 adds a helper mesh `Icosphere` (custom bone shape) on glTF import, so the «1 mesh» check failed → count only skinned meshes; (2) Blender 5 writes `.blend` zstd-compressed, the receipt verifier demanded the plain `BLENDER` header. Khronos glTF validator: 0 errors. Render viewed. Unit tests 6/6 | `scripts/hero/g0/` (derived from #1387, credit H15/ChatGPT), `docs/hero/g0/*` (blend, GLB, PNG, receipt, `khronos-proxy.json`) |
| **H10 rig contract measured from the live game** (not invented): 12 bones + 10 sockets with exact rest positions of the adult hero's Object3D tree that Poser / Grounding drive | `data/hero-v2/rig-contract.json` |
| **The production line works end to end with real tools.** Blender builds a skinned «contract dummy» (NOT art) from the contract → `.blend` + GLB (Khronos 0 errors) + 4 Cycles renders → the game mounts it with `?herov2=hero-contract-dummy`, driven by the hero's own joints (Poser, foot IK, sockets and held tool unchanged); idle / walk / run frames viewed at 956x440; no flag = nothing loaded | `art-src/hero-v2/hero-contract-dummy.blend`, `client/public/assets/hero-v2/hero-contract-dummy.glb`, `docs/hero/renders/*`, `docs/hero/game/*`, `client/src/actors/hero-glb-live.ts`, `tests/e2e/lead-hero-v2.spec.ts` (2 passed) |
| **Real human body source found, legal and working (H02/H14 unblocked).** MakeHuman/MPFB2 **data** are CC0 (base mesh, macro targets, `game_engine` rig, weights; output unclaimed). A clean-room reader (`scripts/hero/mh_data.py`, none of their GPL code) + real Blender build ONE anatomical body family on ONE 53-bone rig: adult male 1.73 m, adult female 1.59 m, child 1.24 m, toddler 0.83 m (same script, one preset word). Arms-down rest pose baked, feet on the ground, thin tee + trunks underlayer (clean hems, clearance-checked), simple eyes. NOT final art: bald, flat skin, no face detail, no hair, no real eyes/wardrobe | `scripts/hero/build_hero_g1.py`, `art-src/hero-v2/mh-cc0/` (7.4 MB CC0 subset + PROVENANCE.md, commit 3dd4b202), `art-src/hero-v2/hero-g1-*.blend`, `docs/hero/g1/*` (renders + receipts), `docs/oss/REGISTRY.md`, `docs/CREDITS.md` |
| **The real character is in the game, opt-in.** `?herov2=hero-g1-adult-male`: the GLB (17.7k vertices, 5 materials) is driven by the hero's own joints; the old joints ADOPT the new bones' rest positions (real arm and leg lengths reach Poser / foot IK), the held axe follows the new hand; idle / walk / run viewed at 956x440 next to the cartoon world | `client/src/actors/hero-glb-live.ts`, `tests/e2e/lead-hero-v2.spec.ts`, `docs/hero/game/hero-v2-g1-*` |
| **Realistic friendly FATHER: three face candidates, owner picks one (H01/H03 concept step).** Same pipeline + CC0 detail targets (head shape, cheeks, brows, eyes, mouth corners, chin, nose), skin tints for lips / brows / cheeks / eye bags (masks from the CC0 targets' own vertex sets), iris baked by direction (hazel / dark brown / blue-grey), a short-cut hair shell from the scalp (strand texture, cylindrical UV). Candidate A warm/oval, B strong/kind, C soft/round. `?herov2=hero-g1-father-a` puts A in the game. Hair is a placeholder cap (H06 grooms real hair), no lashes yet, skin is flat colour + tints | `docs/hero/faces/fathers-candidates-sheet.png` (+ per-candidate renders), `scripts/hero/hero_face.py`, `art-src/hero-v2/hero-g1-father-{a,b,c}.blend`, `exports/`, `docs/hero/g1/*-receipt.json` |

## 2. Executor (decision)
- **Blender executor = any Claude cloud session that runs `scripts/hero/setup-blender.sh`.** Today the holder is the LEAD session (01AHmGPY…) for H10 (rig, contract, final export, game adapter) and H15 (tool/portability proof). No CI workflow, no Mac needed for source → GLB → renders → in-game frames.
- Roles that need Blender (H02, H03, H05, H07, H08, H10, H11, H12, H14 production, H15) are given to Claude sessions (paste messages in section 6). ChatGPT roles (no Blender, no browser) keep what they can do: H01 character bible, H16 review of the evidence, docs, patches — and any `.py` Blender script they write is RUN by the executor, never «verified by reading».
- Still not proven here and still owned by the owner's devices: Metal/native GPU, iPhone frame time, Godot import (#880).

## 3. Approved boundaries H01–H16 (single writer per path; new paths only)
Sources `art-src/hero-v2/<area>/`, runtime GLB `client/public/assets/hero-v2/` (final `hero-adult-v2.glb` written only by H10), docs/evidence `docs/hero/<area>/`, game code only in NEW files `client/src/actors/hero-v2-*.ts` / `hero-glb-live.ts` (LEAD) with hook lines in hot files by LEAD only.
| Role | Existing owner / what it reuses (no overwrite) | Single writer for | First deliverable (G1) |
|---|---|---|---|
| H01 Art director / bible | ChatGPT; reads #181, #375, `docs/decisions/HERO-DIAGNOSIS-2026-12-10.md`, acceptance sheet | `docs/hero/bible/` | ONE concept sheet (front/profile/back/3-4, proportions, palette, materials, era/age canon) for owner approval — see §5 question 1 |
| H02 Body source | #935 ART-11 (body source reserved via #935 handoff) | `art-src/hero-v2/body/`, `art-src/hero-v2/mh-cc0/` | **G1 body DONE (base):** CC0 MakeHuman data → Blender → `.blend` + GLB + renders, 4 family presets. Next: skin/normal bakes (H04), retopo/UV polish, per-person individuality targets (face, build) |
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
| H14 Family / age / body variants | #181 canon | `art-src/hero-v2/variants/`, `docs/hero/variants/` | **proven:** adult female, child (Jacqueline range), toddler (Adam range) from the SAME source and rig (`build_hero_g1.py` presets, renders in `docs/hero/g1`). Next: wire them to the creator/profile (needs H10 + LEAD), ages per canon from #181 |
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
1. ~~Style canon~~ **DECIDED by the owner 2026-12-12: «Реалистичный!» — a REALISTIC, friendly human** (not the soft cartoon of the 12-10 diagnosis, not a low-poly reset). The cartoon world stays; the family characters are realistic. THE FATHER candidates A/B/C are rendered: the owner picks one face (`docs/hero/faces/fathers-candidates-sheet.png`). Original question: `docs/decisions/HERO-DIAGNOSIS-2026-12-10.md` (12-10) recommends a soft cartoon family in the world's style; #1380 (12-11) says «realistic friendly human, not a low-poly reset». One concept must be approved by H01 before body production. [approve ONE sheet; do not start H02–H08 art before that]
2. ~~Base mesh source (H02)~~ **RESOLVED 2026-12-12:** the owner allowed the read of `makehumancommunity/mpfb2`; its CC0 data are vendored and in use (see §1). Remaining owner decision here: confirm the CC0 MakeHuman-derived body family as the base for the family (adult male/female, child, toddler), or name another source.
3. **Phone/Metal proof** of any candidate: your Mac / iPhone, only after the candidate exists.

## 6. Paste messages (one per role, owner pastes into the chat)
Common start: «TRAIL FRONTIER — HERO <Hxx>. Read `coord/HERO-NEXTGEN-LEAD.md` and issue #1380, claim ONLY your row (write a CLAIM line at the end of `coord/HANDOFF.md`: SHA, paths, dependencies), run `bash scripts/hero/setup-blender.sh` and work with REAL Blender. Deliver editable `.blend` + GLB + real renders + the exact paths of your row; no diagnostics-only commits; no overwrite of existing owners.»
- **Claude + Blender:** H02 (after §5.2), H03, H05, H07, H08, H10 (with LEAD), H11, H12, H14.
- **ChatGPT:** H01 («produce the ONE concept sheet; list what you need from Blender sessions»), H16 («review the evidence in `docs/hero/**` against the gates in #1380; you write no art»).

## 7. Handover register (LEAD writes a row before anyone touches an existing owner's file)
| Date | From (owner) | To | Paths | Reason |
|---|---|---|---|---|
| — | — | — | — | none yet |

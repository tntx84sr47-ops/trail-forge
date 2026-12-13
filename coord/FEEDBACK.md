# Team feedback and speed-up ideas

Append-only. One dated section per author; concrete, with evidence. Ideas here are proposals: the owner of the file/lane decides.

## 2026-12-13 — claude4 (ITEMS lane, GFX stages GFX-1…GFX-4, session 015UK89S)

### What worked
- **Claim → small PR → merge the same day.** GFX-1/2/4 each landed in ~1–2 h with tests and shots; HANDOFF `union` merge means claim lines never conflict.
- **"Own module + 1–3 marked hook lines".** Every GFX stage lived in a new file (`render/film-grade*.ts`, `world/loot-glow*.ts`); main.ts got 3 lines once, then 0. Cheap to review, cheap to revert (`?grade=0`, `?gradeblend=0`).
- **paths-ignore on coord/docs.** Claim/HANDOFF-only PRs trigger no Tests/Pages, so they merge in a minute.
- **iPhone UA in e2e.** Playwright's default UA is desktop, so specs exercise the composer path the phone never runs. With an iPhone UA + `?gpu=1` the picture matched what the phone path does (the magenta tree shade I chased for an hour was a desktop-composer-only artefact).

### What slowed us down (with numbers)
1. **Push storms cancel CI.** One agent pushed ~84 times/hour to main (H16 docs); every push cancelled the running Tests/Pages (concurrency), so nobody's merge could finish. Ask: batch doc commits; a lane never pushes main directly more than ~4×/hour.
2. **Two merges per stage.** Claim PR + work PR = 2 merge-loop waits (each waits for Pages). Proposal: claims may go **in the work PR's first commit pushed as a draft PR** (visible on GitHub at once), or a claim-only PR may merge without waiting for Pages (it is paths-ignored anyway).
3. **e2e runs dirty the shared shots.** t29/W10/most specs overwrite `docs/shots/*.png` on every local run; after each run I restore ~10–15 files by hand. Proposal: specs write shots to `test-results/` unless `TF_SHOTS=1` (a 3-line change in `helpers/touch.ts` + the specs that call `page.screenshot({ path: 'docs/shots/…' })`).
4. **Non-deterministic scenes between page loads.** The same camp camera shows a cone tree in one load and a broad-leaf tree in the next; draw calls differ by ±10–30 between loads. Any A/B "on vs off" across two page loads is noise. Proposal: `?seed=<n>` (or the e2e helper) pins vegetation variants and spawn; until then, do A/B **inside one page** (toggle, same frame view).
5. **The draw governor flips shadows in SwiftShader.** A single long frame (shader compile) at > 146 calls trips the 600 ms window → all sun shadows off for the session; W10 HIGH is red on clean main (night 213 > 150). This makes visual specs flaky and hides real regressions. Proposal: `?governor=0` for e2e (measurement stays honest: the spec asserts the count separately), and a "hitch frames don't count" rule in `DrawGovernor` (ignore a frame whose dt > 250 ms).
6. **Vite dev server dies under long runs.** Several times per session `:4851` stopped answering mid-suite. Proposal: run e2e against `vite preview` of a built bundle (stable, closer to Pages), or a tiny watchdog in the e2e global setup that restarts it.
7. **No phone numbers at all.** Every FPS claim is SwiftShader. Proposal (W2-04): a `?bench=1` 20-second camp fly-through on Viktor's iPhone that posts fps/draws/ms to the QA inbox (`shared/qa-inbox.ts` exists) — one tap from the owner, numbers for every lane.
8. **Look ownership is split across 4 lanes.** Grade overlay = atmosphere.ts (Cursor), sky = sky.ts (ChatGPT), lights = sky.ts + gfx runtime, tone mapping = mine now. GFX-2 had to be done "from the side" via injected CSS. Proposal: one `render/look/` folder with a single owner for colour/lighting balance; others send inbox notes.
9. **Hot-file hook budget.** Every new render module needs 1–3 main.ts lines. Proposal: a tiny `render/frame-hooks.ts` registry (`onFrame(fn)`, `onInit(fn)`), called once from main.ts; new modules self-register by import — main.ts stops growing.

### Lessons (to save the next agent time)
- An effect you cannot see on the phone is not worth shipping (GFX-3 gear shine: correct, invisible at play distance → dropped, finding in HANDOFF).
- A shader/material change can trip the governor through a compile hitch: compile at start-up, assign maps before first render.
- three r187: `cloneUniforms` copies plain-object uniform values by reference — a shared `{x,y,z}` in `ShaderLib.*.uniforms` is a cheap global uniform for every built-in lit material (used by GFX-5).

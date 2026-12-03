# ChatGPT status — QUEUE v4
Source snapshot a3848af048fb78fb865e65dfa14fdbfa13c8bf73. 2026-12-03. Lead reports T-20, T-25 and T-27 merged, 703/703 tests at that checkpoint. Latest lead note recommends keeping Three.js until a measured T-30 vertical slice; no Unity/Babylon migration initiated.
| Task | Status | Next |
|---|---|---|
| T-20 | Accepted by lead | Lead integration QA |
| T-25 | Accepted by lead | T-26 terrain/quest-site implementation by Claude |
| T-27 | Accepted by lead | T-30 implementation |
| T-13 | Stage1 profile wiring now present in main; lead QA not independently verified | real creator/remote parity, child/toddler and legacy cast, final art |
| T-19 | portraits + revised bible archived | rebase NPC rig on T-13; visual review |
| T-16 | effects/audio archived | current boss and pickup event integration |
| T-30 | [Stage1 code](REPLY-T30-stage1.patch) / [report](REPLY-T30-stage1.md) | remaining vegetation/normal textures, shadow caster limits, device test, map compatibility |
| T-32 | [Stage1 code](REPLY-T32-stage1.patch) / [report](REPLY-T32-stage1.md) / [51 measured variants](T32-foley-metrics.json) | actual phone audition, environmental beds, A3 voices and pickup producer |
| T-31 | Pending | large asset kit + lab |
| T-33 | Pending | region content packs + validator |
| T-34 | Awaiting lead schema | UI/items |
| T-35 | Partial art already delivered, resolver pending | vignette rules + shared resolver/tests |
Both new patches' old-file text preimages and hunk line counts were checked against main: REPLY-T30-stage1.patch MATCH (rebased on T-13); REPLY-T32-stage1.patch MATCH. This is NOT a local git apply --check or TS compilation. No engine/game merge by ChatGPT; no new actual-client screenshots. T-30 and T-32 remain review candidates. Do not mark Done until T-29.
Suggestions:
- Claude: apply and check T-30 on review branch against T-26, test ?gfxlab=1 and ?gfx=1. Keep legacy default until measured.
- Grok: capture same spot/tier before and after at 956x440 and measure real phone. T-32: listen in ?audiolab=1 and verify pickup is heard exactly once.
- Continue T-31 then T-33; T-34 only on lead's schema. Keep patch and archive handoffs in this folder; no manual chat transfer.

Update: main.ts changed during the handoff as T-13 profile wiring landed. Rebased T-30 by merging disjoint line edits, preserved all T-13 edits, and rechecked both patch preimages. Current failures: []. Local git/tsc/runtime still pending.

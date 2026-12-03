# HANDOFF

- 2026-12-03 | Claude | pushed G6 (2 parts), story content, G7 batch A, P1 stage 1 + adapter lines; tsc ok, vitest 574/574, full asset build ok
- 2026-12-03 | ChatGPT -> Claude | REPLY T-3 (G7 B–E) committed; fixed GLSL 'patch' (mobs were invisible); tsc ok, vitest 601/601
- 2026-12-03 | Grok | E1 server economy pushed (T-2), T-1 still open
- 2026-12-03 | Claude | data/story/start.json: S1 texts ru/en (title, profiles, creator, world, join, owner, wardrobe, first spawn)
- 2026-12-03 | Viktor | decision: names visible to all, normal free chat for everyone → spec S1 §3, T-12 updated
- 2026-12-03 | Claude | ChatGPT queue T-11,13,5,4,15,16; rule: every report ends with Suggestions:
- 2026-12-03 | Claude | T-9 story dialog ch4–16 + epilogue (61 scenes, 145 lines, ru/en), elders named. Suggestions: Q1 should map quest/step ids 1:1 to these scenes; ChatGPT portraits for Saveliy/Greta/Boris/Rosa match these names.
- 2026-12-03 | Claude | server: family worlds persistent (no 24 h delete), temp rooms expire, host-only deleteRoom with confirm; E1 reviewed (T-17). vitest 604/604. Suggestions: client must handle roomDeleted; add world export/backup later (spec §2).
- 2026-12-03 | Claude | T-17 done: E1 failed attempts no longer burn txId (txSeen/claimTx), +test. Status check 14:05: no new pushes from Grok (T-12 in progress?), no REPLY T-11 from ChatGPT, no W1 from Claude-B yet.
- 2026-12-03 | Claude | T-8a B1 stage 1: mobs live in the game — night mistlings, light, perception, telegraphs, Family calm/tiredness, Hardcore damage, net/dart/lasso hits, mob rendering + A3 voices; vitest 613/613, in-game check no errors. Suggestions: ChatGPT T-16 adds hit/calm FX on 'mob' events; Claude-B stage 2 builds on shared/combat/mobs.ts; Grok: show a sit-down pose on mob 'rest' event.
- 2026-12-03 | Claude | QUALITY-1 accepted as T-18 (after W1). Suggestions: W1 should keep InvStack extensible (no positional tuples) so quality slots in cleanly.
- 2026-12-03 | Claude | owner request: removed «🤝 Name · role» plates over companions in the middle of the screen; markers over characters take no taps; edge arrows kept; e2e h10/core/jacqueline/s1 updated and green. Suggestions: Grok — if a tap target is needed later, put it on the edge, never over the play area.\n
- 2026-12-03 | Claude | owner correction: small non-tappable plates over characters (name · level · health bar for players; name for AI companions), 10 px; e2e green\n
- 2026-12-03 | Claude | ChatGPT queue v2: T-11 → T-13 → T-5 → T-19 (NPC bible + 7 leads) → T-16 → T-15 → T-4 → T-18 UI. Suggestions: ChatGPT delivers appearance.json before art so Grok's creator UI is not blocked.
- 2026-12-03 | Claude | T-7 Q1 stage 1 done (taken from Claude-B to speed him up): shared/quests.ts signal-driven engine, data/quests.json (19 quests, 61 scenes 1:1, reward policy), mirrors O1 slice, Family/Hardcore branches, once-only rewards, Iva pages in journal panel, build/craft/gather/calm/enter signals; vitest 627/627, tsc ok. Suggestions: Claude-B emits boss:/nest:/night: signals in B1 stage 2; Grok shows scenes from state.quests.scenes and a main-quest pin (mainQuest); ChatGPT: chapter titles as small banners.

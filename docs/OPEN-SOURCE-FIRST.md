# Open-source first (owner decision, 2026-12-06)

Viktor: stop inventing bicycles. Before we build a system ourselves, we check whether a serious, proven open-source solution
of the same or better quality exists, and adopt it behind a thin adapter. This is the "Chinese model": take the best existing
work, wire it in fast, spend our time on what only this game has (family modes, story, economy, villages).

## The rule (every lane, every stage)
0. **The survey is done once**: see `docs/OSS-SURVEY.md`. Do not rescan per task. Scan only when a NEW subsystem (>~1 day of work) is not covered there.
1. **Scan first for new subsystems (30 min max).** Before any task that builds a system (collision, pathfinding, animation, foliage, UI widget,
   audio, netcode, assets), search GitHub / npm / CC0 libraries. Write the result in `docs/oss/REGISTRY.md` (one row per candidate,
   including the rejected ones, so nobody repeats the search).
2. **Adopt if it fits.** Fit = solves >=80% of the need, licence OK, size OK, runs on iPhone Safari and in Node (shared code),
   maintained (release in the last 12 months or a very stable library), TypeScript types or easy to type.
3. **Wrap it.** One adapter module per library (`client/src/vendor/<name>.ts` or `shared/vendor/<name>.ts`); the rest of the game
   imports the adapter, never the library. Swapping or removing it must stay a one-file change.
4. **Pilot before you commit.** Replace ONE thing behind a flag, run the e2e and the 956x440 screenshots, compare with the
   hand-written code, then switch and delete the old code (no two systems side by side).
5. **Write the credit.** `docs/CREDITS.md` row for every asset and library: source URL, version, licence, date checked.

## Licence allowlist
- OK: MIT, Apache-2.0, BSD-2/3, ISC, CC0, OFL (fonts), zlib, MPL-2.0 (unmodified, as a dependency).
- Not OK: GPL / AGPL / LGPL (static), any CC-BY-NC / NC / ND, "free for personal use", unknown or missing licence, packs under a
  custom licence (e.g. Quaternius Asset License packs, see `docs/CREDITS.md`) unless the licence text allows commercial use and
  redistribution and is saved in `docs/oss/licences/`.
- CC-BY needs attribution in the in-game credits screen and `docs/CREDITS.md`; prefer CC0 when equal.
- Design rules still win: no firearms or gunpowder content (even in a pack), no photos of real people, RU/EN only, new sounds
  must be realistic, every file <= 4.2 MB.

## Safety and offline
- Self-host. No runtime CDN or remote asset (the game is an offline-capable PWA and family worlds must keep working).
- Pin exact versions, keep `package-lock.json`, `npm ci` only. A new dependency is a PR on its own, with the registry row, the
  maintainers, weekly downloads, and a look at its install scripts. Prefer well-known maintainers over tiny packages.
- `shared/` must not import `three` or browser code (root CI has no client deps). Libraries used by both server and client must be
  pure JS/WASM and deterministic, or live only in `client/`.
- WASM or big libraries: measure gzip size and cold start on the phone; budget total new JS+WASM per stage <= 400 KB gzip unless Lead approves.

## First candidates (mapped to the problems the owner reported) — verify in a pilot before adopting
| Problem | Candidate | Licence (checked in docs/oss) | Owner lane |
|---|---|---|---|
| Hero stuck in textures, collisions, camera through walls | three-mesh-bvh (capsule vs triangle BVH; has a character-movement example; also usable in Node) | MIT, verify in repo | WORLD |
| NPCs walk through buildings, teleport, chop air, no obstacle avoidance | recast-navigation-js (Recast/Detour WASM: navmesh, pathfinding, crowd, temporary obstacles; works in Node and the browser; three.js helper package) | MIT, verify | WORLD |
| Unreadable models (crocodile vs suitcase, grass as sticks, black squares) | Quaternius Stylized Nature MEGAKIT (110+ models, CC0), Quaternius/Kenney animal and prop packs (CC0) | CC0 per pack page; save a copy | ART (ChatGPT) |
| NPC work/sit/idle animations that look natural | Quaternius Universal Animation Library (CC0, humanoid clips) retargeted onto our rig | CC0, verify pack page | ART + WORLD |
| Stick / buttons feel, multi-touch | evaluate a mature virtual-joystick library (e.g. nipplejs) against our stick before keeping our own code | verify | Grok |
| Realistic tool sounds (axe, pick, footsteps) | CC0 field-recording libraries (Freesound CC0 filter, Sonniss GDC bundles are royalty-free but check the licence text) | per file | Grok audio |

Candidates are leads, not approvals: each row is confirmed by the lane in `docs/oss/REGISTRY.md` with the licence text saved.

## Who does what
- **Lead (Claude):** keeps this policy and the registry honest, reviews every new dependency PR, rejects look-alikes of existing code.
- **Each lane:** runs the scan before building; if you decide to build it yourself, write one line in the registry saying why no open-source option fit.
- **Owner:** may veto a library, never has to read the registry.

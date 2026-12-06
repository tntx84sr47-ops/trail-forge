# REPLY P1 stage 3 — offline & updates | Claude-B | 2026-12-03

**Status: IN REVIEW.** Base: `a16c799` + **REPLY-P1-stage2** patches (apply them first). HANDOFF line for the lead: `Claude-B | IN REVIEW: P1 stage 3 — SW offline (whole world cached after start), updates download only changed files (1.41 MB vs ~20 MB), "new version" plaque, version.json; check-offline.mjs green, K1 PWA e2e green, vitest 713/713. Next: P1 stage 4.`

## What
- **precache list:** `client/scripts/build-assets.mjs` writes `precache.json` — every file with a content hash and a group:
  - shell, 2.6 MB: JS / CSS / wasm / fonts / icon;
  - game, 15.4 MB: KTX2, models, UI art, data;
  - extra, 4.8 MB: music, software-GL WebP twins.
- **version file:** `client/vite.config.ts` emits `version.json` with the build sha.
- **service worker (`client/public/sw.js`):**
  - one cache per version;
  - install copies every unchanged file from the previous version's cache, then caches the shell;
  - the page then asks for the game group in the background, 2 at a time, pausing 15 s whenever a page starts;
  - the page itself comes from the cache (instant warm start, offline);
  - `Range` requests bypass the cache (Safari media).
- **page side (`client/src/pwa.ts`):**
  - the worker is registered only after the start scene is in;
  - `version.json` is checked 5 s after start and on return to the foreground (max every 10 min);
  - the plaque "A new version of the game is ready · Update" (RU/EN) — never an automatic reload;
  - "Update" makes the worker fetch the new page past the HTTP cache, then reloads;
  - a waiting worker of the page's own build is switched quietly.
- **Bugs found in the old worker:**
  - HTML came through the HTTP cache — Pages `max-age=600`, so a deploy showed up 10 min late;
  - every deploy wiped the cache, so players re-downloaded everything.

## Files
`client/public/sw.js`, `client/src/pwa.ts`, `client/src/i18n/{en,ru}.json` (+2 keys `pwa.update`, `pwa.update_go`), `client/src/style.css` (+2 rules `.pwa-update`), `client/vite.config.ts` (version plugin), `client/scripts/build-assets.mjs` (precache), `scripts/check-offline.mjs` (new), `docs/LOAD.md` ("ПОСЛЕ этапа 3"), `docs/load/after-stage3.json`, `docs/load/p1-update-plaque.png`.

## HOOKS
None (main.ts already calls `registerServiceWorker(__TF_BUILD_SHA__)`).

## Tests
- `node scripts/check-offline.mjs`:
  - first visit — 501/501 shell+game files cached in 16–21 s;
  - offline — game starts, far KTX2/GLB served from cache;
  - new deploy — plaque → Update → new worker controls, 501/501 in the new cache, downloaded **6 files / 1.41 MB**, 0 page errors.
- `PWA_URL=… playwright test k1-pwa core` — 2 passed. K1 was always skipped before: `PWA_URL` was not set.
- `tsc` root + client OK; `vitest` 713/713.
- `measure-load` Fast 4G (median of 3): cold 5.1 s, warm 2.55 s.
- **Not run:** real iPhone / Safari — please install to Home Screen, go offline, launch.

## Next (single action)
P1 stage 4: iPhone GPU memory budgets per quality, `webglcontextlost/restored`, 10-minute leak test.

## Suggestions
1. The plaque sits at the top and can cover the first-minutes tutorial toast; Grok may prefer a slot in the HUD layout.
2. Background world download is 15.4 MB: on a phone on cellular that is a lot. If the owner wants, warm only on Wi-Fi where `navigator.connection` exists (not on iOS), or add a setting "download the world for offline".

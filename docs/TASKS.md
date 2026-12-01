# Trail Frontier — master task checklist

Protocol: closed only with in-repo evidence (test name, `docs/shots/<id>-*.png`, or log). Mock ≠ done.

## P0–P6
- [x] Closed previously with evidence in docs/shots, docs/perf.json, vitest/playwright (see git history)

## P8 — In-game feedback (owner phone-first) — DO FIRST
- [x] **P8.1 Report problem** — pause menu button; packs screenshot + last 200 console lines + sanitized `__tf.state` + build sha + screen + quality into ≤6KB base64 code; Copy / Save screenshot / Copy error log
  - Evidence: test `tests/bug-report.test.ts`; shot `docs/shots/P8-report.png`
- [x] **P8.2 Global onerror toast** — «Error, tap to report»
  - Evidence: `window.onerror` → `hud.showErrorReportToast()` in `client/src/main.ts`
- [x] **P8.3 What's new + version**
  - Evidence: `data/changelog.json`; menu UI; shot `docs/shots/P8-whats-new.png`

## P9 — Safety & parental controls
- [x] **P9.1 Chat** — quick phrases/emoji only (`data/chat.json` RU/EN); no free text/links/uploads; nicknames from list
  - Evidence: `tests/parental.test.ts` free-text rejected
- [x] **P9.2 Profiles child/adult + parent PIN** (Hardcore, settings, purchases, external links)
  - Evidence: parental tests PIN gate; shot `docs/shots/P9-parental.png`
- [x] **P9.3 Break reminder 45m + quiet hours** (PIN-configurable)
  - Evidence: `tests/parental.test.ts` break/quiet
- [x] **P9.4 No analytics SDKs; Google Fonts local**
  - Evidence: no remote font/analytics URLs in client; fonts under `client/public/fonts/`
- [x] **P9.5 CI photo ban** — script rejects `*.jpg` >300KB outside allowlist
  - Evidence: `scripts/check-no-photos.mjs` in `npm test`

## P10 — Port legacy content
- [x] **P10.1 docs/PORTING.md** table old→new→status→evidence
- [x] **P10.2 data/*.json + shared/** for science, gear, horses, homestead, pets, natives
- [x] **P10.3 /legacy/** tower + Pets/Adam buttons — `legacy/index.html`

## P11 — Family parent+child
- [x] **P11.1 Co-op** shared base/storage; large child hints; Helper send goal/gift
  - Evidence: `tests/parental.test.ts` helper gift; shot `docs/shots/P11-coop-child.png`
- [x] **P11.2 Pet Luna** follow/fetch/find/help capture; feed/walk
  - Evidence: pet tick + `petCommand` tests
- [x] **P11.3 Photo mode** frames/stickers → Album in IndexedDB only
  - Evidence: `client/src/save/photo-album.ts`; shot `docs/shots/P11-photo.png` 844×390

## P12 — Audio, a11y, auto-quality
- [x] **P12.1 CC0 audio** wind/water/footsteps/birds/night/UI + 3 loop tracks; volume/mute; start after first touch
  - Evidence: `client/public/assets/audio/*`; `Ambience` unlocks on first pointerdown
- [x] **P12.2 A11y** text size, contrast, one-hand, colorblind, vibrate
  - Evidence: `tests/p12-a11y-audio.test.ts`
- [x] **P12.3 Auto quality** FPS 10s → high/med/low; battery <20% / background → 30fps saver
  - Evidence: auto-Q + batterySaver in `client/src/main.ts`; command tests

## Final delivery (after P8–P12)
- [x] Live game link + 5×1-min owner phone QA script — `docs/OWNER_QA.md`

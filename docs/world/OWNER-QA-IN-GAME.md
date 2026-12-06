# Owner/investor in-game QA — next publish

## Goal
Keep existing Pause → Report TFREPORT/console/screenshot and add an integrated checklist so the investor can mark expectations and file unexpected bugs *inside the game* on iPhone and MacBook M2 / 8GB Safari.

## Steps
1. Launch a **successfully published** Pages build; record its build SHA in Pause.
2. Go to **Pause → Report → QA · ✓ / ✕**. No external site or login.
3. Mark 24 expected features: ✓ pass; ✕ fail; — not applicable/not testable; ? not checked.
4. Record unexpected bug title, actual, expected, reproduction steps and severity.
5. Save device-local progress; Copy report (Markdown + existing TFREPORT code), Save JSON or save game canvas screenshot. Include system screenshot if WebGL screenshot appears blank.
6. Close overlay to keep playing; QA chip reopens checklist. On desktop, game/?qa=1 also activates it.

## Important
- iPhone PWA may have storage separate from Safari. Use the in-game Pause→Report entry on the installed app.
- Reports remain LOCAL until the tester manually copies/shares them. Never claim automatic Github issue creation, network upload or developer receipt.
- Progress is scoped by build SHA and browser/PWA; tests restart on new builds while old results stay stored.
- The overlay blocks gameplay taps while open. Close it to test movement.
- Check latest Claude Action-hold fix and outside-tap fix specifically, plus Bag/Craft first tap, screenshot and normal Report buttons.
- Pure Node tests are **not** proof of WebKit rendering or a green Pages release.

## Lead-owned hook summary
- main.ts: lazy-load ./labs/owner-qa and call mountOwnerQa() right after registerServiceWorker.
- hud.ts: inside the existing p === 'report' panel add QA button and listener dispatching tf:qa-open.
- Leave all other HUD behavior unchanged; hot-file hook changes are 3 narrow lines.

## Studio acceptance
Run Node test, root+client TypeScript, full Vitest, 956×440 touch emulator, then real iPhone PWA and MacBook M2 Safari. Preserve previously fixed tap-out and Action-hold behavior. Record successful Pages SHA before owner acceptance.
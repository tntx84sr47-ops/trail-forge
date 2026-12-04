# G43 candidate for Lead: Copy button next to the save code

File: `client/src/ui/hud.ts` menu Save handler (Lead's zone, not applied by me).

Why: `data-m="save"` fills `#saveBox` with a 40k+ character code. There is no Copy control (unlike Report `data-r="copy"` and Together `data-tg="copy"`). On a phone the player cannot select the whole string reliably. G30 already keeps the code inside the card (`.menu-card .save` in panels.css).

Proposed hook (Lead): after setting `box.textContent = game.state.saveCode`, ensure a button e.g. `<button type="button" data-copy-save>` exists next to `#saveBox` and calls the existing `copyText(game.state.saveCode)` helper (same as report). One click listener. Grok e2e `g43-long-scroll-safe` already asserts this button.

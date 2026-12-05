# G83 candidate — controls panel body English (Lead / GROK block)

## Status
- Menu entry uses `t('menu.controls')` → RU «Управление» (g80 PASS).
- Panel `h3` in `client/src/ui/hud.ts` ~2528 is hardcoded `Controls` (ignores `data-i18n`).
- Body literals: Look sense, Invert look Y, Button size, Opacity, Left-hand layout, Auto camera behind, Layout editor, Reset defaults.

## Ask
Lead: open `// ==== GROK:controls begin/end ====` around the controls `innerHTML` + binders, or replace with `t('controls.*')` keys.

## Evidence
Follow-up e2e can assert title once Lead wires i18n; until then g80 covers the menu label only.

# G81 candidate — parental panel body still English (Lead / GROK block)

## Status
- Menu + panel **title** already use `t('menu.parental')` → RU «Семья и PIN» (e2e g81 PASS).
- Panel **body** in `client/src/ui/hud.ts` (~2861–2888) is hardcoded EN:
  - `Set PIN` / `Unlock` / `Break min` / `Quiet` / `Co-op seat` / `Helper: goal|gift` / `Ack break`
  - a11y labels: `contrast` / `one-hand` / `colorblind` / `vibrate` / `text`
  - option values shown as raw `child` / `adult` / `parent`

## Ask
Lead: either
1. wrap the parental `innerHTML` in `// ==== GROK:parental begin/end ====` so Grok can L()/t() it, or
2. replace literals with `t('parental.*')` keys and add `ru.json` / `en.json` entries.

## Suggested keys
`parental.set_pin`, `parental.unlock`, `parental.break_min`, `parental.quiet`, `parental.seat`, `parental.helper_goal`, `parental.helper_gift`, `parental.ack_break`, `parental.a11y.*`, `parental.profile_child`, `parental.profile_adult`.

## Evidence
- `tests/e2e/g81-parental-ru.spec.ts` — title RU; documents EN body.
- Shot: `docs/shots/g81/956x440-ru-parental.png`

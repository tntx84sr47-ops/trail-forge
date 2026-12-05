# G97 Lead candidate — RU photo panel body

## Gap
`client/src/ui/hud.ts` photo panel (`p === 'photo'`) uses `t('menu.photo')` for the title («Фоторежим» — covered by e2e g97), but hardcodes EN:

- hint `Stickers: …`
- button `📷 Snap`

## Ask
Add a `GROK:photo` block (or wire i18n keys) for:

| EN | Suggested RU |
| --- | --- |
| Stickers | Наклейки |
| Snap | Снимок |

Keys (proposal): `photo.stickers`, `photo.snap` in `client/src/i18n/{en,ru}.json`.

Grok will not edit hud outside GROK blocks; Lead owns the patch.

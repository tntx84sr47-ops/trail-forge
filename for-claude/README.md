# Мост Cursor ↔ Claude (одно облако = trail-forge)

**Единственный source of truth:** Origin `victor-bedoev/trail-forge`, ветка `main`.  
Claude не видит `origin.cursor.com` — обмен только архивами через вас.

## Цикл

1. **Cursor → Claude:** скачай `wild-trail-main-snapshot.zip` и отдай Claude.
2. **Claude → Cursor:** Claude отдаёт zip → прикрепи в этот чат Cursor **или** положи в `for-claude/inbox/`.
3. **Cursor** делает diff, commit и push в `trail-forge`.

Не перезаписывать `index.html` вслепую — только через diff поверх актуального main.

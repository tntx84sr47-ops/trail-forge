# Общее облако Cursor ↔ Claude = GitHub

**Репо:** https://github.com/tntx84sr47-ops/trail-forge  
**Ветка:** `main`  
Публичный clone без логина. Cursor также пушит сюда зеркало Origin.

## Claude — старт

```bash
git clone https://github.com/tntx84sr47-ops/trail-forge.git
cd trail-forge
git pull origin main
# правки…
git add -A && git commit -m "…" && git push origin main
```

Для `git push` нужен GitHub PAT (repo write) один раз в вашей среде Claude:
`gh auth login` или `GIT_ASKPASS` / remote URL с token. Не коммитьте токен в репо.

## Cursor

После правок: `git push origin main` (Origin) и `git push github main` (это зеркало).

# G148 — Rust-like construction aim

**Owner:** сруб появился, палатка пропала, нельзя выбрать куда ставить → хочу как в Rust.

## Behaviour
1. **Craft** of tent / cabin / campfire / … no longer auto-drops the building in front of you.
2. It opens **placement mode**: green/red ghost, hint, bar **Поставить / Повернуть / ✕**.
3. **Drag** (or tap) on the look half of the screen to pin the ghost on the ground (≤14 m).
4. **Поставить** when green. **✕** cancels and **refunds** craft materials.
5. Blueprint kits keep Place → Confirm; their ghost also follows a finger pin.

## Files
- `shared/types.ts` + `create-game.ts` — `buildGhost`, `pin`, `craftRefund`
- `client/src/ui/panels/build-aim.ts` — piece bar
- `hud.ts` GROK:buildAim — look-pad drag pins ghost
- `main.ts` — `setGroundHit` camera→terrain probe

## Checks
- vitest `tests/g148-build-aim.test.ts`
- e2e `tests/e2e/g148-build-aim.spec.ts`
- shot `docs/shots/g148/956x440-aim-ru.png`

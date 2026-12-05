# G147 — Mount near only / dismount

**Owner:** «С коня слезть не возможно… садишься … независимо где он на карте»

## Fix
- `mount` no longer teleports the horse from ≤160 m. Need ≤4 m or toast `toast.horse_far`.
- `callHorse` still whistles within 160 m (separate).
- `#tf-mount`: Ride (≤6 m) / Call (6–160 m) / Dismount; fires on `pointerup` once (click swallowed) so Dismount does not remount.
- `dismount` clears the horse with `mounted: true`, not always `horses[0]`.

## Checks
- vitest `tests/g147-mount-near.test.ts`
- e2e `tests/e2e/g147-mount-dismount.spec.ts`
- shot `docs/shots/g147/956x440-ru.png`

# Client → shared/ API requests

Client uses only `createGame` / `command` / `tick` / `state` / `events` / `heightAt` / `canPlace`.
Until Claude lands `shared/`, `src/mock-game.ts` implements the full surface used by G1–G6.

## Shipped against mock (please mirror in shared/)

- Movement, look, jump, crouch, camera mode, character + clothing slots
- Hotbar, aim/fire capture events `{animalId, zone, distance, score}`
- Craft recipes, inventory stacks
- Build select/rotate/place/cancel + `canPlace` + materials + ward
- Mount/dismount horse, fauna/npc lists, weather, quality, family mode
- Panels: menu/pause/inventory/craft/build/journal/album
- Save export code string

## Still nice-to-have from shared/

1. Authoritative multiplayer / persistence
2. Real `data/recipes.json` + `data/buildables.json` loaders
3. Service worker / asset cache (Claude)
4. Strict tree / science economy hooks if needed later

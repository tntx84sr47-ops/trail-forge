# Stage 4 integration
Apply after Stage 2 (updated mob-lab.ts retains Bosses tab and adds Dungeons). `?moblab=1&dungeons=1` loads only via lazy import. Existing G4 fxlab remains untouched. No main/shared/server/terrain changes.

B1/W1 proposed visual-only hooks (identifiers are not assumed to exist in game):
```ts
const {DungeonRoom,createLantern,createDungeonProp} = await import('./mobs/dungeon-view');
const room = new DungeonRoom(dungeonId, authoritativePlacedModules);
scene.add(room.group);
room.setVisible(roomVisible); // caller's portal/chunk visibility
const lantern = createLantern(lanternId, authoredRadius);
scene.add(lantern.group);
lantern.setState(authoritativeVisualState);
lantern.update(dt);
// supply lantern.light and lantern.radius to the common lighting manager, not a new light.
```
`MurkField` / `createMurkDecals` are fixed-size pools (64 cards / 32 decals); place via world coordinates, supply actual light values, update once/frame, dispose on scene teardown. `createDungeonProp(id)` returns `setState(0..1)` for visual-only changes. Structural modules map to existing player BuildId; W1 must render/collide using authoritative player pieces. Special decor is not a new buildable material and is not a replacement for W1. `landmark` only for small lantern and lunar plate/altar. `palette.png` is reference; runtime derives exact 16 swatches as DataTexture; no external loader needed. No actual levels or gameplay. Append credits.

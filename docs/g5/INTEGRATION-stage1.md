# G5 Stage 1 — integration (B1 / second AI)
Base verified: eb3b36a57934bfe5742e4fde8537bf6f19b1df4f. No main/shared/server/UI files modified.

## Lab only
In `client/src/main.ts`, immediately before the final `requestAnimationFrame(frame);` (not the recursive call inside frame), the integrator should add:
```ts
if (new URLSearchParams(location.search).get('moblab') === '1') void import('./mobs/mob-lab').then(m => m.mountMobLab());
```
The independent lab overlays the game; for clean lab-only measurements integrator must additionally skip game RAF and detach game canvas (not done by G5). Lab renderer stats are its own scene only. No import or allocation in normal play until called.

## B1 visual attachment
```ts
const { createCreatureView } = await import('./mobs/creature-view');
const view = createCreatureView(visualId);
if (view) scene.add(view.group);
// after existing simulation updates world position/yaw:
view?.group.position.set(x, y, z);
if (view) view.group.rotation.y = yaw;
view?.setMode(family ? 'family' : 'hardcore');
view?.setState(visualClip, { speed: clipSpeed });
view?.setLight(light01);
view?.update(dt, camera);
// on removal:
view?.dispose();
```
Names x,y,z,yaw,visualId,visualClip,clipSpeed,light01, family are B1 placeholders, not existing game fields. No damage or AI hook is invented. The root must be attached to a THREE.Scene before update; call dispose on removal and disposeCreatureScene(scene) on teardown. A batch has capacity 64 per ID per scene. Caller owns visibility and lifecycle.

`Telegraphs` is one pooled InstancedMesh. Call `spawn` with authoritative attack shape, yaw, position, radius/length/angle, and timer; call `update(dt)` once/frame. Values in mobs.json are art placeholders, not combat balance. The plane is flat: place at heightAt(x,z); slope conformance still needed. Do not delay actual game attacks; synchronize the visual with B1's authoritative timer.

Credits: append lines in `docs/g5/CREDITS-stage1.md` to existing `docs/CREDITS.md` (no overwrite).

/**
 * GFX-NIGHTLIGHTS (LIVEOPS) — «fires and lanterns in the wet night». Rules and numbers: nightlights-model.ts.
 * Gathers the night's omni lights near the camera: the fires of the game state (camp, campfires, furnaces, the lit
 * story lantern) and every carried lantern in the scene (a 'tool:lantern' object in any figure's hand, at its glass,
 * moving with it). Draws nothing itself: GFX-WETGLINT and GFX-LITRAIN read `points()` / `lit()` beside the windows.
 * Off with `?nightlights=0`; `window.__tfNightlights` = {stats}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { fx } from './fx.ts';
import { NL, darkK, fireLight, firesOf, nearest, nightlightsOff, type NightLight } from './nightlights-model';

type Stats = { off: boolean; fires: number; lanterns: number; lights: number; dark: number };
export type NightLights = { stats: Stats; update(st: GameState, scene: THREE.Scene, camera: THREE.Camera): void; points(): readonly NightLight[]; lit(): number };

export function createNightLights(): NightLights {
  const off = typeof location !== 'undefined' && nightlightsOff(location.search);
  const stats: Stats = { off, fires: 0, lanterns: 0, lights: 0, dark: 0 };
  if (typeof window !== 'undefined') (window as unknown as { __tfNightlights: unknown }).__tfNightlights = { stats };
  if (off) return { stats, update() {}, points: () => [], lit: () => 0 };

  let hctx: { key: string; heightAt: (x: number, z: number) => number } | null = null;
  let fires: NightLight[] = [];
  let lanterns: THREE.Object3D[] = [];
  let out: NightLight[] = [];
  let scanAt = 0;
  let sig = '';
  const cam = new THREE.Vector3(), box = new THREE.Box3(), c = new THREE.Vector3();

  return {
    stats,
    points: () => out,
    lit: () => stats.dark,
    update(st, scene, camera) {
      stats.dark = +darkK(fx.day.value).toFixed(3);
      if (stats.dark < 0.01) { if (out.length) out = []; return; }
      camera.getWorldPosition(cam);
      const now = performance.now() / 1000;
      if (now >= scanAt) {
        scanAt = now + 2;
        const key = `${st.seed}|${st.mapId}|${st.worldV}`;
        if (!hctx || hctx.key !== key) hctx = { key, heightAt: createHeightContext(st.seed, st.mapId, st.worldV === 2 ? 2 : 1).heightAt };
        fires = nearest(firesOf(st), cam.x, cam.z).map((f) => fireLight(f, hctx!.heightAt(f.x, f.z)));
        lanterns = [];
        scene.traverse((o) => { if (o.name === 'tool:lantern') lanterns.push(o); });
      }
      // carried lanterns move every frame: their glass is the middle of their box
      const list: NightLight[] = [...fires];
      let nl = 0;
      for (const o of lanterns) {
        let vis = true;
        for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) { vis = false; break; }
        if (!vis || !o.parent) continue;
        box.setFromObject(o);
        if (box.isEmpty()) continue;
        box.getCenter(c);
        if (Math.hypot(c.x - cam.x, c.z - cam.z) > NL.nearM) continue;
        list.push({ x: c.x, y: c.y, z: c.z, nx: 0, nz: 0, w: NL.hand.w, g: hctx!.heightAt(c.x, c.z), k: NL.hand.k });
        nl++;
      }
      const s = list.map((l) => `${l.x.toFixed(2)},${l.y.toFixed(2)},${l.z.toFixed(2)}`).join(';');
      if (s !== sig) { sig = s; out = list; }
      Object.assign(stats, { fires: fires.length, lanterns: nl, lights: out.length });
    },
  };
}

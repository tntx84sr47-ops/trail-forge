/**
 * GFX-RAINSOAK (LIVEOPS) — «the world soaks in rain». Rules and numbers: rainsoak-model.ts.
 * Every lit, opaque material of the world's things (houses, roofs, fences, bridges, boulders, logs, boats, trees) goes
 * darker and glossier with fx.wet — the ground's own soak / dry curve — by porosity (1 − metalness). Only the materials'
 * colour / roughness / shininess values change: no shader recompiles, no draws. Characters and animals (GFX-48 gear
 * weather, the horse coat), the terrain (it soaks in its own shader), water and glowing or transparent materials are
 * left alone. A value another system sets meanwhile becomes the new dry base. Off on Low / battery saver and with
 * `?rainsoak=0` (everything back to dry). `window.__tfRainsoak` = {stats, wet(v)}.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { fx } from './fx.ts';
import { RS, darkK, porosity, rainsoakOff, soaks, wetRough } from './rainsoak-model';

type Lit = THREE.MeshStandardMaterial & THREE.MeshPhongMaterial;
type Rec = { mat: Lit; p: number; dryC: THREE.Color; lastC: THREE.Color; dryR: number; lastR: number; dryS: number; lastS: number };
type Stats = { off: boolean; on: boolean; mats: number; wet: number; applies: number; scans: number; ms: number };
export type RainSoak = { stats: Stats; update(st: GameState, scene: THREE.Scene): void };

export function createRainSoak(): RainSoak {
  const off = typeof location !== 'undefined' && rainsoakOff(location.search);
  const stats: Stats = { off, on: false, mats: 0, wet: 0, applies: 0, scans: 0, ms: 0 };
  let forced: number | null = null;
  if (typeof window !== 'undefined') (window as unknown as { __tfRainsoak: unknown }).__tfRainsoak = { stats, wet: (v: number | null) => { forced = v; } };
  if (off) return { stats, update() {} };
  const recs = new Map<THREE.Material, Rec>();
  const banned = new Set<THREE.Material>();
  let scanAt = 0;
  let applied = -1;

  const scan = (scene: THREE.Scene) => {
    const t0 = performance.now();
    const seen = new Set<THREE.Material>();
    const names: string[] = [];
    const visit = (o: THREE.Object3D, figure: boolean) => {
      names.unshift(o.name);
      const fig = figure || o.name.startsWith('char-') || !!o.userData.motionParts;
      const m = (o as THREE.Mesh).material;
      if ((o as THREE.Mesh).isMesh && m) {
        for (const mat of Array.isArray(m) ? m : [m]) {
          if (seen.has(mat)) { if (fig) banned.add(mat); continue; }
          seen.add(mat);
          const lm = mat as Lit;
          const em = lm.emissive ? Math.max(lm.emissive.r, lm.emissive.g, lm.emissive.b) * (lm.emissiveIntensity ?? 1) : 0;
          if (fig) banned.add(mat);
          if (!recs.has(mat) && soaks({ names, figure: fig, type: mat.type, transparent: mat.transparent, emissive: em })) {
            const c = lm.color.clone();
            recs.set(mat, { mat: lm, p: porosity(lm.metalness ?? 0), dryC: c, lastC: c.clone(), dryR: lm.roughness ?? 1, lastR: lm.roughness ?? 1, dryS: lm.shininess ?? 30, lastS: lm.shininess ?? 30 });
          }
        }
      }
      for (const ch of o.children) visit(ch, fig);
      names.shift();
    };
    visit(scene, false);
    for (const mat of banned) { const r = recs.get(mat); if (r) { restore(r); recs.delete(mat); } } // shared with a figure: hands off
    for (const [mat, r] of recs) if (!seen.has(mat)) { restore(r); recs.delete(mat); } // gone from the scene
    stats.mats = recs.size;
    stats.scans++;
    stats.ms = +(performance.now() - t0).toFixed(1);
  };

  const restore = (r: Rec) => apply(r, 0);
  const apply = (r: Rec, w: number) => {
    const m = r.mat;
    if (!m.color.equals(r.lastC)) r.dryC.copy(m.color); // someone else set it: that is the new dry colour
    m.color.copy(r.dryC).multiplyScalar(darkK(w, r.p));
    r.lastC.copy(m.color);
    if (m.roughness !== undefined && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
      if (m.roughness !== r.lastR) r.dryR = m.roughness;
      m.roughness = wetRough(r.dryR, w, r.p);
      r.lastR = m.roughness;
    }
    if ((m as THREE.MeshPhongMaterial).isMeshPhongMaterial) {
      if (m.shininess !== r.lastS) r.dryS = m.shininess;
      m.shininess = r.dryS * (1 + (RS.shineK - 1) * w * r.p);
      r.lastS = m.shininess;
    }
  };

  return {
    stats,
    update(st, scene) {
      const now = performance.now() / 1000;
      const allowed = !(st.quality === 'low' || st.batterySaver);
      const w = allowed ? Math.max(0, Math.min(1, forced ?? fx.wet.value)) : 0;
      if (w <= 0 && applied <= 0) { stats.on = false; stats.wet = 0; return; } // dry and already dry: nothing to do
      if (now >= scanAt) {
        scanAt = now + RS.scanS;
        scan(scene);
        applied = -1; // new things get the current wetness
      }
      if (Math.abs(w - applied) >= RS.step || (w === 0 && applied !== 0)) {
        for (const r of recs.values()) apply(r, w);
        applied = w;
        stats.applies++;
      }
      stats.on = w > 0;
      stats.wet = +w.toFixed(3);
    },
  };
}

/**
 * WORLD W-C3c — damaged buildings shed chunks. Cosmetic tier: when a village building's (or a player build's) hp
 * drops, a few wall pieces break off one side and fall (a plank / stone panel fractured 2.5D by three-pinata, via
 * ./fracture.ts). The rules keep their own damage (raids, sieges, rights.ts); nothing here changes hp. Quest sites
 * and landmarks keep their very high durability, so they rarely shed anything. Family never damages landmarks.
 */
import * as THREE from 'three';
import type { GameState } from '../../../shared/types.ts';
import { SOLID_R } from '../../../shared/world/village-solids.ts';
import { pieces, prewarm, type FractureSpec } from './fracture';
import { PieceFx } from './pieces';

type Mat = 'wood' | 'stone';
const STONE_TYPES = new Set(['tower', 'wall', 'gate', 'shrine', 'forge', 'well', 'hall']);

const spec = (m: Mat): FractureSpec => ({
  make: () => (m === 'wood' ? new THREE.BoxGeometry(1.1, 0.8, 0.12) : new THREE.BoxGeometry(0.9, 0.7, 0.22)),
  count: m === 'wood' ? 6 : 8,
  seed: m === 'wood' ? 211 : 223,
  mode: '2.5D',
});

const MATS: Record<Mat, THREE.Material[]> = {
  wood: [new THREE.MeshLambertMaterial({ color: 0x7a5636 }), new THREE.MeshLambertMaterial({ color: 0xc89c68 })],
  stone: [new THREE.MeshLambertMaterial({ color: 0x8c8780 }), new THREE.MeshLambertMaterial({ color: 0xb0a99c })],
};

/** Shed pieces once hp fell this much (fraction of max) since the last shed. */
const STEP = 0.04;
const MAX_PER_FRAME = 2;

export class WallChunks {
  private readonly fx = new PieceFx(5, 1.2);
  readonly group = this.fx.group;
  private readonly last = new Map<string, number>();
  readonly stats = { sheds: 0, pieces: 0, fallback: 0 };

  constructor() {
    prewarm('wall-wood', spec('wood'));
    prewarm('wall-stone', spec('stone'));
  }

  /** Watch building hp; shed chunks where it dropped. `near` limits it to what the player can see. */
  update(state: GameState, dt: number, heightAt: (x: number, z: number) => number, near: { x: number; z: number }): void {
    let shed = 0;
    const seen = (id: string, type: string, x: number, z: number, hp: number, maxHp: number, r: number) => {
      const prev = this.last.get(id); // hp at the last shed (or when first seen)
      if (prev === undefined || hp > prev) {
        this.last.set(id, hp); // first seen, or repaired: count from here
        return;
      }
      if (prev - hp < STEP * Math.max(1, maxHp)) return; // not enough damage yet since the last shed
      this.last.set(id, hp);
      if (shed >= MAX_PER_FRAME || Math.hypot(x - near.x, z - near.z) > 90) return;
      const mat: Mat = STONE_TYPES.has(type) ? 'stone' : 'wood';
      const ps = pieces(`wall-${mat}`, spec(mat));
      if (!ps || !ps.length) {
        this.stats.fallback++;
        return;
      }
      // the side facing the player (that is where it is seen), with a little deterministic spread
      const a = Math.atan2(near.x - x, near.z - z) + Math.sin(hp * 12.9898 + x) * 0.6;
      const out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const at = new THREE.Vector3(x + out.x * r, heightAt(x + out.x * r, z + out.z * r) + 1.1 + Math.abs(Math.sin(hp + z)) * 0.8, z + out.z * r);
      const quat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
      this.stats.pieces += this.fx.spawn(ps, MATS[mat], at, { quat, push: 0.8, lift: 1.6, away: out.clone().multiplyScalar(2.2) });
      this.stats.sheds++;
      shed++;
    };
    for (const v of state.villages ?? [])
      for (const b of v.buildings) if (b.stage === 'done') seen(b.id, b.type, b.x, b.z, b.hp, b.maxHp, (SOLID_R[b.type] ?? 1.6) * 0.95);
    for (const b of state.builds ?? []) {
      const bb = b as { id: string; type?: string; kind?: string; x: number; z: number; hp?: number; maxHp?: number };
      if (typeof bb.hp === 'number') seen(bb.id, String(bb.type ?? bb.kind ?? ''), bb.x, bb.z, bb.hp, bb.maxHp ?? 100, 1.2);
    }
    this.fx.update(dt, heightAt);
  }

  get active(): number {
    return this.fx.active;
  }
}

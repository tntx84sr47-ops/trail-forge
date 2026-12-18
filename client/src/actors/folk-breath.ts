/**
 * GFX-50 (ITEMS/GFX) «breath in the cold», client side: collects the hero, Jacqueline, Adam and the horses each frame,
 * runs folk-breath-model's breathStep and emits the puffs through the shared particle pool (combat/kick-fx, read-only
 * use of its public emit). 0 new draws; at most PER_S puffs per second. `?folkbreath=0` turns it off.
 * GFX-59/60: the other family members in a room breathe too: net/remote-held.ts fills `remoteBreathers` with their rigs.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { breathStep, type Kind, type Subject } from './folk-breath-model.ts';
import { kickFx } from '../combat/kick-fx';
import { snowUniform } from '../render/snowline.ts';

const PER_S = 6;
const tmp = new THREE.Vector3();

export const folkBreathStats = {
  puffs: 0,
  cold: 0,
  last: '' as string,
  by: {} as Record<string, number>,
  /** mouth heights (m above the feet) from the head bones of the hero / Jacqueline / Adam, last seen */
  h: {} as Record<string, number>,
  /** QA (e2e shots): everyone breathes on the next frame. */
  qaNow: null as null | (() => void),
};

/** GFX-60: other members' avatars (filled each frame by net/remote-held.ts): rig root, adult or child, riding, swimming. */
export const remoteBreathers = new Map<string, { root: THREE.Object3D; kind: Kind; mounted: boolean; swimming: boolean }>();

export function folkBreathOn(): boolean {
  try {
    return typeof location === 'undefined' || new URLSearchParams(location.search).get('folkbreath') !== '0';
  } catch {
    return true;
  }
}

export class FolkBreath {
  private readonly on = folkBreathOn();
  private readonly timers = new Map<string, number>();
  private readonly prev = new Map<string, { x: number; z: number }>();
  private allowance = 0;
  private last = -1;
  private readonly heads = new WeakMap<THREE.Object3D, { bone: THREE.Object3D | null; at: number }>();

  /**
   * The mouth height above the root, from the rig's 'gear-hat' anchor (the crown of the head on the hero, Jacqueline and
   * Adam rigs) minus a face; a 'head' bone when a rig has one. Re-found every ~5 s: rigs swap when the model loads.
   */
  private mouthUp(r: THREE.Object3D | undefined, now: number, child = false): number | undefined {
    if (!r) return undefined;
    let c = this.heads.get(r);
    if (!c || now - c.at > 5000) {
      let bone: THREE.Object3D | null = null;
      r.traverse((o) => { if (!bone && o.name === 'gear-hat') bone = o; });
      if (!bone) r.traverse((o) => { if (!bone && (o as THREE.Bone).isBone && /head$/i.test(o.name.replace(/[^a-z]/gi, ''))) bone = o; });
      this.heads.set(r, (c = { bone, at: now }));
    }
    if (!c.bone) return undefined;
    const ry = r.getWorldPosition(tmp).y;
    const b = c.bone as THREE.Object3D;
    return b.getWorldPosition(tmp).y - ry - (b.name === 'gear-hat' ? (child ? 0.12 : 0.15) : -0.04);
  }

  constructor() {
    if (this.on && typeof window !== 'undefined') {
      (window as unknown as { __tfFolkBreath?: typeof folkBreathStats }).__tfFolkBreath = folkBreathStats;
      folkBreathStats.qaNow = () => { for (const k of this.timers.keys()) this.timers.set(k, 0); this.allowance = PER_S; };
    }
  }

  /** `people`: the hero, Jacqueline and Adam roots (as GearWear gets them). */
  step(people: ReadonlyArray<THREE.Object3D | undefined>, state: GameState): void {
    const now = typeof performance === 'undefined' ? Date.now() : performance.now();
    const dt = this.last < 0 ? 0 : (now - this.last) / 1000;
    this.last = now;
    if (!this.on || !kickFx.on || !(dt > 0)) return;
    const d = Math.min(dt, 0.25);
    const subs: Subject[] = [];
    const add = (uid: string, kind: Kind, x: number, y: number, z: number, yaw: number, extra: Partial<Subject> = {}) => {
      const p = this.prev.get(uid);
      const speed = p ? Math.hypot(x - p.x, z - p.z) / d : 0;
      this.prev.set(uid, { x, z });
      subs.push({ uid, kind, x, y, z, yaw, speed: Math.min(speed, 20), ...extra });
      if (extra.mouthUp !== undefined) folkBreathStats.h[uid] = Math.round(extra.mouthUp * 100) / 100;
    };
    const pl = state.player;
    const mounted = !!pl.mounted || (state.horses ?? []).some((h) => h.mounted);
    // the drawn hero: its root sits at the feet (state position.y is the body, not the feet)
    const hr = people[0];
    const hp = hr ? hr.getWorldPosition(tmp) : null;
    const hx = hp ? hp.x : pl.position.x, hy = hp ? hp.y : pl.position.y, hz = hp ? hp.z : pl.position.z;
    add('hero', 'adult', hx, hy, hz, pl.yaw, { mounted, swimming: !!pl.swimming, mouthUp: this.mouthUp(hr, now) });
    const kinds: Kind[] = ['adult', 'child', 'child']; // the hero; Jacqueline (9) and Adam (the toddler) breathe smaller puffs
    for (let i = 1; i < people.length; i++) {
      const r = people[i];
      if (!r || !r.visible) continue;
      const up = this.mouthUp(r, now, true);
      r.getWorldPosition(tmp);
      add(i === 1 ? 'jacqueline' : 'adam', kinds[i] ?? 'adult', tmp.x, tmp.y, tmp.z, r.rotation.y, { mouthUp: up });
    }
    for (const [id, m] of remoteBreathers) {
      if (!m.root.parent || !m.root.visible) continue;
      const up = this.mouthUp(m.root, now, m.kind === 'child');
      m.root.getWorldPosition(tmp);
      add(`remote:${id}`, m.kind, tmp.x, tmp.y, tmp.z, m.root.rotation.y, { mouthUp: up, mounted: m.mounted, swimming: m.swimming });
    }
    for (const h of state.horses ?? []) {
      if (!Number.isFinite(h.x + h.z)) continue;
      add(`horse:${h.id}`, 'horse', h.x, Number.isFinite(h.y) ? h.y : kickFx.height(h.x, h.z), h.z, h.yaw);
    }
    this.allowance = Math.min(PER_S, this.allowance + d * PER_S);
    const u = snowUniform.value;
    const r = breathStep(subs, d, u.x, u.y, state.weather, this.timers, pl.position.x, pl.position.z, Math.floor(this.allowance));
    folkBreathStats.cold = r.cold;
    for (const p of r.puffs) {
      kickFx.emit('breath', p.x, p.y, p.z, p.n, p.scale);
      this.allowance -= 1;
      folkBreathStats.puffs++;
      folkBreathStats.by[p.uid] = (folkBreathStats.by[p.uid] ?? 0) + 1;
      folkBreathStats.last = p.uid;
    }
  }
}

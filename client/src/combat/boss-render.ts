/**
 * B1 stage 2 — draws the bosses of `state.combat.bosses` with the G7 boss views, shows their telegraphs and plays
 * the A3 boss voices. View only: every rule lives in shared/combat/bosses.ts.
 */
import * as THREE from 'three';
import type { GameEvent, GameState } from '../../../shared/types.ts';
import type { BossMode } from '../../../shared/combat/bosses.ts';
import { createBossView, type BossView, type BossClip } from '../mobs/boss-view';
import { Telegraphs } from '../mobs/telegraphs';
import { a3Player } from '../audio/a3-player';
import { A3_IDS, type A3SoundId } from '../audio/a3-defs';
import artJson from '../../../data/art-manifest/bosses.json';
import {ThornMushroomRender} from '../render/gfx/thorn-mushrooms';

const SOUNDS: Record<string, string[]> = Object.fromEntries((artJson as { bosses: { id: string; soundIds: string[] }[] }).bosses.map((b) => [b.id, b.soundIds]));
const isA3 = (id: string | undefined): id is A3SoundId => !!id && (A3_IDS as readonly string[]).includes(id);

const CLIP: Record<BossMode, BossClip> = {
  idle: 'idle',
  approach: 'idle',
  telegraph: 'telegraph',
  attack: 'attack',
  recover: 'idle',
  stagger: 'stagger',
  phase: 'phase_change',
  calmed: 'calmed',
  defeated: 'defeated',
};

export class BossRender {
  private readonly views = new Map<string, BossView>();
  private readonly tele: Telegraphs;
  private readonly root = new THREE.Group();
  private readonly heightAt: (x: number, z: number) => number;
  private readonly thorn:ThornMushroomRender;

  constructor(scene: THREE.Scene, heightAt: (x: number, z: number) => number) {
    this.heightAt = heightAt;
    this.root.name = 'b1-bosses';
    scene.add(this.root);
    this.tele = new Telegraphs(scene);
    this.thorn = new ThornMushroomRender(this.root,heightAt);
  }

  handle(ev: GameEvent, state: GameState): void {
    if (ev.type !== 'boss') return;
    const pos = { x: ev.x, y: this.heightAt(ev.x, ev.z) + 1.5, z: ev.z };
    const snd = SOUNDS[ev.boss] ?? [];
    const find = (part: string): A3SoundId | undefined => snd.find((s) => s.endsWith(part) && isA3(s)) as A3SoundId | undefined;
    if (ev.name === 'telegraph' && ev.shape) {
      this.tele.spawn({ shape: ev.shape, x: ev.x, y: this.heightAt(ev.x, ev.z), z: ev.z, yaw: ev.yaw, radius: ev.radius ?? 3, length: ev.length ?? 6, angle: ev.angle ?? 1.2, duration: ev.dur ?? 2, family: state.familyMode });
      const id = find('_telegraph');
      if (id) a3Player.play(id, { position: pos, duration: ev.dur });
      return;
    }
    const part = ev.name === 'attack' ? '_attack' : ev.name === 'stagger' ? '_stagger' : ev.name === 'phase' ? '_phase_change' : ev.name === 'calmed' ? '_calmed' : ev.name === 'defeated' ? '_victory' : ev.name === 'hit' ? '_contact' : '';
    const id = part ? find(part) : undefined;
    if (id) a3Player.play(id, { position: pos });
  }

  update(state: GameState, dt: number, cam: THREE.Camera): void {
    const bosses = state.combat?.bosses ?? [];
    const alive = new Set<string>();
    for (const b of bosses) {
      alive.add(b.uid);
      let v = this.views.get(b.uid);
      if (!v) {
        const nv = createBossView(b.id);
        if (!nv) continue;
        v = nv;
        this.views.set(b.uid, v);
        this.root.add(v.group);
      }
      v.group.position.set(b.x, b.y, b.z);
      v.group.rotation.y = b.yaw;
      v.setMode(state.familyMode ? 'family' : 'hardcore');
      v.setPhase(b.phase);
      v.setState(CLIP[b.mode] ?? 'idle');
      v.setMeter(b.barMax > 0 ? b.bar / b.barMax : 0);
      v.update(dt, cam);
    }
    for (const [uid, v] of this.views) {
      if (alive.has(uid)) continue;
      v.dispose();
      this.views.delete(uid);
    }
    this.thorn.update(state);
    this.tele.update(dt);
  }

  get count(): number {
    return this.views.size;
  }

  dispose(): void {
    for (const v of this.views.values()) v.dispose();
    this.views.clear();
    this.thorn.dispose();
    this.tele.dispose();
    this.root.removeFromParent();
  }
}

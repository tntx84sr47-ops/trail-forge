/**
 * B1 K3 — Family calm effects instead of numbers: a small "✨" floats over a creature that was calmed a bit, "💤" when
 * it is fully calmed. DOM only (no draw calls), at most 6 at once, follows the creature, 0.9 s each.
 */
import * as THREE from 'three';
import { feelStats } from './feel';

const MAX = 6;
const LIFE = 0.9;

interface Mark {
  uid: string;
  el: HTMLDivElement;
  t: number;
  lift: number;
  /** Fixed world spot (B1 K6 capture marks over animals drawn by another lane). */
  at?: THREE.Vector3;
}

export class CalmMarks {
  private readonly layer: HTMLDivElement;
  private readonly marks: Mark[] = [];
  private readonly tmp = new THREE.Vector3();

  constructor() {
    this.layer = document.createElement('div');
    this.layer.id = 'b1CalmMarks';
    Object.assign(this.layer.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '60', overflow: 'hidden' });
    document.body.appendChild(this.layer);
  }

  /** A mark at a fixed world spot (B1 K6: over an animal; the herd renderer is not in this lane). */
  addAt(x: number, y: number, z: number, text: string): void {
    this.add('@', text, false);
    const m = this.marks[this.marks.length - 1]!;
    m.at = new THREE.Vector3(x, y, z);
    m.lift = 0.4;
  }

  add(uid: string, text: string, boss: boolean): void {
    if (this.marks.length >= MAX) this.marks.shift()!.el.remove();
    const el = document.createElement('div');
    el.className = 'b1-calm-mark';
    el.textContent = text;
    Object.assign(el.style, {
      position: 'absolute',
      left: '0',
      top: '0',
      font: `${boss ? 30 : 22}px system-ui, sans-serif`,
      textShadow: '0 1px 3px rgba(60,40,10,.45)',
      willChange: 'transform, opacity',
    });
    this.layer.appendChild(el);
    this.marks.push({ uid, el, t: LIFE, lift: boss ? 3.6 : 1.5 });
    feelStats.marks++;
  }

  private readonly sources: ((uid: string) => THREE.Vector3 | null)[] = [];

  /** A renderer that can say where a creature is drawn (mob-render, boss-render). */
  track(posOf: (uid: string) => THREE.Vector3 | null): void {
    this.sources.push(posOf);
  }

  private posOf(uid: string): THREE.Vector3 | null {
    for (const f of this.sources) {
      const p = f(uid);
      if (p) return p;
    }
    return null;
  }

  /** Follow each creature and fade; call once per frame. */
  update(dt: number, cam: THREE.Camera): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (this.marks.length) cam.updateMatrixWorld(); // S-235cd70: the rig moved the camera this frame; project with this frame's view, not last frame's
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i]!;
      m.t -= dt;
      const p = m.at ?? this.posOf(m.uid);
      if (m.t <= 0 || !p) {
        m.el.remove();
        this.marks.splice(i, 1);
        continue;
      }
      const u = 1 - m.t / LIFE;
      this.tmp.set(p.x, p.y + m.lift + u * 0.8, p.z).project(cam);
      const vis = this.tmp.z < 1;
      m.el.style.opacity = vis ? String(Math.min(1, u * 5) * Math.min(1, m.t * 3)) : '0';
      m.el.style.transform = `translate(${((this.tmp.x + 1) / 2) * w}px, ${((1 - this.tmp.y) / 2) * h}px) translate(-50%, -50%)`;
    }
  }

  dispose(): void {
    this.layer.remove();
  }
}

let shared: CalmMarks | null = null;
/** One layer for mobs and bosses. */
export function calmMarks(): CalmMarks {
  return (shared ??= new CalmMarks());
}

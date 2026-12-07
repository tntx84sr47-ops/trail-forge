/**
 * WQ3 H5a — the lead rope: a sagging line from the hero's hand to the first led horse's head and from each horse to the
 * next one in the string (shared/world/horse-lead.ts). One line per rope segment, 10 points each, reused every frame;
 * nothing is drawn when nobody leads a horse. Every member's rope is drawn (positions from the replicated state).
 */
import * as THREE from 'three';
import type { GameState } from '@shared/index.ts';

const PTS = 10;
const SAG = 0.45;

export class HorseRopes {
  readonly group = new THREE.Group();
  readonly stats = { segments: 0 };
  private lines: THREE.Line[] = [];
  private mat = new THREE.LineBasicMaterial({ color: 0xc8a46a });

  private line(i: number): THREE.Line {
    let l = this.lines[i];
    if (!l) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PTS * 3), 3));
      l = new THREE.Line(g, this.mat);
      l.frustumCulled = false;
      this.lines.push(l);
      this.group.add(l);
    }
    l.visible = true;
    return l;
  }

  update(state: GameState): void {
    const lead = state.horseLife?.lead;
    let n = 0;
    if (lead) {
      for (const pid in lead) {
        const body = pid === state.activeId ? state.player : state.slices[pid]?.player;
        if (!body) continue;
        const b = body.position;
        // hand height: a bit lower on foot, the rider's hand when mounted
        let ax = b.x, ay = b.y + (body.mounted ? 1.3 : 0.15), az = b.z;
        for (const hid of lead[pid]!) {
          const h = state.horses.find((q) => q.id === hid);
          if (!h) continue;
          const bx = h.x + Math.sin(h.yaw) * 1.1, by = h.y + 1.45, bz = h.z + Math.cos(h.yaw) * 1.1; // the halter
          const arr = (this.line(n++).geometry.getAttribute('position') as THREE.BufferAttribute);
          for (let k = 0; k < PTS; k++) {
            const t = k / (PTS - 1);
            arr.setXYZ(k, ax + (bx - ax) * t, ay + (by - ay) * t - SAG * 4 * t * (1 - t), az + (bz - az) * t);
          }
          arr.needsUpdate = true;
          ax = h.x - Math.sin(h.yaw) * 0.9; // the next horse is tied to this one's saddle
          ay = h.y + 1.2;
          az = h.z - Math.cos(h.yaw) * 0.9;
        }
      }
    }
    for (let i = n; i < this.lines.length; i++) this.lines[i]!.visible = false;
    this.stats.segments = n;
  }
}

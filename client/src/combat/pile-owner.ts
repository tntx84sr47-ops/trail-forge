/**
 * S-03cb5b1 — playing together, a boss pile that belongs to another member (CQ4-4: only its owner picks it up,
 * shared/combat/boss-pile.ts) is drawn dimmer with a small tag "<name>'s loot" / «Добыча: <name>», so nobody walks over
 * it expecting to take it. Own piles and old owner-less piles look as before. The drop renderer (client/src/world/drops.ts)
 * calls `markPile` once per pile per frame (one marked hook line); names come from the room roster (main.ts binds them).
 */
import * as THREE from 'three';
import type { GameState, GroundDrop } from '../../../shared/types.ts';
import { foreignOwner, ownerTag } from './pile-owner-rule';
import { getLocale } from '../i18n';

export const FOREIGN_OPACITY = 0.45;
export const pileOwnerStats = { foreign: 0, tags: 0 };

let nameOf: (id: string) => string | null = () => null;
/** main.ts: the room roster's display name of a member. */
export function setPileNames(fn: (id: string) => string | null): void {
  nameOf = fn;
}

const dimCache = new Map<THREE.Material, THREE.Material>();
function dimmed(m: THREE.Material): THREE.Material {
  let d = dimCache.get(m);
  if (!d) {
    d = m.clone();
    d.transparent = true;
    d.opacity = (m.opacity ?? 1) * FOREIGN_OPACITY;
    d.depthWrite = false;
    dimCache.set(m, d);
  }
  return d;
}

function tagSprite(text: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const x = c.getContext('2d')!;
  x.fillStyle = 'rgba(40,30,20,0.72)';
  x.beginPath();
  x.roundRect(4, 8, 248, 48, 20);
  x.fill();
  x.fillStyle = '#ffe9b8';
  x.font = '600 26px system-ui, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text.length > 18 ? text.slice(0, 17) + '…' : text, 128, 33);
  const tex = new THREE.CanvasTexture(c);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(1.8, 0.45, 1);
  s.position.set(0, 1.0, 0);
  s.name = 'b1PileTag';
  return s;
}

type Marked = { key: string; orig: Map<THREE.Mesh, THREE.Material | THREE.Material[]>; tag: THREE.Sprite | null };

/** Every frame for each drawn pile: dim + tag when it is another member's, restore when it is not (cheap when unchanged). */
export function markPile(v: THREE.Group, d: GroundDrop, state: GameState): void {
  const owner = foreignOwner(state, d);
  const ru = getLocale() === 'ru';
  const key = owner ? `${owner}|${nameOf(owner) ?? ''}|${ru ? 'ru' : 'en'}` : '';
  const ud = v.userData as { b1Pile?: Marked };
  const was = ud.b1Pile;
  if ((was?.key ?? '') === key) return;
  // undo the old look
  if (was) {
    for (const [mesh, mat] of was.orig) mesh.material = mat;
    if (was.tag) {
      v.remove(was.tag);
      was.tag.material.map?.dispose();
      was.tag.material.dispose();
      pileOwnerStats.tags--;
    }
    pileOwnerStats.foreign--;
    delete ud.b1Pile;
  }
  if (!owner) return;
  const orig = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  v.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    orig.set(mesh, mesh.material);
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(dimmed) : dimmed(mesh.material);
  });
  let tag: THREE.Sprite | null = null;
  if (typeof document !== 'undefined') {
    tag = tagSprite(ownerTag(nameOf(owner), ru));
    v.add(tag);
    pileOwnerStats.tags++;
  }
  pileOwnerStats.foreign++;
  ud.b1Pile = { key, orig, tag };
}

/** A pile view is removed: keep the counters right. */
export function unmarkPile(v: THREE.Group): void {
  const was = (v.userData as { b1Pile?: Marked }).b1Pile;
  if (!was) return;
  pileOwnerStats.foreign--;
  if (was.tag) {
    was.tag.material.map?.dispose();
    was.tag.material.dispose();
    pileOwnerStats.tags--;
  }
}

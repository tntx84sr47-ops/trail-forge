/**
 * GFX-29 (ITEMS/GFX): what cooks on the fire (fire-cook-model.ts). Three small props, built once and placed on the
 * campfire the hero cooks at: a spit on two forked sticks with meat strips (jerky), a flat hot stone at the fire's edge
 * with a loaf (bread), a tripod with a small pot (resin, waxed leather, other campfire recipes). The food's own material
 * browns with the current unit's doneness; the spit turns slowly. Only one prop is shown at a time, only while cooking.
 * Cost: one small group (≤ 8 meshes) while cooking, nothing otherwise. Off with ?firecook=0. QA: window.__tfFireCook.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { cookingNow, doneColor, type CookLook, type Cooking } from './fire-cook-model.ts';

export function fireCookOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('firecook') !== '0';
}

const WOOD = 0x6b4a2c;
const STONE = 0x6f6a63;
const IRON = 0x2e2c2a;

function mat(color: number, rough = 0.85, metal = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}
function stick(len: number, r = 0.022): THREE.Mesh {
  return new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, len, 6), mat(WOOD));
}

type Prop = { root: THREE.Group; food: THREE.MeshStandardMaterial; turn?: THREE.Object3D };

/** Spit: two forked uprights outside the stone ring, a crossbar at 0.62 m with three meat strips hanging from it. */
function spit(): Prop {
  const root = new THREE.Group();
  const food = mat(doneColor('spit', 0), 0.7);
  for (const sx of [-1, 1]) {
    const up = stick(0.72, 0.026);
    up.position.set(sx * 0.56, 0.36, 0);
    root.add(up);
    for (const f of [-1, 1]) {
      const fork = stick(0.12, 0.016);
      fork.position.set(sx * 0.56 + f * 0.03, 0.75, 0);
      fork.rotation.z = f * 0.5;
      root.add(fork);
    }
  }
  const turn = new THREE.Group();
  turn.position.y = 0.66;
  const bar = stick(1.3, 0.016);
  bar.rotation.z = Math.PI / 2;
  turn.add(bar);
  for (const x of [-0.2, 0, 0.2]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.2, 0.025), food);
    strip.position.set(x, -0.1, 0);
    strip.rotation.y = x * 2;
    turn.add(strip);
  }
  root.add(turn);
  return { root, food, turn };
}

/** Loaf: a flat stone at the fire's edge (on the embers' side) with a round loaf on it. */
function loaf(): Prop {
  const root = new THREE.Group();
  const food = mat(doneColor('loaf', 0), 0.8);
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.05, 9), mat(STONE, 0.95));
  slab.position.set(0.2, 0.16, 0.05);
  slab.rotation.z = -0.12;
  const bread = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8).scale(1.15, 0.6, 0.95), food);
  bread.position.set(0.2, 0.25, 0.05);
  root.add(slab, bread);
  return { root, food };
}

/** Pot: three sticks leaning into a tripod over the fire, an iron pot hanging under the top with its contents showing. */
function pot(): Prop {
  const root = new THREE.Group();
  const food = mat(doneColor('pot', 0), 0.45);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const leg = stick(1.0, 0.02);
    leg.position.set(Math.cos(a) * 0.3, 0.46, Math.sin(a) * 0.3);
    leg.rotation.set(-Math.sin(a) * 0.55, 0, Math.cos(a) * 0.55); // tops lean in over the fire
    root.add(leg);
  }
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.17, 12, 1, true), mat(IRON, 0.55, 0.6));
  body.material.side = THREE.DoubleSide;
  body.position.y = 0.42;
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12).rotateX(Math.PI / 2), mat(IRON, 0.55, 0.6));
  bottom.position.y = 0.335;
  const stuff = new THREE.Mesh(new THREE.CircleGeometry(0.13, 12).rotateX(-Math.PI / 2), food);
  stuff.position.y = 0.47;
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.38, 4), mat(IRON, 0.5, 0.7));
  chain.position.y = 0.7;
  root.add(body, bottom, stuff, chain);
  return { root, food };
}

export class FireCook {
  readonly group = new THREE.Group();
  private props = new Map<CookLook, Prop>();
  private on = fireCookOn();
  /** QA / e2e: what is cooking now, as drawn (null when nothing). */
  now: Cooking | null = null;

  constructor(parent: THREE.Object3D) {
    this.group.name = 'fire-cook';
    this.group.visible = false;
    parent.add(this.group);
    (globalThis as { __tfFireCook?: FireCook }).__tfFireCook = this;
  }

  private prop(look: CookLook): Prop {
    let p = this.props.get(look);
    if (!p) {
      p = look === 'spit' ? spit() : look === 'loaf' ? loaf() : pot();
      p.root.name = `fire-cook:${look}`;
      p.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.castShadow = true;
        o.raycast = () => {};
      });
      this.props.set(look, p);
      this.group.add(p.root);
    }
    return p;
  }

  /** Once a frame. */
  update(state: GameState, dt: number): void {
    const c = this.on ? cookingNow(state) : null;
    this.now = c;
    this.group.visible = !!c;
    if (!c) return;
    for (const [look, p] of this.props) p.root.visible = look === c.look;
    const p = this.prop(c.look);
    p.root.visible = true;
    this.group.position.set(c.fire.x, c.fire.y, c.fire.z);
    p.food.color.setHex(doneColor(c.look, c.t));
    if (p.turn) p.turn.rotation.x += dt * 0.9; // the spit is turned now and then
  }
}

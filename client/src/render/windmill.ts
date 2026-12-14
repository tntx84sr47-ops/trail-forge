/**
 * GFX-WINDMILL (LIVEOPS, rules in windmill-model.ts): the Meadow tower windmill near the windmill_view discovery on
 * Moontrail v2 worlds. Three vertex-coloured meshes sharing one material: the whitewashed stone tower (static), the tarred
 * boat cap (turns slowly into the wind) and the four lattice sails (spin with the wind; in a storm they stop and the
 * canvas comes off — the same mesh swaps to the bare-lattice geometry). 3 draws within 1.2 km, 0 beyond.
 * Visual only (no collision, no raycast). ?windmill=0 off.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '@shared/types.ts';
import { createHeightContext } from '@shared/terrain.ts';
import { waterAt } from '@shared/world/water.ts';
import { windU } from './wind.ts';
import {
  BUILD_M, canvasSet, capTarget, DROP_M, easeSail, HUB_Y, MAP_ID, millSite, SAIL_LEN, sailTarget, TOWER_H, turnCap, windmillOn,
  type MillEnv, type MillSite,
} from './windmill-model.ts';

const WHITE = new THREE.Color(0xe6dfd0);
const STONE = new THREE.Color(0x8b8478);
const WOOD = new THREE.Color(0x5b4633);
const TAR = new THREE.Color(0x3a3632);
const CANVAS = new THREE.Color(0xd8ccb0);
const DARK = new THREE.Color(0x2b2622);

function painted(g: THREE.BufferGeometry, c: THREE.Color): THREE.BufferGeometry {
  const g2 = g.index ? g.toNonIndexed() : g;
  const n = g2.attributes.position!.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g2.setAttribute('color', new THREE.BufferAttribute(col, 3));
  for (const k of Object.keys(g2.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g2.deleteAttribute(k);
  return g2;
}
const merged = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const g = mergeGeometries(parts, false)!;
  g.computeBoundingSphere();
  return g;
};

/** Tower, base at y 0, door at local +z (the cap turns, the tower does not). */
export function towerGeometry(): THREE.BufferGeometry {
  const p: THREE.BufferGeometry[] = [];
  p.push(painted(new THREE.CylinderGeometry(3.45, 3.6, 0.7, 10).translate(0, 0.35, 0), STONE));
  p.push(painted(new THREE.CylinderGeometry(2.25, 3.05, TOWER_H - 0.7, 10).translate(0, 0.7 + (TOWER_H - 0.7) / 2, 0), WHITE));
  p.push(painted(new THREE.CylinderGeometry(2.4, 2.4, 0.3, 10).translate(0, TOWER_H - 0.15, 0), WOOD)); // curb under the cap
  // reefing stage (the gallery the miller walks to set the canvas) at 4.2 m, with posts and a rail
  p.push(painted(new THREE.CylinderGeometry(3.9, 3.9, 0.16, 16).translate(0, 4.2, 0), WOOD));
  p.push(painted(new THREE.CylinderGeometry(3.85, 3.85, 0.08, 16, 1, true).translate(0, 5.1, 0), WOOD));
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    p.push(painted(new THREE.BoxGeometry(0.08, 0.95, 0.08).translate(Math.sin(a) * 3.82, 4.7, Math.cos(a) * 3.82), WOOD));
    p.push(painted(new THREE.BoxGeometry(0.1, 0.1, 1.1).rotateX(-0.75).translate(Math.sin(a) * 3.2, 3.85, Math.cos(a) * 3.2).rotateY(0), WOOD));
  }
  p.push(painted(new THREE.BoxGeometry(1.1, 2.0, 0.25).translate(0, 1.7, 2.95), WOOD)); // door
  for (const [y, a] of [[6.6, 0.4], [8.6, -2.2], [2.6, 2.6]] as const) { // small windows
    const r = 3.05 + (2.25 - 3.05) * ((y - 0.7) / (TOWER_H - 0.7));
    p.push(painted(new THREE.BoxGeometry(0.55, 0.75, 0.2).translate(0, y, r - 0.02).rotateY(a), DARK));
  }
  return merged(p);
}

/** The boat-shaped tarred cap, sails' side toward local +z; windshaft to the hub at (0, HUB_Y - TOWER_H, 4.6). */
export function capGeometry(): THREE.BufferGeometry {
  const p: THREE.BufferGeometry[] = [];
  const roof = new THREE.CylinderGeometry(2.45, 2.45, 4.6, 12, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2);
  p.push(painted(roof.rotateZ(-Math.PI / 2).rotateY(0).translate(0, 0.15, 0), TAR));
  p.push(painted(new THREE.BoxGeometry(4.9, 0.35, 4.8).translate(0, 0.05, 0), WOOD));
  const hy = HUB_Y - TOWER_H;
  p.push(painted(new THREE.CylinderGeometry(0.22, 0.26, 4.4, 8).rotateX(Math.PI / 2).translate(0, hy, 2.3), WOOD)); // windshaft
  p.push(painted(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 8).rotateX(Math.PI / 2).translate(0, hy, 4.25), DARK)); // poll end
  // fantail on a frame at the back: keeps the sails in the wind on a real mill
  p.push(painted(new THREE.BoxGeometry(0.12, 0.12, 2.6).translate(0.5, 0.4, -3.4).rotateX(0), WOOD));
  p.push(painted(new THREE.BoxGeometry(0.12, 0.12, 2.6).translate(-0.5, 0.4, -3.4), WOOD));
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    p.push(painted(new THREE.BoxGeometry(0.06, 1.2, 0.35).translate(0, 0.6, 0).rotateZ(a).translate(0, 1.4, -4.7), WOOD));
  }
  return merged(p);
}

/** Four sails in the local x-y plane (spin about z), hub at the origin; with or without the canvas. */
export function sailsGeometry(canvas: boolean): THREE.BufferGeometry {
  const p: THREE.BufferGeometry[] = [];
  p.push(painted(new THREE.CylinderGeometry(0.5, 0.5, 0.45, 10).rotateX(Math.PI / 2), DARK)); // hub
  for (let s = 0; s < 4; s++) {
    const a = (s / 4) * Math.PI * 2;
    const parts: THREE.BufferGeometry[] = [];
    parts.push(painted(new THREE.BoxGeometry(0.22, SAIL_LEN + 0.4, 0.22).translate(0, (SAIL_LEN + 0.4) / 2, 0.15), WOOD)); // whip
    const from = 1.6, w0 = 0.35, w1 = 1.55; // narrow leading board, wide trailing lattice
    parts.push(painted(new THREE.BoxGeometry(0.08, SAIL_LEN - from, 0.08).translate(w1, from + (SAIL_LEN - from) / 2, 0.22), WOOD)); // hemlath
    parts.push(painted(new THREE.BoxGeometry(w0, SAIL_LEN - from, 0.05).translate(-w0 / 2 - 0.1, from + (SAIL_LEN - from) / 2, 0.2), WOOD)); // leading board
    for (let y = from; y <= SAIL_LEN + 0.01; y += 0.92) parts.push(painted(new THREE.BoxGeometry(w1 + 0.1, 0.06, 0.06).translate(w1 / 2, y, 0.22), WOOD)); // bars
    if (canvas) parts.push(painted(new THREE.BoxGeometry(w1 - 0.1, SAIL_LEN - from - 0.2, 0.03).translate(w1 / 2 + 0.02, from + (SAIL_LEN - from) / 2, 0.29), CANVAS));
    for (const g of parts) p.push(g.rotateZ(a));
  }
  return merged(p);
}

export class Windmill {
  readonly group = new THREE.Group();
  /** For specs (window.__tfWindmill). force pins wind / weather / sail angle for shots. */
  readonly info = {
    site: null as MillSite | null, built: false, rpm: 0, capYaw: 0, canvas: true, angle: 0, hidden: false,
    force: null as { wind?: number; weather?: string; angle?: number; capYaw?: number } | null,
  };
  private on: boolean;
  private key = '';
  private mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.02 });
  private tower: THREE.Mesh | null = null;
  private cap = new THREE.Group();
  private sails: THREE.Mesh | null = null;
  private withCanvas: THREE.BufferGeometry | null = null;
  private bare: THREE.BufferGeometry | null = null;
  private speed = 0;
  private yaw = 0;
  private angle = 0;

  constructor(scene: THREE.Scene, search: string) {
    this.on = windmillOn(search);
    this.group.name = 'tf-windmill';
    if (this.on) {
      scene.add(this.group);
      (window as unknown as { __tfWindmill?: unknown }).__tfWindmill = this.info;
    }
  }

  private build(site: MillSite): void {
    this.tower = new THREE.Mesh(towerGeometry(), this.mat);
    this.tower.castShadow = true;
    this.tower.receiveShadow = true;
    const capMesh = new THREE.Mesh(capGeometry(), this.mat);
    capMesh.castShadow = true;
    this.withCanvas = sailsGeometry(true);
    this.bare = sailsGeometry(false);
    this.sails = new THREE.Mesh(this.withCanvas, this.mat);
    this.sails.castShadow = true;
    this.sails.position.set(0, HUB_Y - TOWER_H, 4.6); // the sails sweep clear in front of the reefing stage (r 3.9 m)
    this.cap.position.y = TOWER_H;
    this.cap.add(capMesh, this.sails);
    this.group.add(this.tower, this.cap);
    this.group.position.set(site.x, site.y, site.z);
    this.group.traverse((o) => { o.raycast = () => undefined; });
    this.info.built = true;
  }

  private drop(): void {
    for (const g of [this.tower?.geometry, (this.cap.children[0] as THREE.Mesh | undefined)?.geometry, this.withCanvas, this.bare]) g?.dispose();
    this.cap.clear();
    this.group.clear();
    this.tower = this.sails = null;
    this.withCanvas = this.bare = null;
    this.info.built = false;
  }

  update(dt: number, game: Game): void {
    if (!this.on) return;
    const st = game.state;
    const key = `${st.seed}|${st.mapId}|${st.worldV ?? 1}`;
    if (key !== this.key) {
      this.key = key;
      this.drop();
      this.info.site = null;
      if (st.mapId === MAP_ID && st.worldV === 2) {
        const c = createHeightContext(st.seed, st.mapId, 2);
        const w = c.world2;
        if (w) {
          const env: MillEnv = { heightAt: (x, z) => w.heightAt(x, z), roadAt: (x, z) => w.roadAt(x, z), villages: w.villages, poi: w.poi, water: (x, z) => waterAt(c, x, z, 1.3).kind !== 'dry' };
          this.info.site = millSite(env);
          if (this.info.site) this.info.site.y = Math.min(this.info.site.y, game.heightAt(this.info.site.x, this.info.site.z)); // live ground (earthworks)
        }
      }
    }
    const site = this.info.site;
    if (!site) return;
    const p = st.player.position;
    const d = Math.hypot(site.x - p.x, site.z - p.z);
    if (!this.tower && d <= BUILD_M) this.build(site);
    else if (this.tower && d > DROP_M) { this.drop(); return; }
    if (!this.tower) return;
    this.group.visible = !this.info.hidden;
    const f = this.info.force;
    const weather = f?.weather ?? st.weather;
    const wind = f?.wind ?? st.wind;
    const step = Math.max(0, Math.min(dt, 0.25));
    this.speed = easeSail(this.speed, sailTarget(wind, weather), step);
    this.angle = (this.angle + this.speed * step) % (Math.PI * 2);
    const wd = windU.dir.value;
    this.yaw = f?.capYaw ?? turnCap(this.yaw, capTarget(wd.x, wd.y), step);
    this.cap.rotation.y = this.yaw;
    this.sails!.rotation.z = f?.angle ?? -this.angle; // clockwise seen from the front, like most mills
    const canvas = canvasSet(weather);
    if (canvas !== this.info.canvas || this.sails!.geometry !== (canvas ? this.withCanvas : this.bare)) this.sails!.geometry = canvas ? this.withCanvas! : this.bare!;
    this.info.canvas = canvas;
    this.info.rpm = (this.speed * 60) / (Math.PI * 2);
    this.info.capYaw = this.yaw;
    this.info.angle = this.angle;
  }
}

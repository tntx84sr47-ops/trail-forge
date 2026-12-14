/**
 * WORLD W87 SNOW-TRACKS (S-2ffc5fb): above the live snowline (LIVEOPS GFX-SNOWLINE) the hero and every horse near the camera
 * leave footprints / hoof prints that lie on the slope and fade out over ~2.5 min. Rules: snow-tracks-model.ts.
 *
 * One InstancedMesh for every print (ring buffer of TRACKS.cap): a flat oval darkening the snow by multiply blending
 * (no texture, no sorting, no depth write), its colour lerped back to white as it ages, so an old print simply melts away.
 * 0 draw calls with no print around; off with battery saver and ?tracks=0. `window.__tfTracks` for tests.
 */
import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import { snowlineActive, snowUniform } from '../snowline.ts';
import { TRACKS, printGone, printShade, snowyAt, startWalker, stepWalker, tracksOn, type Kind, type Walker } from './snow-tracks-model.ts';

interface Print { x: number; y: number; z: number; t: number; kind: Kind; yaw: number; nx: number; ny: number; nz: number }

export class SnowTracks {
  readonly group = Object.assign(new THREE.Group(), { name: 'snow-tracks' });
  readonly stats = { prints: 0, laid: 0, on: false };
  private geo = new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2); // unit oval, scaled per print
  private mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  private mesh = new THREE.InstancedMesh(this.geo, this.mat, TRACKS.cap);
  private prints: Print[] = [];
  private head = 0;
  private walkers = new Map<string, Walker>();
  private time = 0;
  private dirty = false;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private qy = new THREE.Quaternion();
  private n = new THREE.Vector3();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  private c = new THREE.Color();
  private up = new THREE.Vector3(0, 1, 0);

  private search: string;
  constructor(search: string) {
    this.search = search;
    this.mesh.name = 'snow-prints';
    this.mesh.count = 0;
    this.mesh.frustumCulled = false; // prints are spread along the track; the box is tiny anyway
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, this.c.setScalar(1));
    this.mesh.renderOrder = 1;
    this.group.add(this.mesh);
    (window as unknown as { __tfTracks?: unknown }).__tfTracks = this.stats;
  }

  private normal(game: Game, x: number, z: number): THREE.Vector3 {
    const e = 0.6;
    const hx = game.heightAt(x + e, z) - game.heightAt(x - e, z);
    const hz = game.heightAt(x, z + e) - game.heightAt(x, z - e);
    return this.n.set(-hx, 2 * e, -hz).normalize();
  }

  private lay(game: Game, x: number, z: number, yaw: number, kind: Kind, line: number, frost: number): void {
    const y = game.heightAt(x, z);
    const n = this.normal(game, x, z);
    if (!snowyAt(x, y, z, n.y, line, frost)) return;
    const pr: Print = { x, y, z, t: this.time, kind, yaw, nx: n.x, ny: n.y, nz: n.z };
    if (this.prints.length < TRACKS.cap) this.prints.push(pr);
    else this.prints[this.head] = pr;
    this.head = (this.head + 1) % TRACKS.cap;
    this.stats.laid++;
    this.dirty = true;
  }

  private walk(id: string, game: Game, x: number, z: number, kind: Kind, line: number, frost: number): void {
    let w = this.walkers.get(id);
    if (!w) this.walkers.set(id, (w = startWalker(x, z)));
    const pr = stepWalker(w, x, z, kind);
    if (pr) this.lay(game, pr.x, pr.z, pr.yaw, kind, line, frost);
  }

  update(game: Game, camera: THREE.Camera, dt: number): void {
    const st = game.state;
    const on = snowlineActive() && snowUniform.value.w > 0 && tracksOn(this.search, st.quality, st.batterySaver);
    this.stats.on = on;
    this.time += dt;
    if (!on) {
      if (this.mesh.count) { this.prints.length = 0; this.head = 0; this.mesh.count = 0; this.stats.prints = 0; }
      this.walkers.clear();
      return;
    }
    const line = snowUniform.value.x, frost = snowUniform.value.y;
    const cx = camera.position.x, cz = camera.position.z;
    const near = (x: number, z: number) => (x - cx) ** 2 + (z - cz) ** 2 < TRACKS.nearM ** 2;
    const p = st.player.position;
    // the hero on foot (a rider's horse prints instead); not while swimming
    if (!st.player.mounted && !(st.player as { swimming?: boolean }).swimming && near(p.x, p.z)) this.walk('hero', game, p.x, p.z, 'foot', line, frost);
    else this.walkers.delete('hero');
    for (const h of st.horses) {
      if (near(h.x, h.z)) this.walk('h:' + h.id, game, h.x, h.z, 'hoof', line, frost);
      else this.walkers.delete('h:' + h.id);
    }
    // age: drop the gone ones (oldest first in ring order), recolour the rest a few times a second
    if (this.prints.length && (this.dirty || Math.floor(this.time * 4) !== Math.floor((this.time - dt) * 4))) this.write();
  }

  private write(): void {
    this.dirty = false;
    let i = 0;
    for (const pr of this.prints) {
      const age = this.time - pr.t;
      if (printGone(age)) continue;
      const [w, l] = pr.kind === 'foot' ? TRACKS.foot : TRACKS.hoof;
      this.q.setFromUnitVectors(this.up, this.n.set(pr.nx, pr.ny, pr.nz));
      this.qy.setFromAxisAngle(this.up, pr.yaw);
      this.q.multiply(this.qy);
      this.m.compose(this.p.set(pr.x, pr.y + 0.025, pr.z), this.q, this.s.set(w, 1, l));
      this.mesh.setMatrixAt(i, this.m);
      const d = 1 - printShade(age); // a dent in snow reads as a cool blue shadow
      this.mesh.setColorAt(i, this.c.setRGB(1 - d * 1.15, 1 - d * 1.05, 1 - d * 0.8));
      i++;
    }
    this.mesh.count = i;
    this.stats.prints = i;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

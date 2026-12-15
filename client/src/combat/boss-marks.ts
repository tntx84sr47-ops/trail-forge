/**
 * BOSS-GROUND-MARKS (COMBAT): draws the marks a physical boss blow leaves (shared/combat/boss-marks-model.ts). A blow is
 * seen when a boss is in 'attack' with a marking attack; one mark per (boss, attack counter). Every piece of every mark is
 * one instance of a soft-edged flat oval in ONE InstancedMesh (≤ MARKS.cap, 0 draws when there is none), tinted by the
 * ground it lies on (snow above the live snowline, mud for Tinnik or in rain, else earth) and faded by a per-instance alpha.
 * QA: window.__tfB1.bossMarks.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { BOSS_DEFS } from '@shared/combat/bosses.ts';
import { MARKS, MARK_TINT, markAlpha, markGone, markOf, markPieces, markSeed, markWear, type MarkGround, type MarkKind, type MarkPiece } from '@shared/combat/boss-marks-model.ts';
import { coverAt } from '../render/snowline-model.ts';
import { snowUniform } from '../render/snowline.ts';

export const bossMarkStats = { marks: 0, pieces: 0, laid: 0, kinds: {} as Record<string, number>, grounds: {} as Record<string, number> };

interface Mark { key: string; kind: MarkKind; ground: MarkGround; age: number; x: number; z: number; pieces: (MarkPiece & { y: number; nx: number; ny: number; nz: number })[] }

function softTex(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 4, 32, 32, 31);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.55, 'rgba(255,255,255,0.85)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class BossMarksLayer {
  private marks: Mark[] = [];
  private seen = new Set<string>();
  private geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  private fade = new THREE.InstancedBufferAttribute(new Float32Array(MARKS.cap), 1).setUsage(THREE.DynamicDrawUsage);
  private mesh: THREE.InstancedMesh;
  private dirty = false;
  private clock = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private qy = new THREE.Quaternion();
  private up = new THREE.Vector3(0, 1, 0);
  private n = new THREE.Vector3();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();
  private c = new THREE.Color();

  private readonly heightAt: (x: number, z: number) => number;

  constructor(scene: THREE.Scene, heightAt: (x: number, z: number) => number) {
    this.heightAt = heightAt;
    const mat = new THREE.MeshBasicMaterial({ map: typeof document !== 'undefined' ? softTex() : null, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute float aFade;\nvarying float vFade;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFade = aFade;');
      sh.fragmentShader = 'varying float vFade;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.a *= vFade;');
    };
    mat.customProgramCacheKey = () => 'tf-boss-marks';
    this.geo.setAttribute('aFade', this.fade);
    this.mesh = new THREE.InstancedMesh(this.geo, mat, MARKS.cap);
    this.mesh.name = 'boss-marks';
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.setColorAt(0, this.c.setRGB(1, 1, 1));
    scene.add(this.mesh);
  }

  private groundOf(bossId: string, x: number, y: number, z: number, ny: number, weather: string | undefined): MarkGround {
    const u = snowUniform.value;
    if (coverAt(x, y, z, ny, u.x, u.y) >= 0.35) return 'snow';
    if (bossId === 'boss_tinnik' || weather === 'rain' || weather === 'storm') return 'mud';
    return 'earth';
  }

  private normal(x: number, z: number): THREE.Vector3 {
    const e = 0.6;
    const dx = this.heightAt(x + e, z) - this.heightAt(x - e, z);
    const dz = this.heightAt(x, z + e) - this.heightAt(x, z - e);
    return this.n.set(-dx, 2 * e, -dz).normalize();
  }

  /** Test / QA hook: lay one mark directly (same path as a seen blow). */
  lay(bossId: string, attack: string, aim: { x: number; z: number; yaw: number }, key: string, weather?: string): boolean {
    const kind = markOf(attack);
    const a = BOSS_DEFS[bossId]?.attacks.find((t) => t.id === attack);
    if (!kind || !a || this.seen.has(key)) return false;
    this.seen.add(key);
    const raw = markPieces({ kind, x: aim.x, z: aim.z, yaw: aim.yaw, radius: a.radius, length: a.length ?? a.radius, angle: (a as { angle?: number }).angle, seed: markSeed(key, 7) });
    const cy = this.heightAt(aim.x, aim.z);
    const ground = this.groundOf(bossId, aim.x, cy, aim.z, this.normal(aim.x, aim.z).y, weather);
    const pieces = raw.map((pc) => {
      const nv = this.normal(pc.x, pc.z);
      return { ...pc, y: this.heightAt(pc.x, pc.z), nx: nv.x, ny: nv.y, nz: nv.z };
    });
    this.marks.push({ key, kind, ground, age: 0, x: aim.x, z: aim.z, pieces });
    while (this.marks.length > MARKS.maxMarks) this.marks.shift();
    bossMarkStats.laid++;
    bossMarkStats.kinds[kind] = (bossMarkStats.kinds[kind] ?? 0) + 1;
    bossMarkStats.grounds[ground] = (bossMarkStats.grounds[ground] ?? 0) + 1;
    this.dirty = true;
    return true;
  }

  update(state: GameState, dt: number, cam: THREE.Camera): void {
    for (const b of state.combat?.bosses ?? []) {
      if (b.mode !== 'attack' || !b.cur || !b.aim) continue;
      const key = `${b.uid}:${b.next}:${b.phase}`;
      if (!this.seen.has(key)) this.lay(b.id, b.cur, b.aim, key, state.weather);
    }
    if (!this.marks.length) { if (this.mesh.count) { this.mesh.count = 0; bossMarkStats.marks = 0; bossMarkStats.pieces = 0; } return; }
    const wear = markWear(state.weather);
    for (const mk of this.marks) mk.age += dt * wear;
    const before = this.marks.length;
    this.marks = this.marks.filter((mk) => !markGone(mk.age));
    if (this.marks.length !== before) this.dirty = true;
    if (this.seen.size > 400) this.seen = new Set([...this.seen].slice(-200));
    this.clock += dt;
    if (!this.dirty && Math.floor(this.clock * 2) === Math.floor((this.clock - dt) * 2)) return;
    this.write(cam);
  }

  private write(cam: THREE.Camera): void {
    this.dirty = false;
    let i = 0;
    const cx = cam.position.x, cz = cam.position.z;
    for (const mk of this.marks) {
      if ((mk.x - cx) ** 2 + (mk.z - cz) ** 2 > MARKS.range ** 2) continue;
      const a = markAlpha(mk.age);
      const tint = MARK_TINT[mk.ground];
      for (const pc of mk.pieces) {
        if (i >= MARKS.cap) break;
        this.q.setFromUnitVectors(this.up, this.n.set(pc.nx, pc.ny, pc.nz));
        this.qy.setFromAxisAngle(this.up, pc.yaw);
        this.q.multiply(this.qy);
        this.m.compose(this.p.set(pc.x, pc.y + 0.035 + pc.tone * 0.01, pc.z), this.q, this.s.set(pc.w, 1, pc.l));
        this.mesh.setMatrixAt(i, this.m);
        const t = tint[pc.tone >= 0.5 ? 1 : 0];
        this.mesh.setColorAt(i, this.c.setRGB(t[0], t[1], t[2]));
        this.fade.setX(i, a * (pc.tone >= 0.5 ? 0.95 : 0.9));
        i++;
      }
    }
    this.mesh.count = i;
    bossMarkStats.marks = this.marks.length;
    bossMarkStats.pieces = i;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.fade.needsUpdate = true;
  }
}

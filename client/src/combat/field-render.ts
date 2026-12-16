/**
 * B1 stage 2b C2 — ground things of the mob layer: spider webs / slug slime / Soot's nets and Murk nests (with the burn
 * progress). State-driven (host and guest replica alike).
 *
 * NEST-ART (COMBAT, claude5; shapes: shared/combat/nest-art-model.ts) replaced the placeholders (one dark mound, one flat
 * disc for every web): a nest is a hollow of twisted thorn-roots curling over a pulsing violet heart, glowing ember from
 * the base up while it burns (sparks + smoke through the shared pool), then an ash ring with charred stubs where green
 * sprouts come back; a web is a low domed sheet of radial + spiral silk that catches the dew at dawn; slime is a wet
 * glossy streak; a net is a rope grid. All instanced: ≤ 8 draw calls, 0 when nothing is near. `?nestart=0`: the old look.
 */
import * as THREE from 'three';
import type { GameState } from '../../../shared/types.ts';
import { spawnProvider } from '../../../shared/combat/spawn-provider.ts';
import { NEST_BURN_SEC } from '../../../shared/combat/nests.ts';
import { NEST_R, NEST_ROOTS, SPROUTS, WEB_R, burnLook, dewShine, heartPulse, rootPath, slimeBlobs, sproutGrow, thorns, webDome, webSegments } from '../../../shared/combat/nest-art-model.ts';
import { kickFx } from './kick-fx';

const MAX_PATCH = 12;
const MAX_NEST = 8;
const NONE = [] as const;
const EMBER = new THREE.Color(0xff7a2a);
const NEST_VIEW_R = 70;

/** QA (`__tfB1.nestArt`): what the field layer draws now. */
export const nestArtStats = { off: false, nests: 0, burning: 0, burnt: 0, sprouts: 0, webs: 0, slime: 0, nets: 0, embers: 0, tris: 0 };

export const nestArtOff = (): boolean => typeof location !== 'undefined' && new URLSearchParams(location.search).get('nestart') === '0';

/** Merge pieces (each in local space) into one geometry with a vertex colour per piece. */
function merge(parts: { g: THREE.BufferGeometry; c: THREE.Color }[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  for (const { g, c } of parts) {
    const geo = g.index ? g.toNonIndexed() : g;
    geo.computeVertexNormals();
    const p = geo.getAttribute('position');
    const n = geo.getAttribute('normal');
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      col.push(c.r, c.g, c.b);
    }
    geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

/** Roots + thorns of one nest (local; the base ring at y 0). `gradient`: roots darker at the tip, so the burn reads. */
function nestGeo(): THREE.BufferGeometry {
  const parts: { g: THREE.BufferGeometry; c: THREE.Color }[] = [];
  for (let i = 0; i < NEST_ROOTS; i++) {
    const pts = rootPath(i).map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(curve, 10, 0.11, 5, false);
    // taper: shrink the tube radius toward the tip
    const p = tube.getAttribute('position');
    const segs = 10;
    for (let v = 0; v < p.count; v++) {
      const ring = Math.floor(v / 6);
      const t = Math.min(1, ring / segs);
      const c = curve.getPointAt(t);
      const k = 1 - 0.8 * t;
      p.setXYZ(v, c.x + (p.getX(v) - c.x) * k, c.y + (p.getY(v) - c.y) * k, c.z + (p.getZ(v) - c.z) * k);
    }
    parts.push({ g: tube, c: new THREE.Color(i % 2 ? 0x2a2030 : 0x231b2a) });
    for (const [idx, side] of thorns(i)) {
      const a = pts[Math.min(pts.length - 1, idx)]!;
      const th = new THREE.ConeGeometry(0.035, 0.24, 4);
      th.rotateZ(Math.PI / 2);
      th.rotateY(side);
      th.translate(a.x + Math.cos(side) * 0.1, a.y, a.z - Math.sin(side) * 0.1);
      parts.push({ g: th, c: new THREE.Color(0x3a2d40) });
    }
  }
  // a dark rim of earth heaped round the hollow
  const rim = new THREE.TorusGeometry(NEST_R * 1.05, 0.28, 5, 18);
  rim.rotateX(Math.PI / 2);
  rim.scale(1, 0.55, 1);
  parts.push({ g: rim, c: new THREE.Color(0x2b241f) });
  return merge(parts);
}

/** Burnt nest: grey ash ring + short charred stubs. */
function ashGeo(): THREE.BufferGeometry {
  const parts: { g: THREE.BufferGeometry; c: THREE.Color }[] = [];
  const ring = new THREE.RingGeometry(0.2, NEST_R * 1.25, 20);
  ring.rotateX(-Math.PI / 2);
  ring.translate(0, 0.03, 0);
  parts.push({ g: ring, c: new THREE.Color(0x5e5955) });
  for (let i = 0; i < NEST_ROOTS; i++) {
    const [x, , z] = rootPath(i)[0]!;
    const h = 0.25 + ((i * 13) % 7) / 20;
    const s = new THREE.CylinderGeometry(0.05, 0.1, h, 5);
    s.translate(x, h / 2 - 0.02, z);
    parts.push({ g: s, c: new THREE.Color(0x2a2624) });
  }
  return merge(parts);
}

/** One green sprout (a stem and two leaves), base at the origin, 0.3 m tall at scale 1. */
function sproutGeo(): THREE.BufferGeometry {
  const stem = new THREE.CylinderGeometry(0.012, 0.018, 0.3, 4);
  stem.translate(0, 0.15, 0);
  const l1 = new THREE.SphereGeometry(0.06, 5, 3);
  l1.scale(1.6, 0.35, 0.8);
  l1.translate(0.07, 0.26, 0);
  const l2 = l1.clone();
  l2.rotateY(Math.PI);
  return merge([{ g: stem, c: new THREE.Color(0x4f7a35) }, { g: l1, c: new THREE.Color(0x6ea544) }, { g: l2, c: new THREE.Color(0x63993d) }]);
}

/** Domed sheet web: every strand a thin flat ribbon just above the grass. */
function webGeo(): THREE.BufferGeometry {
  const pos: number[] = [];
  const w = 0.012;
  for (const [x0, z0, x1, z1] of webSegments()) {
    const steps = 3;
    for (let s = 0; s < steps; s++) {
      const a = s / steps;
      const b = (s + 1) / steps;
      const ax = x0 + (x1 - x0) * a, az = z0 + (z1 - z0) * a;
      const bx = x0 + (x1 - x0) * b, bz = z0 + (z1 - z0) * b;
      const ay = webDome(Math.hypot(ax, az));
      const by = webDome(Math.hypot(bx, bz));
      const dx = bx - ax, dz = bz - az;
      const l = Math.hypot(dx, dz) || 1;
      const nx = (-dz / l) * w, nz = (dx / l) * w;
      pos.push(ax - nx, ay, az - nz, bx - nx, by, bz - nz, bx + nx, by, bz + nz);
      pos.push(ax - nx, ay, az - nz, bx + nx, by, bz + nz, ax + nx, ay, az + nz);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

function slimeGeo(): THREE.BufferGeometry {
  const parts: { g: THREE.BufferGeometry; c: THREE.Color }[] = [];
  for (const [x, z, rx, rz] of slimeBlobs()) {
    const b = new THREE.SphereGeometry(1, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2);
    b.scale(rx, 0.05, rz);
    b.translate(x, 0.01, z);
    parts.push({ g: b, c: new THREE.Color(0xffffff) });
  }
  return merge(parts);
}

function netGeo(): THREE.BufferGeometry {
  const parts: { g: THREE.BufferGeometry; c: THREE.Color }[] = [];
  const n = 6;
  const half = WEB_R * 0.85;
  for (let i = 0; i <= n; i++) {
    const t = -half + (i / n) * half * 2;
    const a = new THREE.BoxGeometry(half * 2, 0.04, 0.04);
    a.translate(0, 0.05 + 0.02 * Math.cos(t), t);
    const b = new THREE.BoxGeometry(0.04, 0.04, half * 2);
    b.translate(t, 0.07, 0);
    parts.push({ g: a, c: new THREE.Color(0xffffff) }, { g: b, c: new THREE.Color(0xffffff) });
  }
  return merge(parts);
}

export class FieldRender {
  readonly patches: THREE.InstancedMesh;
  readonly nests: THREE.InstancedMesh;
  /** NEST-ART meshes (null with ?nestart=0) */
  private readonly art: { webs: THREE.InstancedMesh; slime: THREE.InstancedMesh; nets: THREE.InstancedMesh; roots: THREE.InstancedMesh; embers: THREE.InstancedMesh; hearts: THREE.InstancedMesh; ash: THREE.InstancedMesh; sprouts: THREE.InstancedMesh } | null = null;
  private readonly tmp = new THREE.Object3D();
  private readonly col = new THREE.Color();
  private readonly ash = new THREE.Color(0x9a948e);
  private readonly heightAt: (x: number, z: number) => number;
  private t = 0;
  /** client clock when each nest was first seen burnt (sprouts grow from then; already burnt at load = grown) */
  private readonly burntAt = new Map<string, number>();
  /** nests seen alive (unburnt) this session: if one burns, its sprouts grow from that moment */
  private readonly seenLive = new Set<string>();

  constructor(parent: THREE.Object3D, heightAt: (x: number, z: number) => number) {
    this.heightAt = heightAt;
    const disc = new THREE.CircleGeometry(1.5, 18);
    disc.rotateX(-Math.PI / 2);
    this.patches = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false }), MAX_PATCH);
    const mound = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    mound.scale(1.3, 0.7, 1.3);
    this.nests = new THREE.InstancedMesh(mound, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, emissive: 0x1a0f24, emissiveIntensity: 0.8 }), MAX_NEST);
    const all: THREE.InstancedMesh[] = [this.patches, this.nests];
    nestArtStats.off = nestArtOff();
    if (!nestArtStats.off) {
      const vc = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, ...o });
      this.art = {
        webs: new THREE.InstancedMesh(webGeo(), new THREE.MeshBasicMaterial({ color: 0xeef3f6, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }), MAX_PATCH),
        slime: new THREE.InstancedMesh(slimeGeo(), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.62, depthWrite: false }), MAX_PATCH),
        nets: new THREE.InstancedMesh(netGeo(), vc({ roughness: 0.95 }), MAX_PATCH),
        roots: new THREE.InstancedMesh(nestGeo(), vc({ roughness: 0.9 }), MAX_NEST),
        // the same roots again, unlit and additive: the ember glow while a nest burns (0 instances otherwise)
        embers: new THREE.InstancedMesh(nestGeo(), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }), MAX_NEST),
        hearts: new THREE.InstancedMesh(new THREE.SphereGeometry(0.38, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 0.9 }), MAX_NEST),
        ash: new THREE.InstancedMesh(ashGeo(), vc({ roughness: 1 }), MAX_NEST),
        sprouts: new THREE.InstancedMesh(sproutGeo(), vc({ roughness: 0.8 }), MAX_NEST * SPROUTS),
      };
      for (const m of Object.values(this.art)) {
        m.name = `nest-art:${m.geometry.getAttribute('position').count}`;
        m.raycast = () => undefined;
        all.push(m);
      }
      this.art.webs.name = 'nest-art-webs';
      this.art.roots.name = 'nest-art-roots';
      this.art.hearts.name = 'nest-art-hearts';
      nestArtStats.tris = Math.round(Object.values(this.art).reduce((s, m) => s + m.geometry.getAttribute('position').count / 3, 0));
    }
    for (const m of all) {
      m.count = 0;
      m.frustumCulled = false;
      parent.add(m);
    }
    this.patches.name = 'b1-patches';
    this.nests.name = 'b1-nests';
  }

  private put(m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, yaw: number, s: number, sy = s): void {
    this.tmp.position.set(x, y, z);
    this.tmp.rotation.set(0, yaw, 0);
    this.tmp.scale.set(s, sy, s);
    this.tmp.updateMatrix();
    m.setMatrixAt(i, this.tmp.matrix);
  }

  private done(m: THREE.InstancedMesh, n: number): void {
    m.count = n;
    m.visible = n > 0;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }

  update(state: GameState, dt: number): void {
    this.t += dt;
    if (this.art) {
      this.updateArt(state, dt);
      return;
    }
    // ?nestart=0: the original placeholders
    // Audit B: no per-frame slice / closure / Color — loop over the first MAX_PATCH webs in place.
    const all = (state.combat as unknown as { webs?: { x: number; z: number; kind: string; t: number }[] } | undefined)?.webs ?? NONE;
    const nWebs = Math.min(all.length, MAX_PATCH);
    for (let i = 0; i < nWebs; i++) {
      const w = all[i]!;
      this.put(this.patches, i, w.x, this.heightAt(w.x, w.z) + 0.04, w.z, 0, Math.min(1, w.t / 1.5 + 0.3));
      this.patches.setColorAt(i, this.col.setHex(w.kind === 'web' ? 0xe8eef2 : w.kind === 'net' ? 0x9a7b4f : 0x7fa65a)); // CQ2-e2 net: hemp rope brown
    }
    this.done(this.patches, nWebs);
    const me = state.player?.position;
    const recs = (state.combat as unknown as { nests?: Record<string, { b: number }> } | undefined)?.nests ?? {};
    let n = 0;
    for (const nest of me ? spawnProvider().nests(state) : []) {
      if (n >= MAX_NEST || Math.hypot(nest.x - me!.x, nest.z - me!.z) > NEST_VIEW_R) continue;
      const b = recs[nest.id]?.b ?? 0;
      const burnt = b >= NEST_BURN_SEC;
      const q = b / NEST_BURN_SEC;
      this.put(this.nests, n, nest.x, this.heightAt(nest.x, nest.z) - (burnt ? 0.2 : 0), nest.z, 0, burnt ? 0.7 : 1 + Math.sin(this.t * 2 + n) * 0.03);
      // Dark violet pulse; glowing amber while it burns; grey ash once burnt.
      this.nests.setColorAt(n, burnt ? this.col.setHex(0xa59a90) : this.col.setHex(0x2d1f3a).lerp(EMBER, q));
      n++;
    }
    this.done(this.nests, n);
  }

  private updateArt(state: GameState, dt: number): void {
    const a = this.art!;
    const all = (state.combat as unknown as { webs?: { x: number; z: number; kind: string; t: number }[] } | undefined)?.webs ?? NONE;
    let nw = 0, ns = 0, nn = 0;
    const shine = dewShine(state.timeOfDay ?? 0.5);
    (a.webs.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.4 * shine;
    for (let i = 0; i < Math.min(all.length, MAX_PATCH * 3); i++) {
      const w = all[i]!;
      const grow = Math.min(1, w.t / 1.5 + 0.3);
      const y = this.heightAt(w.x, w.z);
      const yaw = (w.x * 0.37 + w.z * 0.11) % (Math.PI * 2);
      if (w.kind === 'web' && nw < MAX_PATCH) this.put(a.webs, nw++, w.x, y, w.z, yaw, grow);
      else if (w.kind === 'net' && nn < MAX_PATCH) {
        this.put(a.nets, nn, w.x, y, w.z, yaw, grow);
        a.nets.setColorAt(nn++, this.col.setHex(0x9a7b4f));
      } else if (w.kind !== 'web' && w.kind !== 'net' && ns < MAX_PATCH) {
        this.put(a.slime, ns, w.x, y + 0.02, w.z, yaw, grow, 1);
        a.slime.setColorAt(ns++, this.col.setHex(0x86b05e));
      }
    }
    this.done(a.webs, nw);
    this.done(a.nets, nn);
    this.done(a.slime, ns);
    nestArtStats.webs = nw;
    nestArtStats.nets = nn;
    nestArtStats.slime = ns;

    const me = state.player?.position;
    const recs = (state.combat as unknown as { nests?: Record<string, { b: number }> } | undefined)?.nests ?? {};
    let nr = 0, nh = 0, na = 0, nsp = 0, ne = 0, burning = 0;
    for (const nest of me ? spawnProvider().nests(state) : []) {
      if (nr + na >= MAX_NEST || Math.hypot(nest.x - me!.x, nest.z - me!.z) > NEST_VIEW_R) continue;
      const look = burnLook(recs[nest.id]?.b ?? 0, NEST_BURN_SEC);
      const y = this.heightAt(nest.x, nest.z);
      const yaw = (nest.x * 0.13 + nest.z * 0.29) % (Math.PI * 2);
      if (look.burnt) {
        const now = performance.now() / 1000;
        if (!this.burntAt.has(nest.id)) this.burntAt.set(nest.id, this.seenLive.has(nest.id) ? now : -1e6); // burnt before we ever saw it: grown
        this.put(a.ash, na, nest.x, y, nest.z, yaw, 1);
        a.ash.setColorAt(na++, this.col.setHex(0xffffff));
        const sec = now - this.burntAt.get(nest.id)!;
        for (let i = 0; i < SPROUTS; i++) {
          const g = sproutGrow(sec, i);
          if (g <= 0.02) continue;
          const ang = (i / SPROUTS) * Math.PI * 2 + yaw;
          const r = 0.3 + ((i * 7) % 10) / 10;
          const sx = nest.x + Math.cos(ang) * r;
          const sz = nest.z + Math.sin(ang) * r;
          this.put(a.sprouts, nsp, sx, this.heightAt(sx, sz), sz, ang, 0.8 + g * 0.7, g * 1.5);
          a.sprouts.setColorAt(nsp++, this.col.setHex(0xffffff));
        }
        continue;
      }
      this.seenLive.add(nest.id);
      this.burntAt.delete(nest.id);
      // the roots breathe a little; burning: ember-lit, charred
      this.put(a.roots, nr, nest.x, y - 0.05, nest.z, yaw, 1, 1 + Math.sin(this.t * 1.3 + nr) * 0.02);
      a.roots.setColorAt(nr, this.col.setRGB(1, 1, 1).lerp(this.ash, look.char)); // charring greys the bark
      const p = heartPulse(this.t, nr);
      this.put(a.hearts, nh, nest.x, y + 0.25, nest.z, 0, look.glow > 0 ? 0.7 * (1 - look.glow) + 0.2 : p, (look.glow > 0 ? 0.7 * (1 - look.glow) + 0.2 : p) * 0.75);
      a.hearts.setColorAt(nh++, this.col.setHex(0x6a3cc0).multiplyScalar(0.6 + 0.6 * p).lerp(EMBER, look.glow));
      if (look.glow > 0) {
        burning++;
        this.put(a.embers, ne, nest.x, y - 0.04, nest.z, yaw, 1.01);
        a.embers.setColorAt(ne++, this.col.copy(EMBER).multiplyScalar(0.25 + 0.75 * look.glow + 0.15 * Math.sin(this.t * 13 + nr)));
        if (Math.random() < dt * 14) {
          const ang = Math.random() * Math.PI * 2;
          kickFx.emit('spark', nest.x + Math.cos(ang) * NEST_R * 0.8, y + 0.3 + Math.random(), nest.z + Math.sin(ang) * NEST_R * 0.8, 2, 0.7);
          nestArtStats.embers++;
        }
        if (Math.random() < dt * 6) kickFx.emit('smoke', nest.x, y + 1.4, nest.z, 1, 1.1);
      } else if (Math.random() < dt * 0.8) kickFx.emit('breath', nest.x, y + 0.9, nest.z, 1, 1.6); // a thin wisp of Murk haze
      nr++;
    }
    this.done(a.roots, nr);
    this.done(a.embers, ne);
    this.done(a.hearts, nh);
    this.done(a.ash, na);
    this.done(a.sprouts, nsp);
    nestArtStats.nests = nr + na;
    nestArtStats.burning = burning;
    nestArtStats.burnt = na;
    nestArtStats.sprouts = nsp;
  }

  dispose(): void {
    for (const m of [this.patches, this.nests, ...(this.art ? Object.values(this.art) : [])]) {
      m.removeFromParent();
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      m.dispose();
    }
  }
}

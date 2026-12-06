/**
 * O1 story world: the props and characters of the prologue and chapters 1-2, placed at `state.story.sites`.
 * Everything is created lazily and only while the story needs it (draw-call budget), nothing exists in a fresh game
 * except the lantern.
 */
import * as THREE from 'three';
import type { Game, GameEvent } from '@shared/types.ts';
import { bakeNpc } from './bake';
import { ilClip, ilProgress } from '@shared/story.ts';
import type { BossView } from '../mobs/boss-view';
import { storyBridgeGeometry } from '../render/world2/bridge-mesh'; // ==== WORLD ==== ch1 bridge

type Npc = { group: THREE.Object3D; setState(a: string): void; update(dt: number, camera: THREE.Camera): void; dispose(): void };
type Deer = { group: THREE.Group; setState(c: 'walk' | 'wait' | 'happy'): void; update(dt: number): void; dispose?(): void };

const glowTex = (): THREE.CanvasTexture => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,244,200,1)');
  r.addColorStop(0.35, 'rgba(255,214,140,.55)');
  r.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

export interface StoryWorld {
  update(dt: number, game: Game, camera: THREE.Camera, scene: THREE.Scene): void;
  handle(ev: GameEvent): void;
  dispose(): void;
}

/** Story rigs are many small meshes; skipping their shadow pass keeps the draw-call budget (docs/o1). */
function noShadow(o: THREE.Object3D): void {
  o.traverse((c) => {
    c.castShadow = false;
  });
}

export function createStoryWorld(scene: THREE.Scene, game: Game): StoryWorld {
  const root = new THREE.Group();
  root.name = 'story-world';
  scene.add(root);
  const tex = glowTex();
  const grey = new THREE.Color(0x8a8f96);
  const warm = new THREE.Color(0xffd68a);

  const lantern = new THREE.Group();
  lantern.name = 'story-lantern';
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b3a3e, roughness: 0.7, metalness: 0.4 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.3, 8), poleMat);
  pole.position.y = 1.15;
  const glassMat = new THREE.MeshStandardMaterial({ color: grey, emissive: grey, emissiveIntensity: 0.15, roughness: 0.3 });
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.42), glassMat);
  glass.position.y = 2.55;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.28, 4), poleMat);
  cap.position.y = 2.97;
  cap.rotation.y = Math.PI / 4;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.setScalar(5);
  halo.position.y = 2.55;
  lantern.add(pole, glass, cap, halo);
  root.add(lantern);

  const mist = (() => {
    const n = 14;
    const pos = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ map: tex, size: 0.7, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xfff0cc });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.visible = false;
    root.add(pts);
    return { pts, pos, n };
  })();

  const streamMat = new THREE.MeshBasicMaterial({ color: 0x7fd0e0, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
  let stream: THREE.Mesh | null = null;
  const bridgeGroup = new THREE.Group();
  bridgeGroup.visible = false;
  root.add(bridgeGroup);
  const plankMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }); // ==== WORLD ==== colours come from the bridge mesh
  const ferry = new THREE.Group();
  ferry.visible = false;
  root.add(ferry);
  const boat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 3), new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.9 }));
  boat.name = 'story-boat';
  boat.visible = false;
  const netProp = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 0.08), new THREE.MeshStandardMaterial({ color: 0xd9cfae, roughness: 1, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  netProp.name = 'story-net';
  netProp.visible = false;
  root.add(boat, netProp);

  let iva: Npc | null = null;
  let marta: Npc | null = null;
  let deer: Deer | null = null;
  let il: BossView | null = null;
  let loading = new Set<string>();
  let epoch = '';
  let waterBase: { shallow: THREE.Color; deep: THREE.Color } | null = null;
  let lastWater: THREE.Object3D | null = null;
  let fawnLeave = 0;
  let t = 0;
  const tmpC = new THREE.Color();
  const place = (o: THREE.Object3D, x: number, z: number, lift = 0): void => {
    o.position.set(x, game.heightAt(x, z) + lift, z);
  };

  const need = <T>(key: string, make: () => Promise<T | null>, set: (v: T) => void): void => {
    if (loading.has(key)) return;
    loading.add(key);
    void make().then((v) => {
      if (v) set(v);
    });
  };

  const buildStream = (): void => {
    if (game.state.worldV === 2) return; // ==== WORLD ==== v2: the real river runs here (a draped strip beside it read as water to the side)
    const s = game.state.story.sites.stream;
    const seg = 24;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= seg; i++) {
      const k = (i / seg - 0.5) * 2 * s.half;
      const cx = s.x + s.dx * k;
      const cz = s.z + s.dz * k;
      const nx = -s.dz;
      const nz = s.dx;
      for (const side of [-2.4, 2.4]) {
        const x = cx + nx * side;
        const z = cz + nz * side;
        pos.push(x, game.heightAt(x, z) + 0.07, z);
      }
      if (i < seg) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    stream = new THREE.Mesh(geo, streamMat);
    stream.name = 'story-stream';
    stream.renderOrder = 2;
    root.add(stream);
  };

  const buildBridge = (): void => {
    // ==== WORLD begin ==== a real span (planks, rails, piles) over the stream, at the deck walkers stand on (was 7 planks laid on the ground)
    bridgeGroup.add(new THREE.Mesh(storyBridgeGeometry(game.state, (x, z) => game.heightAt(x, z)), plankMat));
    // ==== WORLD end ====
    bridgeGroup.visible = true;
  };

  const buildFerryRope = (): void => {
    const s = game.state.story.sites.stream;
    const end = (sign: number): THREE.Vector3 => {
      const x = s.x - s.dz * 3.2 * sign;
      const z = s.z + s.dx * 3.2 * sign;
      return new THREE.Vector3(x, game.heightAt(x, z) + 1.1, z);
    };
    const a = end(1);
    const b = end(-1);
    const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
    ferry.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xcdb98a })));
    ferry.visible = true;
  };

  let lastCam: THREE.Camera = new THREE.PerspectiveCamera();
  const setNpcPose = (npc: Npc, x: number, z: number, lift: number, faceX: number, faceZ: number): void => {
    place(npc.group, x, z, lift);
    npc.group.rotation.y = Math.atan2(faceX - x, faceZ - z);
  };

  const stateEpoch = (): string => `${game.state.mapId}-${game.state.seed}-${game.state.story.sites.lantern.x.toFixed(1)}`;

  return {
    update(dt, g, camera) {
      lastCam = camera;
      const st = g.state.story;
      if (!st) return;
      t += dt;
      const ep = stateEpoch();
      if (ep !== epoch) {
        epoch = ep;
        const L = st.sites.lantern;
        place(lantern, L.x, L.z);
        stream?.removeFromParent();
        stream = null;
        bridgeGroup.clear();
        bridgeGroup.visible = false;
        ferry.clear();
        ferry.visible = false;
      }
      const S = st.sites;
      const p = g.state.player.position;
      const near = (s: { x: number; z: number }, r: number): boolean => Math.hypot(s.x - p.x, s.z - p.z) < r;

      // lantern: cold and grey until the player lights it
      const lit = st.lanternLit;
      const k = lit ? 1 : 0;
      glassMat.emissive.copy(grey).lerp(warm, k);
      glassMat.color.copy(grey).lerp(warm, k);
      glassMat.emissiveIntensity += ((lit ? 1.6 : 0.15) - glassMat.emissiveIntensity) * Math.min(1, dt * 2);
      const haloMat = halo.material as THREE.SpriteMaterial;
      const target = lit ? 0.75 + Math.sin(t * 3) * 0.08 : 0.14 + Math.sin(t * 1.5) * 0.04;
      haloMat.opacity += (target - haloMat.opacity) * Math.min(1, dt * 2);
      haloMat.color.set(lit ? 0xffd9a0 : 0xbfc6d0);

      // mistlings by the campfire
      const showMist = lit && st.step !== 'lantern' && st.step !== 'iva' && near(S.wisps, 70);
      mist.pts.visible = showMist;
      if (showMist) {
        const cx = S.wisps.x;
        const cz = S.wisps.z;
        const cy = g.heightAt(cx, cz);
        for (let i = 0; i < mist.n; i++) {
          const a = t * (0.35 + (i % 4) * 0.08) + i * 1.7;
          const r = 0.9 + (i % 5) * 0.35;
          mist.pos[i * 3] = cx + Math.cos(a) * r;
          mist.pos[i * 3 + 1] = cy + 1.0 + Math.sin(t * 0.9 + i) * 0.35 + (i % 3) * 0.25;
          mist.pos[i * 3 + 2] = cz + Math.sin(a) * r;
        }
        (mist.pts.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      }

      // chapter 1: stream, Marta, bridge or ferry rope
      const ch1 = st.chapter >= 1;
      if (ch1 && !stream) buildStream();
      if (stream) stream.visible = ch1;
      if (st.bridgeBuilt && !bridgeGroup.visible) buildBridge();
      if (st.dealDone && !ferry.visible) buildFerryRope();
      const castOpen = !st.cast.off;
      const wantMarta = ch1 && (st.step !== 'done' || castOpen) && near(S.marta, 90);
      if (wantMarta && !marta)
        need('marta', async () => (await import('../mobs/npc-view')).createStoryNpc('resident_fisher', { gender: 'female', hairStyle: 'bun' }) as unknown as Npc | null, (v) => {
          marta = bakeNpc(v as never, lastCam) ?? v;
          noShadow(marta.group);
          root.add(marta.group);
        });
      if (marta) {
        marta.group.visible = wantMarta;
        if (wantMarta) {
          setNpcPose(marta, S.marta.x, S.marta.z, 0, p.x, p.z);
          marta.setState('idle');
          marta.update(dt, camera);
        }
      }

      // The fisher's wife waits on the shore in chapter 2 (Iva is only ever a diary page until the finale)
      const ivaAt = st.chapter >= 2 && st.step !== 'crossing' ? S.ivaShore : null;
      const wantIva = !!ivaAt && near(ivaAt, 90);
      if (wantIva && !iva)
        need('iva', async () => (await import('../mobs/npc-view')).createStoryNpc('resident_fisher', { gender: 'female', hairStyle: 'long', topColor: '#a8604f' }) as unknown as Npc | null, (v) => {
          iva = bakeNpc(v as never, lastCam) ?? v;
          noShadow(iva.group);
          root.add(iva.group);
        });
      if (iva) {
        iva.group.visible = wantIva;
        if (wantIva && ivaAt) {
          setNpcPose(iva, ivaAt.x, ivaAt.z, 0, p.x, p.z);
          iva.setState('idle');
          iva.update(dt, camera);
        }
      }

      // moon fawn: two short appearances
      const f = st.fawn;
      const fs = f.n === 1 ? S.fawn1 : S.fawn2;
      const wantFawn = f.n > 0 && (f.shown || fawnLeave > 0) && near(fs, 90);
      if (wantFawn && !deer)
        need('deer', async () => (await import('../mobs/moon-deer')).createMoonDeer() as unknown as Deer, (v) => {
          deer = v;
          noShadow(v.group);
          root.add(v.group);
        });
      if (deer) {
        deer.group.visible = wantFawn;
        if (wantFawn) {
          if (!f.shown && fawnLeave > 0) {
            fawnLeave -= dt;
            deer.setState('walk');
            deer.group.position.x += Math.sin(deer.group.rotation.y) * dt * 2.2;
            deer.group.position.z += Math.cos(deer.group.rotation.y) * dt * 2.2;
            deer.group.position.y = g.heightAt(deer.group.position.x, deer.group.position.z);
          } else {
            deer.setState('wait');
            place(deer.group, fs.x, fs.z);
            deer.group.rotation.y = Math.atan2(p.x - fs.x, p.z - fs.z);
          }
          deer.update(dt);
        }
      }

      // chapter 2: boat, net, Il
      const ch2 = st.chapter >= 2 && st.step !== 'crossing';
      boat.visible = ch2;
      netProp.visible = ch2;
      if (ch2) {
        place(boat, S.boat.x - 1.2, S.boat.z, 0.1);
        boat.rotation.y = Math.atan2(S.il.x - S.shore.x, S.il.z - S.shore.z);
        place(netProp, S.net.x, S.net.z, 0.8);
        netProp.rotation.y = boat.rotation.y + 1.2;
      }
      const wantIl = ch2 && near(S.il, 130);
      if (wantIl && !il)
        need('il', async () => (await import('../mobs/boss-view')).createBossView('boss_il'), (v) => {
          il = v;
          il.setMode('family');
          il.setPhase(1);
          root.add(il.group);
        });
      if (il) {
        il.group.visible = wantIl;
        if (wantIl) {
          il.group.position.set(S.il.x, g.waterLevel - 0.1, S.il.z);
          il.group.rotation.y = Math.atan2(S.shore.x - S.il.x, S.shore.z - S.il.z);
          il.group.scale.setScalar(1.25);
          if (st.il.calmed) il.setState('calmed');
          else {
            const c = ilClip(g.state.simTime, st.il.t0);
            il.setState(c.clip === 'telegraph' ? 'telegraph' : c.clip === 'attack' ? 'attack' : 'stagger', undefined, c.clip === 'telegraph' ? 2.4 : 1);
            il.setWeak('weak_point', c.clip === 'open' && !st.il.calmed ? 'open' : 'closed');
          }
          il.setMeter(st.il.calmed ? 1 : ilProgress(st));
          il.update(dt, camera);
        }
      }

      // the lake brightens after Il is freed
      let water: THREE.Object3D | undefined;
      scene.traverse((o) => {
        if (!water && o.name === 'lake') water = o;
      });
      if (water && st.il.lakeLight > 0) {
        if (water !== lastWater) {
          lastWater = water;
          waterBase = null;
        }
        water.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
          const u = m?.uniforms;
          if (!u?.uShallow || !u.uDeep) return;
          if (!waterBase) waterBase = { shallow: (u.uShallow.value as THREE.Color).clone(), deep: (u.uDeep.value as THREE.Color).clone() };
          (u.uShallow.value as THREE.Color).copy(waterBase.shallow).lerp(tmpC.set(0x9af6e4), 0.7 * st.il.lakeLight);
          (u.uDeep.value as THREE.Color).copy(waterBase.deep).lerp(tmpC.set(0x2a8a9a), 0.75 * st.il.lakeLight);
        });
      }
    },
    handle(ev) {
      if (ev.type === 'story' && ev.name === 'fawn_seen') fawnLeave = 2.5;
    },
    dispose() {
      iva?.dispose();
      marta?.dispose();
      il?.dispose();
      deer?.dispose?.();
      root.removeFromParent();
      loading = new Set();
    },
  };
}

import * as THREE from 'three';
import { SKIN_TONES, type HeroLook } from '@shared/hero-look.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CharacterRig } from './character';

/**
 * Bake static meshes into one mesh per material under each animated pivot
 * (rest pose), so the rig costs a handful of draw calls instead of dozens.
 */
function bakeStatic(root: THREE.Object3D, pivots: THREE.Object3D[]) {
  root.updateMatrixWorld(true);
  const boundary = new Set<THREE.Object3D>([root, ...pivots]);
  const palette = new Set<string>();
  const vertexMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.02 });
  vertexMat.userData.bakeable = true;
  const isBoundary = (o: THREE.Object3D) => boundary.has(o) || (o.name.startsWith('hero-') && !(o as THREE.Mesh).isMesh);
  const visit = (b: THREE.Object3D) => {
    const buckets = new Map<THREE.Material, THREE.Mesh[]>();
    const nested: THREE.Object3D[] = [];
    const walk = (o: THREE.Object3D) => {
      for (const c of o.children) {
        if (isBoundary(c)) {
          nested.push(c);
          continue;
        }
        const m = c as THREE.Mesh;
        if (m.isMesh && (!m.name || /^hero-(torso|pelvis|head|bottom)/.test(m.name)) && !Array.isArray(m.material) && !m.material.transparent) {
          const key = vertexMat;
          const list = buckets.get(key) ?? [];
          list.push(m);
          buckets.set(key, list);
          palette.add((m.material as THREE.MeshStandardMaterial).color.getHexString());
        }
        walk(c);
      }
    };
    walk(b);
    const inv = new THREE.Matrix4().copy(b.matrixWorld).invert();
    for (const [material, list] of buckets) {
      if (list.length < 2 && !material.userData.bakeable) continue;
      const geos = list.map((m) => {
        const g = m.geometry.clone();
        g.deleteAttribute('uv');
        g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
        const flat = g.index ? g.toNonIndexed() : g;
        const col = (m.material as THREE.MeshStandardMaterial).color;
        const n = flat.attributes.position.count;
        const arr = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          arr[i * 3] = col.r;
          arr[i * 3 + 1] = col.g;
          arr[i * 3 + 2] = col.b;
        }
        flat.setAttribute('color', new THREE.BufferAttribute(arr, 3));
        return flat;
      });
      const merged = mergeGeometries(geos, false);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = true;
      for (const m of list) {
        m.parent?.remove(m);
        m.geometry.dispose();
      }
      b.add(mesh);
    }
    for (const n of nested) visit(n);
  };
  visit(root);
  vertexMat.userData.palette = [...palette];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.computeBoundingSphere();
    m.castShadow = m.geometry.boundingSphere!.radius > 0.14;
  });
}

function mat(color: string, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.02, ...opts });
}

const cap = (r: number, len: number, m: THREE.Material, seg = 6) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, seg, 14), m);
const ball = (r: number, m: THREE.Material, seg = 18) => new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), m);

/**
 * Customisable adult hero (separate from Jacqueline's stylised rig: no plaster cast, no ponytail,
 * no painted face). Joint pivots (shoulder/hip/knee) drive the animation, so look variations
 * (gender, height, build, clothes) never change how the body moves.
 */
export function createHeroAdult(look: HeroLook): CharacterRig {
  const root = new THREE.Group();
  root.name = 'char-hero-adult';
  const female = look.gender === 'female';
  const skinHex = SKIN_TONES[look.skin] ?? SKIN_TONES[1];

  const m = {
    skin: mat(skinHex, { roughness: 0.55 }),
    hair: mat(look.hairColor, { roughness: 0.9 }),
    top: mat(look.topColor, { roughness: 0.85 }),
    bottom: mat(look.bottomColor, { roughness: 0.85 }),
    shoe: mat(look.shoeColor, { roughness: 0.8 }),
    sole: mat(look.shoes === 'sneakers' ? '#f2f0ea' : '#1c1a18', { roughness: 0.9 }),
    belt: mat('#1a1410'),
    eye: mat('#1c1612', { roughness: 0.3 }),
    white: mat('#f4f1ea', { roughness: 0.3 }),
  };

  const body = new THREE.Group();
  body.name = 'hero-body';
  root.add(body);

  const shoulderW = female ? 0.255 : 0.3;
  const torsoR = (female ? 0.155 : 0.195) * (0.88 + look.build * 0.3);
  const hipW = female ? 0.115 : 0.1;
  const limbK = 0.88 + look.build * 0.3;
  const HIP_Y = 0.92;
  const THIGH = 0.4;
  const SHIN = 0.4;

  // Torso
  const torso = new THREE.Group();
  torso.position.y = HIP_Y;
  body.add(torso);
  const trunk = cap(torsoR, 0.34, m.top);
  trunk.name = 'hero-torso';
  trunk.position.y = 0.3;
  trunk.scale.set(1.12, 1, 0.82);
  const chest = ball(torsoR * 1.12, m.top);
  chest.position.set(0, 0.46, 0.01);
  chest.scale.set(1.12, 0.6, 0.78);
  const pelvis = ball(0.19, m.bottom);
  pelvis.name = 'hero-pelvis';
  pelvis.position.y = -0.02;
  pelvis.scale.set(female ? 1.22 : 1.1, 0.55, 0.85);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(torsoR * 1.02, 0.025, 8, 28), m.belt);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.08;
  belt.scale.set(1.12, 0.82, 1);
  torso.add(trunk, chest, pelvis, belt);
  if (look.top === 'vest') {
    // exposed shoulders: skin caps under the vest
    const sk = ball(0.09 * limbK, m.skin);
    sk.position.set(-shoulderW, 0.5, 0);
    const sk2 = sk.clone();
    sk2.position.x = shoulderW;
    torso.add(sk, sk2);
  }

  // Neck + head
  const neck = cap(0.058, 0.08, m.skin);
  neck.position.y = 0.66;
  const head = new THREE.Group();
  head.position.y = 0.84;
  const skull = ball(0.165, m.skin, 28);
  skull.name = 'hero-head';
  skull.scale.set(0.95, 1.08, 1.0);
  const jaw = ball(0.115, m.skin, 20);
  jaw.position.set(0, -0.08, 0.035);
  jaw.scale.set(female ? 0.92 : 1.05, 0.7, 0.9);
  const nose = ball(0.026, m.skin, 10);
  nose.position.set(0, -0.02, 0.165);
  const earL = ball(0.034, m.skin, 10);
  earL.position.set(-0.157, -0.01, 0);
  earL.scale.set(0.5, 1, 0.8);
  const earR = earL.clone();
  earR.position.x = 0.157;
  const eyeL = ball(0.022, m.eye, 12);
  eyeL.position.set(-0.058, 0.03, 0.14);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.058;
  const browMat = m.hair;
  const browL = cap(0.01, 0.05, browMat, 4);
  browL.rotation.z = Math.PI / 2 + 0.12;
  browL.position.set(-0.058, 0.075, 0.145);
  const browR = browL.clone();
  browR.rotation.z = Math.PI / 2 - 0.12;
  browR.position.x = 0.058;
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.008, 0.01), mat('#7a3c34'));
  mouth.position.set(0, -0.085, 0.152);
  head.add(skull, jaw, nose, earL, earR, eyeL, eyeR, browL, browR, mouth);

  // Hair
  const hairGroup = new THREE.Group();
  hairGroup.name = 'hero-hair';
  const hs = look.hairStyle;
  if (hs !== 'bald') {
    const crown = ball(0.172, m.hair, 26);
    crown.position.set(0, 0.035, -0.012);
    crown.scale.set(hs === 'buzz' ? 0.99 : 1.04, hs === 'buzz' ? 0.72 : 0.82, hs === 'buzz' ? 1.0 : 1.05);
    crown.position.y = hs === 'buzz' ? 0.045 : 0.05;
    hairGroup.add(crown);
    if (hs === 'short') {
      const fringe = ball(0.09, m.hair, 14);
      fringe.position.set(0.015, 0.14, 0.1);
      fringe.scale.set(1.5, 0.45, 0.7);
      const sideL = ball(0.06, m.hair, 12);
      sideL.position.set(-0.13, 0.0, -0.02);
      sideL.scale.set(0.6, 1.2, 1.1);
      const sideR = sideL.clone();
      sideR.position.x = 0.13;
      hairGroup.add(fringe, sideL, sideR);
    } else if (hs === 'long') {
      const back = cap(0.13, 0.3, m.hair, 8);
      back.position.set(0, -0.17, -0.1);
      back.scale.set(1.15, 1, 0.65);
      const lockL = cap(0.04, 0.22, m.hair, 6);
      lockL.position.set(-0.14, -0.1, 0.0);
      const lockR = lockL.clone();
      lockR.position.x = 0.14;
      hairGroup.add(back, lockL, lockR);
    } else if (hs === 'bun') {
      const bun = ball(0.07, m.hair, 14);
      bun.position.set(0, 0.2, -0.09);
      hairGroup.add(bun);
    }
  }
  head.add(hairGroup);

  // Beard
  if (look.beard !== 'none' && !female) {
    const bm = look.beard === 'stubble' ? mat(look.hairColor, { transparent: true, opacity: 0.38, roughness: 1 }) : m.hair;
    const chin = ball(0.12, bm, 18);
    chin.name = 'hero-beard';
    chin.position.set(0, look.beard === 'full' ? -0.1 : -0.085, 0.04);
    const k = look.beard === 'full' ? 1.12 : look.beard === 'short' ? 1.04 : 1.02;
    chin.scale.set(1.0 * k, look.beard === 'full' ? 0.95 : 0.7, 0.9 * k);
    head.add(chin);
    if (look.beard !== 'stubble') {
      const stache = cap(0.012, 0.07, bm, 4);
      stache.rotation.z = Math.PI / 2;
      stache.position.set(0, -0.055, 0.155);
      head.add(stache);
    }
  }
  torso.add(neck, head);

  // Arms (pivot at shoulder)
  const armLen = 0.3;
  const foreLen = 0.28;
  const longSleeve = look.top === 'long';
  const shortSleeve = look.top === 'tee';
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * shoulderW, 0.5, 0);
    const ball0 = ball(0.075 * limbK, look.top === 'vest' ? m.skin : m.top, 14);
    const upperSkin = cap(0.052 * limbK, armLen - 0.05, m.skin, 5);
    upperSkin.position.y = -armLen / 2;
    const sleeveLen = longSleeve ? armLen : shortSleeve ? armLen * 0.55 : 0;
    shoulder.add(ball0, upperSkin);
    if (sleeveLen > 0) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.066 * limbK, 0.062 * limbK, sleeveLen, 14), m.top);
      s.position.y = -sleeveLen / 2;
      shoulder.add(s);
    }
    const elbow = new THREE.Group();
    elbow.position.y = -armLen;
    const fore = cap(0.045 * limbK, foreLen - 0.06, m.skin, 5);
    fore.position.y = -foreLen / 2;
    elbow.add(fore);
    if (longSleeve) {
      const s2 = new THREE.Mesh(new THREE.CylinderGeometry(0.058 * limbK, 0.05 * limbK, foreLen * 0.75, 14), m.top);
      s2.position.y = -foreLen * 0.375;
      elbow.add(s2);
    }
    const hand = ball(0.05, m.skin, 12);
    hand.position.y = -foreLen - 0.02;
    hand.scale.set(0.9, 1.1, 0.7);
    elbow.add(hand);
    shoulder.add(elbow);
    return { shoulder, elbow, hand };
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);
  torso.add(armL.shoulder, armR.shoulder);

  // Tool in right hand
  const tool = new THREE.Group();
  tool.position.set(0, -0.04, 0.05);
  armR.elbow.add(tool);
  tool.position.y = -foreLen - 0.02;

  // Legs
  const shorts = look.bottom === 'shorts';
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * hipW, HIP_Y - 0.02, 0);
    const thighSkin = cap(0.075 * limbK, THIGH - 0.1, m.skin, 6);
    thighSkin.position.y = -THIGH / 2;
    hip.add(thighSkin);
    const clothLen = shorts ? THIGH * 0.62 : THIGH;
    const thighCloth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.087 * limbK, 0.078 * limbK, clothLen, 16),
      m.bottom,
    );
    thighCloth.name = 'hero-bottom';
    thighCloth.position.y = -clothLen / 2 + 0.01;
    hip.add(thighCloth);
    const knee = new THREE.Group();
    knee.position.y = -THIGH;
    const shinSkin = cap(0.058 * limbK, SHIN - 0.12, m.skin, 6);
    shinSkin.position.y = -SHIN / 2 - 0.02;
    knee.add(shinSkin);
    if (!shorts) {
      const shinCloth = new THREE.Mesh(
        new THREE.CylinderGeometry(0.074 * limbK, 0.062 * limbK, SHIN * 0.92, 16),
        m.bottom,
      );
      shinCloth.position.y = -SHIN * 0.46;
      knee.add(shinCloth);
      if (look.bottom === 'cargo') {
        const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.09), m.bottom);
        pocket.position.set(side * 0.082 * limbK, -0.2, 0.0);
        knee.add(pocket);
      }
    }
    const foot = new THREE.Group();
    foot.position.y = -SHIN;
    if (look.shoes === 'sandals') {
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.26), m.shoe);
      sole.position.set(0, 0.015, 0.07);
      const toes = ball(0.045, m.skin, 10);
      toes.position.set(0, 0.04, 0.16);
      toes.scale.set(1.05, 0.5, 1.2);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.02, 0.04), m.shoe);
      strap.position.set(0, 0.05, 0.08);
      foot.add(sole, toes, strap);
    } else {
      const high = look.shoes === 'boots';
      const shoe = cap(0.062, 0.14, m.shoe, 6);
      shoe.rotation.x = Math.PI / 2;
      shoe.position.set(0, 0.06, 0.07);
      shoe.scale.set(1, 1.05, 1.0);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.03, 0.27), m.sole);
      sole.position.set(0, 0.006, 0.075);
      foot.add(shoe, sole);
      if (high) {
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.07, 0.15, 14), m.shoe);
        shaft.position.set(0, 0.11, 0.0);
        foot.add(shaft);
      }
    }
    knee.add(foot);
    hip.add(knee);
    return { hip, knee, foot };
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);
  body.add(legL.hip, legR.hip);

  const h = THREE.MathUtils.lerp(0.93, 1.07, look.height) * (female ? 0.95 : 1);
  const w = THREE.MathUtils.lerp(0.94, 1.1, look.build);
  body.scale.set(w, h, w);

  body.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  bakeStatic(root, [body, torso, armL.shoulder, armR.shoulder, armL.elbow, armR.elbow, legL.hip, legR.hip, legL.knee, legR.knee, legL.foot, legR.foot, tool]);

  let anim = 'idle';
  let phase = 0;
  let animTimer = 0;

  function makeToolMesh(kind: string | null) {
    while (tool.children.length) tool.remove(tool.children[0]);
    if (!kind) return;
    const long = kind.includes('rifle') || kind.includes('gun');
    const mesh = new THREE.Mesh(
      long ? new THREE.BoxGeometry(0.07, 0.07, 0.75) : new THREE.BoxGeometry(0.07, 0.5, 0.07),
      mat('#6a4a2a'),
    );
    if (long) mesh.position.set(0, 0.0, 0.22);
    else mesh.position.set(0, -0.1, 0.05);
    tool.add(mesh);
  }

  const reset = () => {
    for (const a of [armL, armR]) {
      a.shoulder.rotation.set(0, 0, 0);
      a.elbow.rotation.set(0, 0, 0);
    }
    for (const l of [legL, legR]) {
      l.hip.rotation.set(0, 0, 0);
      l.knee.rotation.set(0, 0, 0);
      l.foot.rotation.set(0, 0, 0);
    }
    body.position.y = 0;
    torso.rotation.set(0, 0, 0);
    torso.position.y = HIP_Y;
  };

  return {
    root,
    id: 'hero',
    setSlots() {},
    setAnim(name) {
      if (name !== anim) {
        anim = name;
        animTimer = 0.4;
      }
    },
    holdTool: makeToolMesh,
    setVisibleBody(v) {
      body.visible = v;
    },
    update(dt) {
      animTimer = Math.max(0, animTimer - dt);
      const rate =
        anim === 'sprint' ? 11 : anim === 'run' ? 8.5 : anim === 'walk' ? 5.5 : anim.startsWith('swing') || anim === 'use_tool' ? 7 : 1.6;
      phase += dt * rate;
      const s = Math.sin(phase);
      reset();
      if (anim === 'idle') {
        torso.position.y = HIP_Y + Math.sin(phase) * 0.006;
        armL.shoulder.rotation.z = 0.08;
        armR.shoulder.rotation.z = -0.08;
        armL.elbow.rotation.x = -0.15;
        armR.elbow.rotation.x = -0.15;
      } else if (anim === 'jump' || anim === 'fall') {
        legL.hip.rotation.x = anim === 'jump' ? -0.5 : 0.35;
        legR.hip.rotation.x = anim === 'jump' ? -0.35 : 0.5;
        legL.knee.rotation.x = 0.6;
        legR.knee.rotation.x = 0.5;
        armL.shoulder.rotation.x = -1.0;
        armR.shoulder.rotation.x = -1.0;
        armL.shoulder.rotation.z = 0.5;
        armR.shoulder.rotation.z = -0.5;
      } else if (anim === 'aim_dart') {
        armR.shoulder.rotation.x = -1.45;
        armL.shoulder.rotation.x = -1.3;
        armL.shoulder.rotation.y = 0.4;
        armL.elbow.rotation.x = -0.5;
      } else if (anim === 'swing_axe' || anim === 'swing_pick' || anim === 'use_tool' || anim === 'throw_lasso' || anim === 'throw_net') {
        armR.shoulder.rotation.x = -1.9 + s * 1.0;
        armR.elbow.rotation.x = -0.4;
        armL.shoulder.rotation.x = -0.5;
        torso.rotation.y = s * 0.2;
      } else if (anim === 'crouch') {
        body.position.y = -0.3;
        legL.hip.rotation.x = -1.0;
        legR.hip.rotation.x = -1.0;
        legL.knee.rotation.x = 1.5;
        legR.knee.rotation.x = 1.5;
        torso.rotation.x = 0.25;
      } else if (anim === 'swim') {
        torso.rotation.x = 1.2;
        torso.position.y = HIP_Y - 0.25;
        legL.hip.rotation.x = s * 0.5;
        legR.hip.rotation.x = -s * 0.5;
        armL.shoulder.rotation.x = -2.2 + s * 0.8;
        armR.shoulder.rotation.x = -2.2 - s * 0.8;
      } else if (anim === 'ride_horse') {
        body.position.y = 0.5;
        legL.hip.rotation.x = -1.1;
        legR.hip.rotation.x = -1.1;
        legL.hip.rotation.z = -0.5;
        legR.hip.rotation.z = 0.5;
        legL.knee.rotation.x = 1.1;
        legR.knee.rotation.x = 1.1;
        armL.shoulder.rotation.x = -0.8;
        armR.shoulder.rotation.x = -0.8;
      } else {
        const amp = anim === 'walk' ? 0.55 : 0.9;
        legL.hip.rotation.x = s * amp;
        legR.hip.rotation.x = -s * amp;
        legL.knee.rotation.x = Math.max(0, -s) * amp * 1.3;
        legR.knee.rotation.x = Math.max(0, s) * amp * 1.3;
        armL.shoulder.rotation.x = -s * amp * 0.9;
        armR.shoulder.rotation.x = s * amp * 0.9;
        armL.elbow.rotation.x = anim === 'walk' ? -0.2 : -0.9;
        armR.elbow.rotation.x = anim === 'walk' ? -0.2 : -0.9;
        torso.rotation.x = anim === 'walk' ? 0.03 : 0.12;
        body.position.y = Math.abs(Math.cos(phase)) * 0.025;
      }
      if (animTimer <= 0 && (anim.startsWith('swing') || anim === 'use_tool' || anim.startsWith('throw'))) anim = 'idle';
    },
  };
}

export function disposeRig(rig: { root: THREE.Object3D }) {
  rig.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mm of mats) mm?.dispose();
  });
}

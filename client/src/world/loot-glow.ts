/**
 * GFX-4 loot glow (see loot-glow-model.ts): a grade-coloured ring and, for Superior+, an additive light beam on a pile that
 * holds a unique item. Shared geometry, one material per grade; the beam is the only extra draw (one per Superior+ pile).
 */
import * as THREE from 'three';
import { BEAM_HEX, beamFade, beamOpacity, glowLook, GRADE_HEX, PLAIN_RING } from './loot-glow-model.ts';

const RING_GEO = new THREE.RingGeometry(0.42, 0.52, 20).rotateX(-Math.PI / 2);
const BEAM_GEO = new THREE.CylinderGeometry(0.2, 0.34, 1, 14, 1, true).translate(0, 0.5, 0);

let fadeTex: THREE.DataTexture | null = null;
function fadeTexture(): THREE.DataTexture {
  if (fadeTex) return fadeTex;
  const n = 64;
  const data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const a = Math.round(255 * beamFade(i / (n - 1)));
    data.set([a, a, a, 255], i * 4);
  }
  fadeTex = new THREE.DataTexture(data, 1, n, THREE.RGBAFormat);
  fadeTex.needsUpdate = true;
  fadeTex.magFilter = THREE.LinearFilter;
  return fadeTex;
}

const ringMats = new Map<number, THREE.MeshBasicMaterial>();
const beamMats = new Map<number, THREE.MeshBasicMaterial>();

function ringMat(grade: number): THREE.MeshBasicMaterial {
  let m = ringMats.get(grade);
  if (!m) {
    const look = glowLook(grade);
    m = new THREE.MeshBasicMaterial({ color: look.ring, transparent: true, opacity: look.ringOpacity, depthWrite: false });
    ringMats.set(grade, m);
  }
  return m;
}

function beamMat(grade: number): THREE.MeshBasicMaterial {
  let m = beamMats.get(grade);
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      color: BEAM_HEX[grade] ?? glowLook(grade).ring,
      alphaMap: fadeTexture(),
      transparent: true,
      opacity: beamOpacity(grade, 0),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    beamMats.set(grade, m);
  }
  return m;
}

/** The ring (and beam) for a pile: plain piles get today's ring. */
export function lootGlow(grade: number): THREE.Object3D[] {
  const look = glowLook(grade);
  const ring = new THREE.Mesh(RING_GEO, grade < 0 ? ringMat(-1) : ringMat(look.grade));
  ring.name = 'loot-ring';
  ring.userData.lootGrade = look.grade;
  const out: THREE.Object3D[] = [ring];
  if (look.beam > 0) {
    const beam = new THREE.Mesh(BEAM_GEO, beamMat(look.grade));
    beam.name = 'loot-beam';
    beam.scale.set(1, look.beam, 1);
    beam.renderOrder = 2;
    beam.userData.lootGrade = look.grade;
    out.push(beam);
  }
  return out;
}

const boxMats = new Map<number, THREE.MeshLambertMaterial>();
/** The item box of a pile holding a unique item, in its grade colour (plain piles keep their gold box). */
export function gradeBoxMat(grade: number): THREE.MeshLambertMaterial {
  const g = Math.max(0, Math.min(4, Math.round(grade)));
  let m = boxMats.get(g);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color: GRADE_HEX[g], emissive: GRADE_HEX[g], emissiveIntensity: g >= 2 ? 0.28 : 0.1 });
    boxMats.set(g, m);
  }
  return m;
}

/** Once per frame: the beams breathe (one opacity per grade, shared by every pile of that grade). */
export function updateLootGlow(time: number): void {
  for (const [g, m] of beamMats) m.opacity = beamOpacity(g, time);
}

export const PLAIN_RING_HEX = PLAIN_RING;

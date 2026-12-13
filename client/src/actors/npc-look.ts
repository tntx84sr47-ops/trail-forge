import * as THREE from 'three';
import { Poser } from './pose';
import { midCandidate, midPose, easeMid } from './npc-mid-motion';
import { yardArt, type YardKind } from './npc-yard-art';
import { marketSample, type MarketSample } from './npc-market-art';
import { joint, into, mergeStatic } from './character';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { NpcState } from '@shared/index.ts';
import { npcHash, npcTool, pickShownVillagers, turnToward, villagerToolIn, villagerYardProp, villagerFarLookKey, farWalkCue, type NpcTool } from './npc-style';
import { villagerFaceArt } from './npc-face-live'; // ==== LEAD ==== NPC face art in the game
import { villagerCostume } from './npc-costume-live'; // ==== LEAD ==== NPC profession costume in the game
import { batchRig, batchableMaterial, batchKey } from '../render/world2/rig-batch'; // W10: the whole villager in 1-2 draw calls
import { GARMENT_COLOR, bodyKind, bodyScale, garmentFor, lodFaceDetail, lodLatheSegments, lodRadial, type PeopleLod } from './people-motion';

/**
 * WORLD N1 — village people that read as people. Same joint skeleton and draw-call budget as the old capsule villager
 * (one merged mesh per joint, ~12 calls), but built from shaped parts:
 *  - a face (eyes, brows, nose, mouth, ears), a neck, hair by gender/age (short, bun, braid, beard for older men, grey for elders);
 *  - a tunic that narrows at the waist and flares over the hips, belt with pouch, sleeves and cuffs, hands, trousers, boots;
 *  - work clothes and the right tool per profession (axe, pick, hammer, sickle, fishing rod, staff, spear, basket, apron, hats).
 * Every villager gets a stable variation from its id (tunic shade, trouser colour, hair style), so a village is not clones.
 * No firearms, no blades beyond work tools (owner rules). Only plain colours: everything merges into vertex colours.
 */

export const NPC_PALETTES = [
  { skin: '#e0b898', cloth: '#6a3a1a', hair: '#1a120c', accent: '#c4a15a' },
  { skin: '#c9956a', cloth: '#2f4a3a', hair: '#2a1a10', accent: '#8a4a2a' },
  { skin: '#f0d0b0', cloth: '#e8e2d4', hair: '#d8c8a0', accent: '#4a6a8a' },
  { skin: '#b07a4a', cloth: '#5a2a1a', hair: '#0e0a08', accent: '#d4543a' },
];
const TROUSERS = ['#3a2e24', '#2f3440', '#4a3f2c', '#3b3a30'];
const BOOTS = ['#3a2616', '#2a1c12', '#4a321e'];

const cache = new Map<string, THREE.MeshStandardMaterial>();
function M(c: string): THREE.MeshStandardMaterial {
  let m = cache.get(c);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0.03 });
    cache.set(c, m);
  }
  return m;
}
function shade(hex: string, k: number): string {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.min(0.92, Math.max(0.06, hsl.l * k)));
  return '#' + c.getHexString();
}
const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
/** N6: a small prop group as ONE mesh (vertex colours, shared material): a yard pile costs a single draw call. */
function flattenProp(g: THREE.Object3D): THREE.Object3D {
  g.updateMatrixWorld(true);
  const geos: THREE.BufferGeometry[] = [];
  g.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return; // W10: the rig batch is a copy of the parts
    const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld);
    const mat = m.material as THREE.MeshStandardMaterial;
    const keep = mat.vertexColors && geo.attributes.color ? geo.attributes.color : null; // merged rig parts carry their colours
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && !(k === 'color' && keep)) geo.deleteAttribute(k);
    if (!keep) {
      const col = mat.color;
      const n = geo.attributes.position!.count;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) arr.set([col.r, col.g, col.b], i * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    } else if (keep.itemSize !== 3) return;
    geos.push(geo);
  });
  const merged = geos.length ? mergeGeometries(geos, false) : null;
  for (const geo of geos) geo.dispose();
  return merged ? new THREE.Mesh(merged, propMat) : g;
}

function mesh(geo: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, M(color));
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}
function lathe(profile: [number, number][], seg = 14): THREE.LatheGeometry {
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
  );
}

/** Frontier garment on the shared torso. A few boxes, or a short coat, so the silhouette changes at play distance. */
function addGarment(torsoP: THREE.Object3D, kind: ReturnType<typeof garmentFor>, female: boolean, lod: PeopleLod) {
  const color = GARMENT_COLOR[kind];
  if (kind === 'vest') {
    into(torsoP,
      mesh(new THREE.BoxGeometry(0.11, 0.34, 0.025), color, -0.075, 1.18, 0.155),
      mesh(new THREE.BoxGeometry(0.11, 0.34, 0.025), color, 0.075, 1.18, 0.155));
  } else if (kind === 'coat') {
    const coat = mesh(lathe([[0, 0.56], [female ? 0.29 : 0.27, 0.56], [0.25, 0.9], [0.23, 1.22], [0.16, 1.38], [0, 1.4]], lodLatheSegments(lod)), color);
    coat.scale.set(1.08, 1, 0.8);
    into(torsoP, coat);
  } else if (kind === 'neckerchief') {
    const knot = mesh(new THREE.BoxGeometry(0.18, 0.09, 0.02), color, 0, 1.4, 0.145);
    knot.rotation.x = 0.45;
    into(torsoP, knot, mesh(new THREE.BoxGeometry(0.045, 0.18, 0.016), color, 0, 1.28, 0.15));
  } else {
    into(torsoP,
      mesh(new THREE.BoxGeometry(0.028, 0.46, 0.02), color, -0.08, 1.15, 0.15),
      mesh(new THREE.BoxGeometry(0.028, 0.46, 0.02), color, 0.08, 1.15, 0.15));
  }
}

/** Build a single merged ground prop with existing vertex-color material.
 * Local ground plane y=0, no collision or inventory. */
function domesticGroundProp(kind: 'bowl' | 'pail'): THREE.Object3D {
  const g = new THREE.Group();
  if (kind === 'bowl') {
    const clay = lathe([[0,.014],[.063,.014],[.082,.025],[.113,.075],[.116,.084],[.109,.089],[.102,.082],[.073,.036],[.041,.03],[0,.03]], 16);
    g.add(mesh(clay, '#a16a49'));
    const rim = mesh(new THREE.TorusGeometry(.109,.005,5,16), '#c28a60',0,.084,0);
    rim.rotation.x=Math.PI/2;g.add(rim);
  } else {
    // Open tapered wooden vessel, dark interior floor, two hoops and an upright bail.
    const vessel = lathe([[0,.018],[.082,.018],[.087,.027],[.103,.205],[.104,.214],[.095,.214],[.078,.04],[0,.04]], 14);
    g.add(mesh(vessel,'#99724a'));
    for (const [y,r] of [[.045,.09],[.17,.102]] as const) {
      const hoop=mesh(new THREE.TorusGeometry(r,.006,5,14),'#564838',0,y,0);
      hoop.rotation.x=Math.PI/2;g.add(hoop);
    }
    const bail=mesh(new THREE.TorusGeometry(.105,.005,5,14,Math.PI),'#645b4a',0,.20,0);
    g.add(bail);
    for(const x of [-.103,.103])g.add(mesh(new THREE.SphereGeometry(.012,6,5),'#665744',x,.20,0));
  }
  const flat=flattenProp(g);
  if(flat!==g)g.traverse(o=>{if((o as THREE.Mesh).isMesh)(o as THREE.Mesh).geometry.dispose();});
  flat.name='npc-domestic-'+kind;
  flat.visible=false;
  return flat;
}

/** A trader's portable sample tray, not an inventory or a new market building.
 * One merged mesh; display only at the actual arrived trade task. */
function marketTray(kind: MarketSample): THREE.Object3D {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(.38,.045,.28),'#805c3b',0,.027,0));
  for (const x of [-.18,.18]) g.add(mesh(new THREE.BoxGeometry(.025,.06,.28),'#a17a4f',x,.058,0));
  for (const z of [-.13,.13]) g.add(mesh(new THREE.BoxGeometry(.35,.06,.025),'#a17a4f',0,.058,z));
  if (kind === 'produce') {
    for(let i=0;i<7;i++){
      const x=(i%3-1)*.10,z=(Math.floor(i/3)-1)*.075;
      const fruit=mesh(new THREE.SphereGeometry(.043,8,6),i%3===0?'#9f613a':i%3===1?'#a6a05b':'#ba874d',x,.102,z);
      fruit.scale.set(.96,1.04,.91);g.add(fruit);
      g.add(mesh(new THREE.CylinderGeometry(.003,.005,.018,5),'#6c5634',x,.15,z));
    }
  } else if (kind === 'vessels') {
    for(const x of [-.10,.09]){
      g.add(mesh(lathe([[0,.05],[.045,.05],[.066,.09],[.065,.15],[.041,.20],[.046,.21],[.036,.215],[.031,.20],[.033,.13],[0,.09]],12),x<0?'#9c654d':'#b68158',x,0,0));
      const rim=mesh(new THREE.TorusGeometry(.041,.004,4,12),'#d0a47c',x,.21,0);rim.rotation.x=Math.PI/2;g.add(rim);
    }
  } else {
    for(let i=0;i<3;i++){
      const x=(i-1)*.10;
      g.add(mesh(new THREE.BoxGeometry(.09,.065,.20),['#817e63','#a28568','#766456'][i]!,x,.083,0));
      g.add(mesh(new THREE.BoxGeometry(.092,.009,.022),'#c6b49a',x,.119,0));
    }
  }
  const flat=flattenProp(g);
  if(flat!==g)g.traverse(o=>{if((o as THREE.Mesh).isMesh)(o as THREE.Mesh).geometry.dispose();});
  flat.name='npc-market-sample';
  flat.visible=false;
  return flat;
}

/** Tool group in the right forearm's local frame (elbow pivot): the grip sits in the hand, the head points forward/up. */
function makeTool(kind: NpcTool, handY: number): THREE.Group {
  const g = new THREE.Group();
  const wood = '#7a5432';
  const iron = '#8e9298';
  if (kind === 'axe') {
    g.add(mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.72, 7), wood, 0, 0.22, 0));
    const blade = mesh(new THREE.BoxGeometry(0.035, 0.13, 0.16), iron, 0, 0.52, 0.07);
    const edge = mesh(new THREE.BoxGeometry(0.02, 0.17, 0.04), '#c4c8cc', 0, 0.52, 0.16);
    g.add(blade, edge);
  } else if (kind === 'pick') {
    g.add(mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.74, 7), wood, 0, 0.23, 0));
    const head = mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.46, 6), iron, 0, 0.56, 0);
    head.rotation.x = Math.PI / 2;
    g.add(head);
  } else if (kind === 'hammer') {
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.42, 7), wood, 0, 0.1, 0));
    g.add(mesh(new THREE.BoxGeometry(0.07, 0.07, 0.16), iron, 0, 0.3, 0.02));
  } else if (kind === 'sickle') {
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.2, 6), wood, 0, 0.02, 0));
    const blade = mesh(new THREE.TorusGeometry(0.1, 0.012, 5, 12, Math.PI * 1.2), '#b8bcc2', 0, 0.2, 0.06);
    blade.rotation.y = Math.PI / 2;
    g.add(blade);
  } else if (kind === 'rod') {
    g.add(mesh(new THREE.CylinderGeometry(0.008, 0.02, 1.6, 6), '#9a7a4a', 0, 0.7, 0));
  } else if (kind === 'staff') {
    g.add(mesh(new THREE.CylinderGeometry(0.026, 0.028, 1.6, 7), wood, 0, 0.35, 0));
  } else if (kind === 'knife') {
    g.add(mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.1, 6), wood, 0, 0, 0));
    g.add(mesh(new THREE.BoxGeometry(0.012, 0.16, 0.03), '#c4c8cc', 0, 0.12, 0));
  }
  // grip at the hand, shaft forward: the elbow frame's -y runs down the forearm
  g.position.set(0, handY, 0.04);
  g.rotation.x = Math.PI / 2;
  g.name = 'npc-tool';
  return g;
}

/**
 * Build a villager: returns the same contract FaunaView expects from createNpcMesh —
 * userData.{torsoMat, baseCloth, role, mood, hips, tool, cargoMeshes, poser} — plus userData.joints and userData.look for npc-life.
 */
export function createVillager(n: NpcState, restOnly = false, lod: PeopleLod = 'near'): THREE.Group {
  const g = new THREE.Group();
  const ownedMaterials = new Set<THREE.Material>();
  g.userData.npcOwnedMaterials = ownedMaterials;
  const pal = NPC_PALETTES[((n.palette % NPC_PALETTES.length) + NPC_PALETTES.length) % NPC_PALETTES.length]!;
  const child = n.role === 'child' || n.profession === 'child';
  const elder = n.role === 'elder' || n.profession === 'elder';
  const female = n.gender === 'f';
  // G6 village extras pass a partial NpcState (no id): vary them by palette instead
  const key = typeof n.id === 'string' ? n.id : `extra${n.palette ?? 0}`;
  const h1 = npcHash(key, 1);
  const h2 = npcHash(key, 2);
  const h3 = npcHash(key, 3);
  const scale = child ? 0.62 : elder ? 0.92 : 1;
  const shape = bodyScale(bodyKind(h2, child, elder));
  const hips = new THREE.Group();
  hips.scale.set(scale * shape.x, scale * shape.y, scale * shape.z);

  const skin = pal.skin;
  const cloth = shade(pal.cloth, 0.85 + h1 * 0.35);
  const clothDark = shade(cloth, 0.72);
  const accent = pal.accent;
  const hair = elder ? (h2 < 0.5 ? '#cfcac0' : '#a8a49a') : pal.hair;
  const trousers = TROUSERS[Math.floor(h2 * TROUSERS.length)]!;
  const boots = BOOTS[Math.floor(h3 * BOOTS.length)]!;

  const body = new THREE.Group();
  const HIP: [number, number, number] = [0, 0.9, 0];
  const torsoP = joint(body, HIP);
  const NECK: [number, number, number] = [0, 1.5, 0];
  const headP = joint(torsoP, NECK, HIP);

  // ---- torso: tunic (waist → chest → shoulders), skirt flare over the hips, belt with pouch, collar
  const tunicSeg = lodLatheSegments(lod);
  const tunic = mesh(
    lathe(female
      ? [[0.0, 0.66], [0.25, 0.66], [0.22, 0.8], [0.17, 0.95], [0.165, 1.02], [0.19, 1.2], [0.2, 1.3], [0.18, 1.41], [0.09, 1.48], [0.0, 1.49]]
      : [[0.0, 0.7], [0.23, 0.7], [0.205, 0.82], [0.18, 0.95], [0.185, 1.05], [0.205, 1.22], [0.215, 1.33], [0.19, 1.42], [0.09, 1.48], [0.0, 1.49]], tunicSeg),
    cloth,
  );
  tunic.scale.set(1, 1, 0.74);
  const belt = mesh(new THREE.TorusGeometry(0.172, 0.022, 6, 18), '#4a3220', 0, 0.97, 0);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1, 0.74, 1);
  const buckle = mesh(new THREE.BoxGeometry(0.05, 0.04, 0.02), '#b89a5a', 0, 0.97, 0.13);
  const pouch = mesh(new THREE.BoxGeometry(0.08, 0.09, 0.05), '#5a3e26', -0.13, 0.92, 0.08);
  const collar = mesh(new THREE.TorusGeometry(0.075, 0.02, 6, 14), clothDark, 0, 1.47, 0.01);
  collar.rotation.x = Math.PI / 2;
  const hem = mesh(new THREE.TorusGeometry(female ? 0.245 : 0.225, 0.016, 5, 20), clothDark, 0, female ? 0.67 : 0.71, 0);
  hem.rotation.x = Math.PI / 2;
  hem.scale.set(1, 0.74, 1);
  into(torsoP, tunic, belt, buckle, pouch, collar, hem);
  addGarment(torsoP, garmentFor(h3, female, elder), female, lod);
  // ==== LEAD begin ==== profession costume (one vertex-coloured mesh, hip-local frame), ART-INT-1
  const costume = villagerCostume(n, key, { female });
  if (costume) {
    torsoP.add(costume);
    if (!Array.isArray(costume.material)) ownedMaterials.add(costume.material);
  }
  // ==== LEAD end ====

  // ---- head: neck, egg-shaped head, face, ears, hair
  const headParts: THREE.Object3D[] = [];
  headParts.push(mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.12, 8), skin, 0, 1.53, 0));
  const head = mesh(new THREE.SphereGeometry(0.15, 16, 12), skin, 0, 1.66, 0.005);
  head.scale.set(0.93, 1.06, 0.98);
  headParts.push(head);
  const eye = '#20160f';
  headParts.push(mesh(new THREE.SphereGeometry(0.019, 6, 5), eye, -0.05, 1.675, 0.133), mesh(new THREE.SphereGeometry(0.019, 6, 5), eye, 0.05, 1.675, 0.133));
  const browC = elder ? '#d8d4cc' : shade(pal.hair, 1.1);
  headParts.push(mesh(new THREE.BoxGeometry(0.055, 0.012, 0.02), browC, -0.05, 1.712, 0.134), mesh(new THREE.BoxGeometry(0.055, 0.012, 0.02), browC, 0.05, 1.712, 0.134));
  const nose = mesh(new THREE.ConeGeometry(0.024, 0.065, 6), shade(skin, 0.9), 0, 1.645, 0.15);
  nose.rotation.x = Math.PI / 2;
  headParts.push(nose);
  headParts.push(mesh(new THREE.BoxGeometry(0.05, 0.011, 0.012), shade(skin, 0.62), 0, 1.6, 0.135));
  for (const sx of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.034, 6, 5), shade(skin, 0.94), sx * 0.142, 1.66, -0.005);
    ear.scale.set(0.45, 1, 0.75);
    headParts.push(ear);
  }
  const cap = mesh(new THREE.SphereGeometry(0.162, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.56), hair, 0, 1.675, -0.012);
  cap.rotation.x = -0.32;
  headParts.push(cap);
  const style = female ? (h3 < 0.4 ? 'braid' : h3 < 0.75 ? 'bun' : 'long') : child ? 'short' : h3 < 0.5 ? 'short' : 'shaggy';
  if (style === 'bun') headParts.push(mesh(new THREE.SphereGeometry(0.07, 10, 8), hair, 0, 1.73, -0.14));
  if (style === 'braid') {
    headParts.push(mesh(new THREE.SphereGeometry(0.11, 10, 8), hair, 0, 1.62, -0.09));
    for (let i = 0; i < 4; i++) headParts.push(mesh(new THREE.SphereGeometry(0.045 - i * 0.004, 8, 6), hair, 0, 1.5 - i * 0.075, -0.15 - i * 0.01));
  }
  if (style === 'long') {
    const back = mesh(new THREE.CapsuleGeometry(0.11, 0.2, 4, 10), hair, 0, 1.52, -0.08);
    back.scale.set(1.15, 1, 0.6);
    headParts.push(back);
  }
  if (style === 'shaggy') {
    const back = mesh(new THREE.SphereGeometry(0.15, 10, 8), hair, 0, 1.6, -0.06);
    back.scale.set(1.05, 0.7, 0.9);
    headParts.push(back);
  }
  const bearded = !female && !child && (elder || h1 > 0.62);
  if (bearded) {
    const beard = mesh(new THREE.SphereGeometry(0.1, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), hair, 0, 1.62, 0.06);
    beard.scale.set(1, elder ? 1.4 : 1.05, 0.9);
    headParts.push(beard);
  }
  // ==== LEAD begin ==== art face (one batchable mesh) instead of the primitive head parts; headwear below stays
  const artFace = villagerFaceArt(n, key, { skin, hair, cloth, female, child, elder, detail: lodFaceDetail(lod) });
  if (artFace) {
    headParts.length = 0; artFace.position.set(0, 1.5, 0); headParts.push(artFace);
    if (!Array.isArray(artFace.material)) ownedMaterials.add(artFace.material);
  }
  // ==== LEAD end ====
  // headwear by profession / role
  const prof = n.profession;
  if (prof === 'lumberjack') {
    const knit = mesh(new THREE.SphereGeometry(0.168, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), h2 < 0.5 ? '#a8322a' : '#3f5a7a', 0, 1.69, -0.01);
    knit.scale.set(1, 1.15, 1);
    headParts.push(knit, mesh(new THREE.SphereGeometry(0.035, 6, 5), '#e8e2d4', 0, 1.88, -0.01));
  } else if (prof === 'farmer' || n.role === 'rancher') {
    const straw = n.role === 'rancher' ? '#4a3220' : '#d6bc6a';
    headParts.push(mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.1, 14), straw, 0, 1.8, 0));
    headParts.push(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.018, 18), straw, 0, 1.75, 0));
  } else if (prof === 'forager') {
    const hood = mesh(new THREE.SphereGeometry(0.19, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.62), accent, 0, 1.66, -0.04);
    hood.rotation.x = -0.45;
    headParts.push(hood);
  } else if (prof === 'guard') {
    headParts.push(mesh(new THREE.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), '#6a6e74', 0, 1.69, 0));
  } else if (prof === 'fisher') {
    const brim = mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.05, 14), '#c8b070', 0, 1.79, -0.01);
    headParts.push(brim, mesh(new THREE.SphereGeometry(0.15, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.5), '#c8b070', 0, 1.77, -0.01));
  }
  into(headP, ...headParts);
  if (child) headP.scale.setScalar(1.18);

  // ---- arms: shoulder cap + sleeve on the upper arm, cuff + forearm + hand on the elbow
  const SH_X = 0.27 * shape.shoulder;
  const armRad = lodRadial(lod);
  const mkArm = (sx: number) => {
    const shAbs: [number, number, number] = [sx * SH_X, 1.39, 0];
    const elAbs: [number, number, number] = [sx * (SH_X + 0.02), 1.12, 0];
    const sp = joint(torsoP, shAbs, HIP);
    const ep = joint(sp, elAbs, shAbs);
    const capS = mesh(new THREE.SphereGeometry(0.075, armRad, 6), cloth, sx * SH_X, 1.385, 0);
    const sleeve = mesh(new THREE.CapsuleGeometry(0.062, 0.17, 3, armRad), cloth, sx * (SH_X + 0.01), 1.255, 0);
    into(sp, capS, sleeve);
    const cuff = mesh(new THREE.CylinderGeometry(0.058, 0.06, 0.06, armRad), clothDark, sx * (SH_X + 0.02), 1.08, 0.005);
    const fore = mesh(new THREE.CapsuleGeometry(0.046, 0.16, 3, armRad), skin, sx * (SH_X + 0.02), 0.97, 0.01);
    const hand = mesh(new THREE.SphereGeometry(0.052, armRad, 6), skin, sx * (SH_X + 0.02), 0.85, 0.02);
    hand.scale.set(0.8, 1.1, 0.95);
    into(ep, cuff, fore, hand);
    // Persistent center marker: mesh batching may remove the original hand mesh.
    const handCenter = new THREE.Object3D();
    handCenter.name = 'npc-hand-center';
    handCenter.position.copy(hand.position);
    ep.add(handCenter);
    return { shoulder: sp, elbow: ep, handCenter, handAbsY: 0.85, x: sx * (SH_X + 0.02) };
  };
  const armL = mkArm(-1);
  const armR = mkArm(1);

  // ---- legs: trousers, boots with a toe
  const mkLeg = (sx: number) => {
    const x = sx * 0.1;
    const hipAbs: [number, number, number] = [x, 0.86, 0];
    const kneeAbs: [number, number, number] = [x, 0.48, 0];
    const footAbs: [number, number, number] = [x, 0.08, 0];
    const hp = joint(body, hipAbs);
    const kp = joint(hp, kneeAbs, hipAbs);
    const fp = joint(kp, footAbs, kneeAbs);
    const rad = lodRadial(lod);
    into(hp, mesh(new THREE.CapsuleGeometry(0.083, 0.24, 3, rad), trousers, x, 0.67, 0));
    into(kp, mesh(new THREE.CapsuleGeometry(0.062, 0.2, 3, rad), trousers, x, 0.28, 0));
    const shaft = mesh(new THREE.CylinderGeometry(0.074, 0.068, 0.12, rad), boots, x, 0.1, 0.02);
    const foot = mesh(new THREE.SphereGeometry(0.075, rad, 6), boots, x, 0.03, 0.055);
    foot.scale.set(0.95, 0.5, 1.7);
    const cuffB = mesh(new THREE.TorusGeometry(0.072, 0.012, 4, rad + 4), shade(boots, 1.3), x, 0.155, 0);
    cuffB.rotation.x = Math.PI / 2;
    into(fp, shaft, foot, cuffB);
    return { hip: hp, knee: kp, foot: fp };
  };
  const legL = mkLeg(-1);
  const legR = mkLeg(1);

  // ---- profession body gear
  const gear: THREE.Object3D[] = [];
  if (prof === 'mason' || prof === 'builder' || n.taskKind === 'build') {
    const apron = mesh(new THREE.BoxGeometry(0.27, 0.5, 0.02), prof === 'mason' ? '#6b4a2e' : '#8a6a44', 0, 0.98, 0.145);
    apron.rotation.x = -0.06;
    gear.push(apron, mesh(new THREE.BoxGeometry(0.2, 0.03, 0.02), '#5a3e26', 0, 1.36, 0.15));
  }
  if (prof === 'forager' || prof === 'porter') {
    const basket = mesh(lathe([[0, 0], [0.13, 0], [0.16, 0.1], [0.17, 0.3], [0.165, 0.31], [0, 0.31]], 12), '#a07840', 0, 0.98, -0.25);
    gear.push(basket, mesh(new THREE.TorusGeometry(0.16, 0.012, 4, 14), '#7a5830', 0, 1.29, -0.25));
    for (const sx of [-1, 1]) gear.push(mesh(new THREE.BoxGeometry(0.03, 0.42, 0.02), '#5a3e26', sx * 0.12, 1.18, 0.0));
  }
  if (n.role === 'trader' || prof === 'trader') {
    const strap = mesh(new THREE.BoxGeometry(0.035, 0.62, 0.02), '#5a3e26', 0, 1.18, 0.135);
    strap.rotation.z = 0.62;
    gear.push(strap, mesh(new THREE.BoxGeometry(0.2, 0.17, 0.08), accent, 0.17, 0.9, 0.06));
    const scarf = mesh(new THREE.TorusGeometry(0.08, 0.03, 6, 12), accent, 0, 1.45, 0.01);
    scarf.rotation.x = Math.PI / 2;
    gear.push(scarf);
  }
  if (n.role === 'hunter' || prof === 'hunter') {
    const quiver = mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.45, 8), '#6b4a2e', 0.08, 1.15, -0.2);
    quiver.rotation.z = -0.4;
    gear.push(quiver);
    for (let i = 0; i < 3; i++) gear.push(mesh(new THREE.ConeGeometry(0.018, 0.06, 4), '#d8d0c0', 0.15 + i * 0.02, 1.42 - i * 0.01, -0.2));
  }
  if (prof === 'guard') {
    const vest = mesh(new THREE.BoxGeometry(0.36, 0.34, 0.27), '#5a4a38', 0, 1.22, 0);
    gear.push(vest);
  }
  if (elder) gear.push(mesh(new THREE.BoxGeometry(0.42, 0.18, 0.04), shade(accent, 0.8), 0, 1.36, -0.13)); // shawl
  if (gear.length) into(torsoP, ...gear);
  if (n.role === 'hunter') {
    const spear = mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 7), '#8a6a40', armR.x, 0.95, 0.06);
    const tip = mesh(new THREE.ConeGeometry(0.035, 0.13, 6), '#a8acb0', armR.x, 1.75, 0.06); // hunting spear, held upright
    into(armR.elbow, spear, tip);
  }

  // Far representation needs the exact rest silhouette, not hidden tools,
  // ground props, pose controller or skinning batch. Flatten directly afterwards.
  if (restOnly) {
    hips.add(body);
    g.add(hips);
    g.userData.midJoints = { torso: torsoP, head: headP, armL, armR, legL, legR };
    return g;
  }

  // ---- work props shown only when relevant (hidden meshes cost no draw call)
  const toolKind = npcTool(n);
  const tool = makeTool(toolKind ?? 'axe', -(1.12 - armR.handAbsY));
  tool.position.x = 0;
  tool.visible = false;
  armR.elbow.add(tool);
  // N6: the other work tools, hidden until the work needs them (a porter splitting logs holds an axe, not a sack)
  const tools: Partial<Record<Exclude<NpcTool, null>, THREE.Group>> = { [toolKind ?? 'axe']: tool };
  for (const k of ['axe', 'pick', 'sickle', 'hammer', 'rod', 'staff', 'knife'] as const) {
    if (tools[k]) continue;
    const t = makeTool(k, -(1.12 - armR.handAbsY));
    t.position.x = 0;
    t.visible = false;
    armR.elbow.add(t);
    tools[k] = t;
  }
  const log = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 9), '#7a5230', -0.05, 0.6, -0.05);
  log.rotation.z = Math.PI / 2;
  log.visible = false;
  const rock = mesh(new THREE.DodecahedronGeometry(0.2, 0), '#8d8f94', -0.05, 0.65, -0.02);
  rock.visible = false;
  const sack = mesh(new THREE.SphereGeometry(0.2, 9, 7), '#b8a070', -0.05, 0.6, -0.12);
  sack.scale.set(1, 1.15, 0.9);
  sack.visible = false;
  torsoP.add(log, rock, sack);

  // N3: a stump to sit on at night (outside the merged rig, hidden until the villager sits: no draw call by day)
  const seat = mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.46, 9), '#6b4a2e', 0, 0.23 * scale, -0.12 * scale);
  seat.visible = false;
  seat.name = 'npc-seat';
  g.add(seat);
  // N6: the yard pile in front of a yard worker (outside the rig, hidden unless working the yard: no draw call)
  const yardProps = {} as Record<YardKind, THREE.Object3D>;
  for (const kind of ['tree', 'stone', 'fiber'] as const) {
    const group = new THREE.Group();
    for (const part of yardArt(kind)) {
      const geo = part.shape === 'box' ? new THREE.BoxGeometry(...part.size)
        : part.shape === 'cylinder' ? new THREE.CylinderGeometry(part.top, part.bottom, part.height, part.segments)
        : part.shape === 'ring' ? new THREE.TorusGeometry(part.radius, part.tube, 5, 16)
        : new THREE.DodecahedronGeometry(part.radius, 0);
      const object = mesh(geo, part.color, ...part.at);
      if (part.rotation) object.rotation.set(...part.rotation);
      if (part.shape === 'stone') object.scale.set(...part.scale);
      group.add(object);
    }
    const pr = flattenProp(group);
    if (pr !== group) group.traverse(o => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose(); });
    pr.position.set(0, 0, .82 * scale);
    pr.scale.setScalar(scale);
    pr.visible = false;
    pr.name = 'npc-yard-' + kind;
    yardProps[kind] = pr;
    g.add(pr);
  }
  const bowl = domesticGroundProp('bowl'), pail = domesticGroundProp('pail');
  bowl.position.set(.32 * scale, 0, .36 * scale); // beside the seated knees
  pail.position.set(.38 * scale, 0, .12 * scale); // lateral to the well-facing feet
  bowl.scale.setScalar(scale); pail.scale.setScalar(scale);
  g.add(bowl, pail);
  for (const pr of [...Object.values(yardProps), bowl, pail]) pr.userData.noRigBatch = true; // ==== LIVEOPS ==== NPC-TRIS: hidden props stay out of the rig batch (it drew their ~3.3k tris collapsed every frame); shown = 1 call
  g.userData.domesticProps = { bowl, pail, mealHand: armL.handCenter, scratch: new THREE.Vector3(), handInverse: new THREE.Matrix4(), scale };
  if (prof === 'trader') {
    const tray = marketTray(marketSample(npcHash(key, 11)));
    tray.position.set(.46*scale, 0, .24*scale);
    tray.scale.setScalar(scale);
    g.add(tray);
    g.userData.marketTray = tray;
  }
  hips.add(body);
  g.add(hips);
  const tint = mergeStatic(g, body, [...Object.values(tools), log, rock, sack]);
  ownedMaterials.add(tint);
  tint.color.set('#ffffff');
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = o.parent === torsoP || o.parent === headP;
      o.receiveShadow = false;
    }
  });
  g.userData.torsoMat = tint;
  g.userData.baseCloth = '#ffffff';
  g.userData.role = n.role;
  g.userData.mood = n.mood;
  g.userData.hips = hips;
  g.userData.tool = tool;
  g.userData.toolKind = toolKind;
  g.userData.seat = seat;
  g.userData.tools = tools;
  g.userData.yardProps = yardProps;
  g.userData.cargoMeshes = { log, rock, sack };
  g.userData.joints = { body, torso: torsoP, head: headP, armL, armR, legL, legR };
  g.userData.look = { child, elder, female, seed: h1 * 100 };
  g.userData.poser = new Poser(
    { body, torso: torsoP, torsoY: 0.9, head: headP, armL, armR, legL, legR },
    g,
    { stride: child ? 3.6 : 2.8 }, // villagers get the ChatGPT idle/lean layers from actors/npc-visual-live.ts (ART-INT-7a, ?npcvisual=0); no persona here, or they would be applied twice
  );
  batchRig(g); // W10: ~12 joint meshes → 1 skinned draw call (tools, yard piles, seat, cargo stay hidden until shown)
  return g;
}

/** N6: show the tool the current work needs and the yard pile in front of a yard worker. Called once per frame. */
export function syncVillagerProps(m: THREE.Object3D, n: Parameters<typeof villagerToolIn>[0]): void {
  const want = villagerToolIn(n);
  const tools = m.userData.tools as Partial<Record<string, THREE.Object3D>> | undefined;
  const own = m.userData.tool as THREE.Object3D;
  if (tools) for (const t of Object.values(tools)) if (t) t.visible = false;
  own.visible = false;
  // Missing tools must never become the resident's unrelated default tool.
  const selected = want ? tools?.[want] : undefined;
  if (selected) selected.visible = true;
  const props = m.userData.yardProps as Record<string, THREE.Object3D> | undefined;
  const yp = villagerYardProp(n);
  if (props) for (const k of Object.keys(props)) props[k]!.visible = k === yp;
}

// ---- WQ1 stage 2: far villagers. The frame budget allows only 3 full rigs (~10 calls each); beyond them, up to 3 more
// villagers are drawn as ONE static mesh each (same look, rest pose, a small walking bob), so a village reads as
// inhabited and nobody pops into existence at 15 m. Cache geometry per actual identity; each active mesh owns its clone.
const farGeo = new Map<string, THREE.BufferGeometry>();
function farMeshFor(n: NpcState): THREE.Mesh {
  const key = villagerFarLookKey(n);
  let geo = farGeo.get(key);
  if (!geo) {
    const full = createVillager(n, true, 'far');
    const flat = flattenProp(full) as THREE.Mesh;
    geo = flat.isMesh ? flat.geometry : new THREE.BufferGeometry();
    releaseFarRepresentation(full);
    if (farGeo.size >= 64) {
      const oldest = farGeo.keys().next().value;
      if (oldest !== undefined) {
        farGeo.get(oldest)?.dispose();
        farGeo.delete(oldest);
      }
    }
  } else farGeo.delete(key);
  farGeo.set(key, geo);
  const m = new THREE.Mesh(geo.clone(), propMat);
  m.name = 'npc-far';
  m.userData.farLookKey = key;
  m.userData.walkSeed = npcHash(n.id, 17);
  m.userData.walkBob = 0;
  return m;
}

/** Opt-in until real Three / device acceptance. Keep the ordinary far path default. */
function npcMidEnabled(): boolean {
  return typeof location !== 'undefined' && new URLSearchParams(location.search).get('npcmid') === '1';
}
type MidJoints = {
  torso: THREE.Object3D; head: THREE.Object3D;
  armL: { shoulder: THREE.Object3D; elbow: THREE.Object3D };
  armR: { shoulder: THREE.Object3D; elbow: THREE.Object3D };
  legL: { hip: THREE.Object3D; knee: THREE.Object3D };
  legR: { hip: THREE.Object3D; knee: THREE.Object3D };
};
function releaseFarRepresentation(m: THREE.Object3D): void {
  (m.userData.rigBatch as { dispose(): void } | undefined)?.dispose();
  const owned = new Set<THREE.BufferGeometry>();
  m.traverse(o => {
    const part = o as THREE.Mesh;
    if (part.isMesh && part.geometry) owned.add(part.geometry);
  });
  for (const geo of owned) geo.dispose();
  const mats = m.userData.npcOwnedMaterials as Set<THREE.Material> | undefined;
  if (mats) { for (const mat of mats) mat.dispose(); mats.clear(); }
}
/** One compatible material class for the experimental rest rig. Preserve each
 * original color/vertex-color flag; do not modify cached or near-rig materials.
 * Double-sided is intentional for open garment surfaces. Unsupported maps or
 * hooks are not silently discarded: the mid slot falls back to static. */
function prepareMidMaterials(root: THREE.Object3D): boolean {
  const parts: THREE.Mesh[] = [];
  let compatible = true;
  root.traverseVisible(o => {
    const p = o as THREE.Mesh;
    if (!p.isMesh || !o.layers.isEnabled(0)) return;
    if (!batchableMaterial(p.material) || p.material.map
      || (p.material.side !== THREE.FrontSide && p.material.side !== THREE.DoubleSide)
      || p.material.flatShading || !p.material.fog) { compatible = false; return; }
    parts.push(p);
  });
  if (!compatible || !parts.length) return false;
  const owned = root.userData.npcOwnedMaterials as Set<THREE.Material>;
  const replacements = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  for (const part of parts) {
    const source = part.material as THREE.MeshStandardMaterial;
    let mat = replacements.get(source);
    if (!mat) {
      mat = source.clone();
      mat.side = THREE.DoubleSide;
      mat.roughness = .85; mat.metalness = .03;
      replacements.set(source, mat);
      owned.add(mat);
    }
    part.material = mat;
  }
  return new Set(parts.map(p => batchKey(p.material as THREE.MeshStandardMaterial))).size === 1;
}
function farRepresentationFor(n: NpcState, mid: boolean): THREE.Object3D {
  if (mid) {
    const rig = createVillager(n, true, 'mid');
    const batch = prepareMidMaterials(rig) ? batchRig(rig) : null;
    let visibleMeshes = 0;
    rig.traverseVisible(o => { if ((o as THREE.Mesh).isMesh && o.layers.isEnabled(0)) visibleMeshes++; });
    // Same layer-0 mesh count as a static far slot. Fail closed, no extra draws promised.
    if (batch && visibleMeshes === 1) {
      rig.name = 'npc-mid';
      rig.userData.midAttempt = true;
      rig.userData.midActive = true;
      rig.userData.farLookKey = villagerFarLookKey(n);
      rig.userData.walkSeed = npcHash(n.id, 17);
      rig.userData.walkBob = 0;
      return rig;
    }
    releaseFarRepresentation(rig);
  }
  const mesh = farMeshFor(n);
  mesh.userData.midAttempt = mid; // do not retry a rejected batch every frame
  return mesh;
}
function updateMidRig(m: THREE.Object3D, n: NpcState, t: number, dt: number, scale: number): void {
  const j = m.userData.midJoints as MidJoints;
  const p = midPose(n.anim, !!n.cargo, t, m.userData.walkSeed, scale);
  const ease = (cur: number, goal: number) => easeMid(cur, goal, dt);
  j.torso.rotation.x = ease(j.torso.rotation.x, p.torsoX);
  j.torso.rotation.y = ease(j.torso.rotation.y, p.torsoY);
  j.head.rotation.y = ease(j.head.rotation.y, p.headY);
  j.legL.hip.rotation.x = ease(j.legL.hip.rotation.x, p.hipL);
  j.legR.hip.rotation.x = ease(j.legR.hip.rotation.x, p.hipR);
  j.legL.knee.rotation.x = ease(j.legL.knee.rotation.x, p.kneeL);
  j.legR.knee.rotation.x = ease(j.legR.knee.rotation.x, p.kneeR);
  j.armL.shoulder.rotation.x = ease(j.armL.shoulder.rotation.x, p.armL);
  j.armR.shoulder.rotation.x = ease(j.armR.shoulder.rotation.x, p.armR);
  j.armL.elbow.rotation.x = ease(j.armL.elbow.rotation.x, p.elbowL);
  j.armR.elbow.rotation.x = ease(j.armR.elbow.rotation.x, p.elbowR);
}

/** Far villager cap at a render pressure level. */
export function villagerFarCap(pressure: number): number {
  return pressure <= 0 ? 3 : pressure === 1 ? 1 : 0;
}

const farSets = new WeakMap<THREE.Object3D, { shown: Map<string, THREE.Object3D>; t: number; midId: string | null }>();
/**
 * Draws the next nearest villagers (after the full rigs in `fullIds`) as one-mesh figures, with the same hysteresis
 * as the full set. Call once per frame from the fauna sync.
 */
export function syncFarVillagers(group: THREE.Object3D, npcs: readonly NpcState[], fullIds: ReadonlySet<string>, fx: number, fz: number, dt: number, pressure: number): void {
  let st = farSets.get(group);
  if (!st) farSets.set(group, (st = { shown: new Map(), t: 0, midId: null }));
  st.t += dt;
  const cand = npcs.filter((n) => !fullIds.has(n.id)).map((n) => ({ id: n.id, n, d: Math.hypot(n.x - fx, n.z - fz) }));
  const pick = pickShownVillagers(cand, new Set(st.shown.keys()), villagerFarCap(pressure));
  const keep = new Set(pick.map((x) => x.id));
  st.midId = midCandidate(pick, st.midId, npcMidEnabled(), pressure);
  for (const [id, m] of st.shown) {
    if (keep.has(id)) continue;
    releaseFarRepresentation(m);
    group.remove(m);
    st.shown.delete(id);
  }
  for (const { n } of pick) {
    let m = st.shown.get(n.id);
    const key = villagerFarLookKey(n);
    const wantMid = st.midId === n.id;
    if (m && (m.userData.farLookKey !== key || m.userData.midAttempt !== wantMid)) {
      // The same resident may mature or change profession while already visible.
      const yaw = m.rotation.y;
      releaseFarRepresentation(m);
      group.remove(m);
      m = farRepresentationFor(n, wantMid);
      m.rotation.y = yaw;
      st.shown.set(n.id, m);
      group.add(m);
    }
    if (!m) {
      m = farRepresentationFor(n, wantMid);
      // flattenProp already bakes the full rig's child/elder scale into geometry.
      st.shown.set(n.id, m);
      group.add(m);
      m.rotation.y = n.yaw;
    }
    const scale = n.role === 'child' || n.profession === 'child' ? .62 : n.role === 'elder' || n.profession === 'elder' ? .92 : 1;
    const bob = farWalkCue(m.userData.walkBob, n.anim === 'walk', st.t, m.userData.walkSeed, dt, scale);
    m.userData.walkBob = bob;
    if (m.userData.midActive) updateMidRig(m, n, st.t, dt, scale);
    m.userData.npcId = n.id;
    m.position.set(n.x, n.y + bob * (m.userData.midActive ? .4 : 1), n.z);
    m.rotation.y = turnToward(m.rotation.y, n.yaw, dt);
  }
}

import type * as THREE from 'three';
import type { NpcState } from '@shared/index.ts';
import type { Poser } from './pose';
import { npcManner, mannerWalkAllowed, type NpcManner } from './npc-manner';
import { residentPostureAllowed, type ResidentShape } from './npc-proportion';
import { marketDuty, marketPose } from './npc-market-art';
import { socialPartner, socialNod, type SocialResident } from './npc-social';
import { domesticActivity, domesticPose, domesticProp, mealBowlOffset, mealSupportPose, waterDrawPose } from './npc-domestic';
import { npcVisualDelta } from './npc-visual-live'; // ==== LEAD ====
import { fidgetAt, greetStep, takeGreetStarted, villagerWorkForClip, villagerScene, type Fidget, type GreetState } from './npc-style';

/**
 * WORLD N1 — a thin "alive" layer on top of the shared Poser for villagers (the hero's poses are untouched).
 * Runs after poser.update() and writes joint rotations as  poser value + offset , so it never accumulates:
 *  - looks at the player: the head (and a little of the torso) turns toward a player within 7 m while idle, talking or walking;
 *  - idle fidgets per villager, chosen from its seed and time: hands behind the back, look around, scratch head, stretch, arms crossed;
 *  - elders stoop and walk a bit slower in the shoulders; children bounce;
 *  - work (N2): a motion per tool — two-hand diagonal axe, sickle sweep with the other hand gathering, hammer with the
 *    piece held, rod held out with a cast every ~7 s, guard with the staff planted; strikes stay on the Poser's beat;
 *  - walk (N2): elders swing their arms less, children skip;
 *  - N3: a wave when the player walks up (once per approach), open-handed talk with nods and a point in a dialog,
 *    sitting at night and dozing (chin down, slow breath) in the deep night — the clip comes from villagerClipIn.
 * Pure math on the joints; no allocation per frame except the cached temp vector.
 */

type ArmJ = { shoulder: THREE.Object3D; elbow: THREE.Object3D };
interface Joints {
  body: THREE.Object3D;
  torso: THREE.Object3D;
  head: THREE.Object3D;
  armL: ArmJ;
  armR: ArmJ;
}
interface Look {
  child: boolean;
  elder: boolean;
  female: boolean;
  seed: number;
  shape?: ResidentShape;
}
interface LifeState {
  t: number;
  look: number; // eased head yaw toward the viewer
  lookP: number; // eased pitch
  fid: number; // eased fidget weight 0..1
  bounce: number;
  lastY?: number;
  greet: GreetState;
  manner: NpcManner;
}

export { FIDGETS, fidgetAt, type Fidget } from './npc-style';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
function wrap(a: number) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** G250: look yaw + whether a greet wave just armed (for npc-greet SFX). */
export type NpcLifeResult = { look: number; greetStarted: boolean };

/**
 * Apply the alive layer to one villager group built by createVillager. `viewer` is the player (or camera) position.
 * Returns head look yaw (radians) and a one-shot greetStarted edge for audio.
 */
export function npcLife(
  m: THREE.Object3D,
  n: Pick<NpcState, 'x' | 'z' | 'yaw' | 'role' | 'profession'> & Partial<Pick<NpcState, 'id' | 'anim' | 'taskKind' | 'taskTargetId' | 'cargo'>>,
  anim: string,
  dt: number,
  viewer?: { x: number; y?: number; z: number } | null,
  socialPeers?: readonly SocialResident[],
): NpcLifeResult {
  const j = m.userData.joints as Joints | undefined;
  const look = m.userData.look as Look | undefined;
  const poser = m.userData.poser as Poser | undefined;
  if (!j || !look || !poser) return { look: 0, greetStarted: false };
  const s: LifeState = (m.userData.life ??= { t: look.seed, look: 0, lookP: 0, fid: 0, bounce: 0, greet: { armed: true, t: 0 }, manner: npcManner(look.seed) });
  dt = Math.min(dt, 0.1);
  s.t += dt;
  const P = poser.snapshot();
  const k = 1 - Math.exp(-dt / 0.25);
  const work = n.anim ? villagerWorkForClip({ anim: n.anim, profession: n.profession, taskKind: n.taskKind ?? 'idle', taskTargetId: n.taskTargetId ?? null }, anim) : null;

  const domestic = domesticActivity(n, anim, !!work);
  const prop = domesticProp(n, anim, work);
  const speaking = n.id !== undefined && villagerScene().talkId === n.id;
  const trading = marketDuty(n, anim, speaking, !!work);

  // ---- look at the viewer
  let wantYaw = 0;
  let wantPitch = 0;
  const calm = !work && (anim === 'idle' || anim === 'talk' || anim === 'walk' || anim === 'carry' || anim === 'sit');
  // Only full visible rigs are eligible. Existing player dialogue and close gaze win.
  const self = socialPeers?.find(p => p.id === n.id);
  const peer = self && socialPeers && calm && !speaking && !trading
    ? socialPartner(self, socialPeers, villagerScene()) : null;
  let viewerClose = false;
  if (viewer && calm) {
    const dx = viewer.x - n.x;
    const dz = viewer.z - n.z;
    const d = Math.hypot(dx, dz);
    if (d < 7 && d > 0.3) {
      const rel = wrap(Math.atan2(dx, dz) - n.yaw);
      if (Math.abs(rel) < 2.0) {
        viewerClose = d < 2.4 || speaking;
        wantYaw = clamp(rel, -1.1, 1.1) * (anim === 'walk' || anim === 'carry' ? 0.6 : 1);
        wantPitch = look.child ? -0.18 : 0.04;
      }
    }
  }
  const socialActive = !!peer && !viewerClose;
  if (peer && socialActive) {
    const rel = wrap(Math.atan2(peer.x - n.x, peer.z - n.z) - m.rotation.y);
    wantYaw = clamp(rel, -.85, .85);
    wantPitch = n.profession === 'child' && peer.profession !== 'child' ? -.13
      : n.profession !== 'child' && peer.profession === 'child' ? .10 : .015;
  }
  s.look += (wantYaw - s.look) * k;
  s.lookP += (wantPitch - s.lookP) * k;

  // ---- idle fidgets (only while really idle and not looking at someone)
  const forced = m.userData.forceFidget as Fidget | undefined; // lab / tests
  const f = anim !== 'idle' || work || domestic || socialActive ? { kind: null, w: 0 } : forced ? { kind: forced, w: 1 } : fidgetAt(look.seed, s.t);
  const fw = f.kind && Math.abs(s.look) < 0.25 ? f.w : 0;
  s.fid += (fw - s.fid) * k;
  const w = s.fid;

  let headY = P.headRY + s.look * 0.75;
  let headX = P.headRX + s.lookP;
  let torsoY = P.torsoRY + s.look * 0.25;
  let torsoX = P.torsoRX;
  let torsoZ = P.torsoRZ;
  let sLx = P.sLx, sLz = P.sLz, sRx = P.sRx, sRz = P.sRz, sRy = P.sRy, sLy = P.sLy;
  let eLx = P.eLx, eRx = P.eRx;

  if (w > 0.001 && f.kind) {
    // shoulder twist (y) steers the elbow's x-bend: right arm negative = forearm inward, left arm mirrored (probed in the lab)
    const to = (cur: number, v: number) => cur + (v - cur) * w;
    if (f.kind === 'behind') {
      // hands clasped behind the back: twist ~180° so the elbow bends backward
      sLx = to(sLx, 0.22); sLy = to(sLy, 3.0); sLz = to(sLz, -0.12); eLx = to(eLx, -1.15);
      sRx = to(sRx, 0.22); sRy = to(sRy, -3.0); sRz = to(sRz, 0.12); eRx = to(eRx, -1.15);
      torsoX -= 0.05 * w; headX -= 0.05 * w;
    } else if (f.kind === 'around') {
      headY += Math.sin(s.t * 1.1) * 0.9 * w;
      torsoY += Math.sin(s.t * 1.1) * 0.2 * w;
    } else if (f.kind === 'scratch') {
      sRx = to(sRx, -2.6); sRy = to(sRy, 0.9); sRz = to(sRz, -0.2); eRx = to(eRx, -2.3 + Math.sin(s.t * 14) * 0.12);
      headX += 0.1 * w; headY -= 0.15 * w;
    } else if (f.kind === 'stretch') {
      sLx = to(sLx, -2.9); sRx = to(sRx, -2.9); sLz = to(sLz, 0.25); sRz = to(sRz, -0.25);
      eLx = to(eLx, -0.15); eRx = to(eRx, -0.15); torsoX -= 0.12 * w; headX -= 0.25 * w;
    } else if (f.kind === 'crossed') {
      sLx = to(sLx, -0.45); sLy = to(sLy, 1.4); sLz = to(sLz, -0.1); eLx = to(eLx, -1.9);
      sRx = to(sRx, -0.5); sRy = to(sRy, -1.4); sRz = to(sRz, 0.1); eRx = to(eRx, -1.8);
    }
  }

  // ---- age
  if (look.elder) {
    torsoX += 0.16;
    headX -= 0.12;
  }
  const bounce = !look.child
    ? 0
    : anim === 'idle' || anim === 'talk'
      ? Math.max(0, Math.sin(s.t * 5 + look.seed)) * 0.025
      : anim === 'walk' || anim === 'run'
        ? Math.abs(Math.sin(poser.phase)) * 0.05 // a skip in every step
        : 0;
  // the Poser / grounding own body.y; add the bounce on top without stacking on frames the Poser skipped (LOD gate)
  const by = j.body.position.y;
  const baseY = s.lastY !== undefined && Math.abs(by - s.lastY) < 1e-9 ? by - s.bounce : by;
  s.bounce = bounce;
  j.body.position.y = baseY + bounce;
  s.lastY = j.body.position.y;

  // ---- N3: greeting wave when the player walks up, dozing at deep night, open-handed talk in a dialog
  const vd = viewer ? Math.hypot(viewer.x - n.x, viewer.z - n.z) : Infinity;
  const wave = greetStep(s.greet, vd, work || prop === 'bowl' ? 'work' : anim, dt);
  const greetStarted = takeGreetStarted(s.greet);
  if (wave > 0.001 && !work) {
    const to = (cur: number, v: number) => cur + (v - cur) * wave;
    // arm straight up at the side, the whole arm rocks from the shoulder (a wave you can read from afar)
    sRx = to(sRx, 0); sRz = to(sRz, 2.6 + Math.sin(s.t * 9) * 0.25); sRy = to(sRy, 0); eRx = to(eRx, -0.25); // +z lifts this arm outward (probed)
    headX -= 0.05 * wave;
  }
  if (anim === 'sleep') {
    // chin on the chest, forearms on the knees, slow breathing
    const br = Math.sin(s.t * 1.1 + look.seed) * 0.02;
    torsoX = 0.38 + br; headX = 0.55 + br; headY = 0.12;
    sLx = -0.55; sRx = -0.55; eLx = -1.25; eRx = -1.25; sLz = 0.12; sRz = -0.12;
  }
  if (trading) {
    // Quietly indicate the sample tray, not a conversation with an invented customer.
    const p = marketPose(s.t, look.seed);
    sRx = p.shoulderX; sRy = p.shoulderY; sRz = p.shoulderZ; eRx = p.elbowX;
    sLx = -.12; sLy = 0; sLz = .09; eLx = -.25;
    headX += p.headX; headY += p.headY;
  } else if (anim === 'talk' && !work && !speaking && n.taskKind === 'care') {
    // Care task is not proof of spoken dialogue. A quiet listening stance.
    sLx = -.18; sLy = 0; sLz = .10; eLx = -.42;
    sRx = -.22; sRy = 0; sRz = -.10; eRx = -.46;
  } else if (anim === 'talk' && !work) {
    // both hands speak: palms open toward the listener in turns, now and then a point toward the village
    const manner = s.manner;
    const beat = Math.sin(s.t * 2.2 * manner.talkTempo + look.seed) * manner.talkAmplitude;
    const point = Math.max(0, Math.sin(s.t * 0.37 * manner.talkTempo + look.seed) - 0.75) * 4 * manner.talkAmplitude; // a short point every ~17 s
    sLx = -0.75 + Math.max(0, -beat) * 0.35; sLy = 0.35; sLz = 0.25 + manner.sideBias; eLx = -1.1 - Math.max(0, -beat) * 0.2;
    sRx = -0.8 + Math.max(0, beat) * 0.35 - point * 0.6; sRy = -0.35 + point * 0.35; sRz = -0.25 - point * 0.2 + manner.sideBias; eRx = -1.05 + point * 0.8;
    headX += Math.sin(s.t * 3.1 * manner.talkTempo + look.seed) * manner.nodAmplitude; // nods while speaking
  }

  // ---- walk variety: elders swing their arms less, children skip
  if (anim === 'walk' || anim === 'run') {
    if (look.elder) {
      sLx *= 0.45;
      sRx *= 0.45;
      eLx = Math.min(eLx, -0.35);
      eRx = Math.min(eRx, -0.35);
    }
  }

  if (mannerWalkAllowed(anim, !!work, look.child, look.elder)) {
    sLx *= s.manner.walkSwing;
    sRx *= s.manner.walkSwing;
  }

  // ---- N2 work motions per tool (strike peaks where the Poser's sin(phase) = -1, so the chips stay in sync)
  if (work) {
    const ph = poser.phase;
    const w = Math.sin(ph);
    const strike = Math.max(0, -w);
    const tt = ((1 - w) / 2) ** 2 * (3 - 2 * ((1 - w) / 2)); // 0 = wound up, 1 = hit (smoothstep)
    const mix = (a: number, b: number) => a + (b - a) * tt;
    if (work === 'axe') {
      // two hands on the haft, diagonal swing: over the right shoulder → down across to the left
      torsoY = mix(-0.55, 0.32);
      torsoX = mix(-0.12, 0.5);
      sRx = mix(-2.7, -0.95); sRy = mix(0, -0.2); sRz = mix(-0.35, 0.3); eRx = mix(-0.9, -0.3);
      sLx = mix(-2.5, -0.9); sLy = 0.9; sLz = mix(-0.2, -0.05); eLx = mix(-1.1, -0.55);
      headX = 0.12 + strike * 0.18; headY = mix(-0.3, 0.15);
    } else if (work === 'sickle') {
      // bent over the row: the left hand gathers the stalks, the right sweeps the sickle under them
      torsoX = 0.6 + strike * 0.06;
      sLx = -1.25 + Math.sin(ph + 1.2) * 0.12; sLy = 0.3; eLx = -0.35;
      sRx = -1.05; sRy = Math.sin(ph) * 0.85 - 0.15; sRz = -0.1; eRx = -0.45;
      headX = 0.25;
    } else if (work === 'hammer') {
      // the left hand steadies the piece; the right keeps the Poser's short strokes
      sLx = -0.95; sLy = 0.55; sLz = 0.05; eLx = -1.35;
      headX = 0.2 + strike * 0.1;
      torsoZ += Math.sin(ph * 0.5) * 0.04;
    } else if (work === 'pick') {
      torsoZ += Math.sin(ph * 0.5) * 0.05;
      headX = 0.15 + strike * 0.15;
    } else if (work === 'fish') {
      // rod held out in both hands, a cast every ~7 s (wind back over the shoulder, flick forward), small bob between
      const c = ((s.t + look.seed) % 7) / 7;
      const back = c < 0.1 ? c / 0.1 : c < 0.16 ? 1 - (c - 0.1) / 0.06 : 0;
      const bob = Math.sin(s.t * 1.3) * 0.05;
      // forearm ~35° below horizontal → the rod (along the forearm frame's +z) points out over the water, tip up
      sRx = -0.45 - back * 1.9 + bob; sRz = -0.1; eRx = -0.2 - back * 0.4;
      sLx = -0.55 - back * 1.3 + bob; sLy = 0.65; eLx = -0.7;
      torsoX = 0.05 - back * 0.12; headX = 0.12;
    } else if (work === 'draw') {
      const p = waterDrawPose(ph);
      torsoX = p.torsoX; headX = p.headX;
      sLx = sRx = p.shoulderX; sLy = sRy = 0;
      sLz = p.shoulderZ; sRz = -p.shoulderZ;
      eLx = eRx = p.elbowX;
    } else if (work === 'guard') {
      // staff planted upright in the right hand, slow look around the yard, weight shifting
      sRx = -0.3; sRz = -0.12; eRx = -1.27; sRy = 0;
      sLx = 0.05; sLz = 0.12; eLx = -0.2;
      headY += Math.sin(s.t * 0.45 + look.seed) * 0.6;
      torsoZ += Math.sin(s.t * 0.3) * 0.03;
    } else {
      torsoZ += Math.sin(ph * 0.5) * 0.05;
      headX = 0.1 + strike * 0.12;
    }
  }

  // Domestic activity is visual only. A greeting owns the arms first; no conflict with a work or dialogue clip.
  if (domestic && wave <= 0.001) {
    const d = domesticPose(domestic, s.t, look.seed);
    torsoX += d.torsoX; torsoZ += d.torsoZ;
    headX += d.headX; headY += d.headY;
    sLx += d.armL; sRx += d.armR; eLx += d.elbowL; eRx += d.elbowR;
  }

  if (socialActive && wave <= .001 && !work) headX += socialNod(s.t, look.seed);
  if (look.shape && residentPostureAllowed(anim, !!work || !!domestic || !!prop || !!n.cargo || speaking || trading || socialActive || wave>.001 || w>.001)) {
    torsoX += look.shape.pitch; torsoZ += look.shape.roll; headX += look.shape.headPitch;
  }

  // ==== LEAD begin ==== ART-INT-7 idle breath/sway + slope lean (render only)
  const vis = npcVisualDelta(m as never, look, anim, dt, !!work);
  torsoX += vis.torsoX; torsoZ += vis.torsoZ; headX += vis.headX;
  // ==== LEAD end ====
  const props = m.userData.domesticProps as {
    bowl: THREE.Object3D; pail: THREE.Object3D; mealHand: THREE.Object3D;
    scratch: THREE.Vector3; handInverse: THREE.Matrix4; scale: number;
  } | undefined;
  if (prop === 'bowl' && props?.mealHand) {
    const p = mealSupportPose(s.t, look.seed);
    sLx = p.shoulderX; sLy = p.shoulderY; sLz = p.shoulderZ; eLx = p.elbowX;
  }
  const tray = m.userData.marketTray as THREE.Object3D | undefined;
  if (tray) tray.visible = trading;
  const seat = m.userData.seat as THREE.Object3D | undefined;
  if (seat) seat.visible = anim === 'sit' || anim === 'sleep';
  j.head.rotation.set(headX, headY, 0);
  j.torso.rotation.set(torsoX, torsoY, torsoZ);
  j.armL.shoulder.rotation.set(sLx, sLy, sLz);
  j.armR.shoulder.rotation.set(sRx, sRy, sRz);
  j.armL.elbow.rotation.x = eLx;
  j.armR.elbow.rotation.x = eRx;
  if (props) {
    props.bowl.visible = prop === 'bowl';
    props.pail.visible = prop === 'pail';
    if (props.bowl.visible && props.mealHand) {
      // Resolve after all joint writes, in the root frame; keep the bowl upright.
      m.worldToLocal(props.mealHand.getWorldPosition(props.scratch));
      props.bowl.position.copy(props.scratch);
      const e = props.handInverse.copy(props.mealHand.matrixWorld).invert().multiply(m.matrixWorld).elements;
      props.bowl.position.y += mealBowlOffset(props.scale, e[4]!, e[5]!, e[6]!);
    }
  }
  (m.userData.limbDeform as { update(): void } | undefined)?.update();
  return { look: s.look, greetStarted };
}

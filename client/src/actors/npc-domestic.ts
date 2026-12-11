import type { NpcState } from '@shared/index.ts';

export type DomesticActivity = 'meal' | 'rest' | 'shelter' | 'water-pause' | 'play';
type DomesticInput = Partial<Pick<NpcState, 'anim' | 'taskKind' | 'taskTargetId' | 'cargo'>>;
export function domesticActivity(n: DomesticInput, clip: string, working: boolean): DomesticActivity | null {
  if (working || n.cargo || n.anim !== 'idle' || (clip !== 'idle' && clip !== 'sit')) return null;
  const target = n.taskTargetId ?? '';
  if (clip === 'sit') {
    if (target.startsWith('day:meal:') || target.startsWith('day:supper:')) return 'meal';
    if (target.startsWith('rest:')) return 'rest';
    return null;
  }
  if (target.startsWith('day:eaves:')) return 'shelter';
  if (target.startsWith('day:water:')) return 'water-pause';
  if (n.taskKind === 'child_play' && !target.startsWith('day:')) return 'play';
  return null;
}
export interface DomesticPose {
  torsoX: number; torsoZ: number; headX: number; headY: number;
  armL: number; armR: number; elbowL: number; elbowR: number;
}
/** Modest additive poses, no hand contact or food/prop claim, no new clock.
 * Legs, body translation, root yaw and work strikes remain under the original rig. */
export function domesticPose(kind: DomesticActivity, t: number, seed: number): DomesticPose {
  const a = (Number.isFinite(t) ? t : 0) % 3600;
  const s = (Number.isFinite(seed) ? seed : 0) % 100;
  const wave = Math.sin(a * .83 + s);
  const slow = Math.sin(a * .49 + s * .7);
  const beat = Math.max(0, Math.sin(a * 1.35 + s)) ** 2;
  switch (kind) {
    case 'meal': return { torsoX: .05 + beat * .025, torsoZ: wave * .025, headX: .045 + beat * .035, headY: slow * .12, armL: -.07, armR: -.16 * beat, elbowL: -.06, elbowR: -.14 * beat };
    case 'rest': return { torsoX: -.035, torsoZ: slow * .035, headX: .025, headY: wave * .13, armL: .08, armR: .08, elbowL: .1, elbowR: .1 };
    case 'shelter': return { torsoX: .055, torsoZ: slow * .025, headX: -.04 + wave * .025, headY: slow * .19, armL: -.11, armR: -.11, elbowL: -.18, elbowR: -.18 };
    case 'water-pause': return { torsoX: .025, torsoZ: wave * .025, headX: .09, headY: slow * .075, armL: -.04, armR: -.06, elbowL: -.08, elbowR: -.08 };
    case 'play': return { torsoX: .025 + beat * .03, torsoZ: wave * .06, headX: -.045, headY: slow * .21, armL: -.24 * beat, armR: -.2 * (1 - beat), elbowL: -.12, elbowR: -.12 };
  }
}

export type DomesticProp = 'bowl' | 'pail';
/** Scene decoration only, from the actual arrived errand. Never a carried item,
 * consumed food, water stock or collision object. Hidden during dialogue and travel. */
export function domesticProp(n: DomesticInput, clip: string, work: string | null): DomesticProp | null {
  if (n.cargo) return null;
  const target = n.taskTargetId ?? '';
  if (target.startsWith('day:water:')) {
    if ((n.anim === 'work' && work === 'draw' && clip === 'harvest')
      || (n.anim === 'idle' && !work && clip === 'idle')) return 'pail';
    return null;
  }
  if (!work && domesticActivity(n, clip, false) === 'meal') return 'bowl';
  return null;
}

/** The hand mesh is an ellipsoid (.052 sphere, scaled .8/1.1/.95).
 * vx/vy/vz = root-up direction expressed in the hand's unscaled local frame,
 * including rig scale. Intersect the vertical center ray with the ellipsoid;
 * the bowl underside begins at local y=.014. No finger or collision claim. */
export function mealBowlOffset(scale: number, vx: number, vy: number, vz: number): number {
  const d = Math.hypot(vx/.0416, vy/.0572, vz/.0494);
  const radius = Number.isFinite(d) && d > 1e-6 ? 1/d : .0494*scale;
  return Math.max(0, radius - .014*scale);
}
export function mealSupportPose(t: number, seed: number): { shoulderX: number; shoulderY: number; shoulderZ: number; elbowX: number } {
  const phase = (Number.isFinite(t) ? t : 0) * 1.15 + (Number.isFinite(seed) ? seed : 0);
  return { shoulderX: -.70 + Math.sin(phase) * .035, shoulderY: .04, shoulderZ: .18, elbowX: -.86 - Math.sin(phase) * .025 };
}
/** Bilateral draw gesture using the existing harvest phase. Pail stays on the
 * ground until a real grip/reach solution has been accepted. */
export function waterDrawPose(phase: number): { torsoX: number; headX: number; shoulderX: number; elbowX: number; shoulderZ: number } {
  const w = .5 - .5 * Math.cos(Number.isFinite(phase) ? phase : 0);
  const lift = w*w*(3-2*w);
  return { torsoX: .48 - .20*lift, headX: .12 + .08*(1-lift), shoulderX: -.64 - .42*lift, elbowX: -.35 - .76*lift, shoulderZ: .12 };
}

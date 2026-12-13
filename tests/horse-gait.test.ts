import { describe, expect, it } from 'vitest';
import {
  GAIT_DEF,
  HorseGaitSim,
  dominantGait,
  gaitWeights,
  hoofAt,
  horseDetail,
  horseFarOn,
  horseQuery,
  leadOffset,
  riderHands,
  type GaitName,
  type HoofSample,
} from '../client/src/actors/horse-gait.ts';

const LEGS = ['FL', 'FR', 'HL', 'HR'] as const;
const scratch = (): HoofSample => ({ forward: 0, lift: 0, stance: false });

/** Phase of each leg's footfall (stance turning on) inside one cycle. */
function landings(gait: GaitName): number[][] {
  const prev = [0, 1, 2, 3].map((leg) => hoofAt(gait, 1 - 1e-4, leg, scratch()).stance);
  const hits: number[][] = [[], [], [], []];
  const n = 720;
  const out = scratch();
  for (let i = 0; i < n; i++) {
    const phase = i / n;
    for (let leg = 0; leg < 4; leg++) {
      const on = hoofAt(gait, phase, leg, out).stance;
      if (on && !prev[leg]) hits[leg]!.push(phase);
      prev[leg] = on;
    }
  }
  return hits;
}

function suspensionFraction(gait: GaitName): number {
  const out = scratch();
  let air = 0;
  const n = 400;
  for (let i = 0; i < n; i++) {
    const phase = i / n;
    let down = false;
    for (let leg = 0; leg < 4; leg++) if (hoofAt(gait, phase, leg, out).stance) down = true;
    if (!down) air++;
  }
  return air / n;
}

/** Longest a planted hoof drifts along the track, in the same units as `speed`. */
function maxStanceSlip(speed: number, scale = 1): number {
  const sim = new HorseGaitSim();
  const dt = 1 / 120;
  for (let i = 0; i < 240; i++) sim.update(dt, speed, scale, 0);
  let x = 0;
  const open: (number[] | null)[] = [null, null, null, null];
  let worst = 0;
  const flush = (s: number[] | null) => {
    if (!s || s.length < 6) return;
    let lo = s[0]!;
    let hi = s[0]!;
    for (const v of s) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    if (hi - lo > worst) worst = hi - lo;
  };
  for (let i = 0; i < 480; i++) {
    x += speed * dt;
    const pose = sim.update(dt, speed, scale, 0);
    for (let h = 0; h < 4; h++) {
      const hoof = pose.hooves[h]!;
      if (hoof.stance) {
        const world = x + hoof.forward * scale;
        (open[h] ??= []).push(world);
      } else {
        flush(open[h]);
        open[h] = null;
      }
    }
  }
  for (const s of open) flush(s);
  return worst;
}

describe('horse gaits', () => {
  it('walk is a 4-beat lateral sequence with no suspension', () => {
    const hits = landings('walk');
    for (const h of hits) expect(h).toHaveLength(1);
    const order = hits.map((h, i) => ({ i, t: h[0]! })).sort((a, b) => a.t - b.t).map((x) => LEGS[x.i]);
    expect(order).toEqual(['HL', 'FL', 'HR', 'FR']);
    for (let i = 1; i < 4; i++) {
      const gap = hits.map((h) => h[0]!).sort((a, b) => a - b);
      expect(gap[i]! - gap[i - 1]!).toBeGreaterThan(0.2);
      expect(gap[i]! - gap[i - 1]!).toBeLessThan(0.3);
    }
    expect(suspensionFraction('walk')).toBe(0);
  });

  it('trot is a 2-beat diagonal with a short suspension', () => {
    const hits = landings('trot');
    expect(Math.abs(hits[0]![0]! - hits[3]![0]!)).toBeLessThan(0.02); // FL + HR
    expect(Math.abs(hits[1]![0]! - hits[2]![0]!)).toBeLessThan(0.02); // FR + HL
    expect(Math.abs(Math.abs(hits[0]![0]! - hits[1]![0]!) - 0.5)).toBeLessThan(0.02);
    const air = suspensionFraction('trot');
    expect(air).toBeGreaterThan(0.06);
    expect(air).toBeLessThan(0.2);
  });

  it('canter is a 3-beat with a suspension', () => {
    const hits = landings('canter').map((h, i) => ({ i, t: h[0]! }));
    expect(hits).toHaveLength(4);
    const times = hits.map((h) => h.t).sort((a, b) => a - b);
    const clusters: number[][] = [];
    for (const t of times) {
      const last = clusters[clusters.length - 1];
      if (last && t - last[last.length - 1]! < 0.08) last.push(t);
      else clusters.push([t]);
    }
    expect(clusters).toHaveLength(3);
    // right lead: HL alone, then RH+LF together, then the leading RF
    const at = (leg: number) => hits.find((h) => h.i === leg)!.t;
    expect(at(2)).toBeLessThan(at(3)); // HL before HR
    expect(Math.abs(at(3) - at(0))).toBeLessThan(0.06); // HR with FL
    expect(at(1)).toBeGreaterThan(at(0) + 0.15); // RF after the diagonal
    expect(suspensionFraction('canter')).toBeGreaterThan(0.08);
  });

  it('gallop is a 4-beat transverse with a suspension', () => {
    const hits = landings('gallop').map((h, i) => ({ leg: LEGS[i], t: h[0]! }));
    const order = [...hits].sort((a, b) => a.t - b.t).map((h) => h.leg);
    expect(order).toEqual(['HL', 'HR', 'FL', 'FR']);
    const times = hits.map((h) => h.t).sort((a, b) => a - b);
    for (let i = 1; i < 4; i++) expect(times[i]! - times[i - 1]!).toBeGreaterThan(0.08);
    expect(suspensionFraction('gallop')).toBeGreaterThan(0.2);
    expect(GAIT_DEF.gallop.duty).toBeLessThan(0.35);
  });

  it('a planted hoof does not slide at walk, trot, canter or gallop', () => {
    for (const speed of [1.5, 3.2, 5, 8, 11]) {
      const slip = maxStanceSlip(speed);
      expect(slip, `speed ${speed}`).toBeLessThan(0.025);
    }
    // mesh scale: world slip stays under 3 cm when the rig is the game's 1.08
    expect(maxStanceSlip(8, 1.08)).toBeLessThan(0.03);
  });

  it('the body drops onto the reaching leg and rises in the gallop suspension', () => {
    const sim = new HorseGaitSim();
    const dt = 1 / 60;
    for (let i = 0; i < 180; i++) sim.update(dt, 8, 1, 0);
    let lo = Infinity;
    let hi = -Infinity;
    let air = 0;
    let planted = 0;
    let plantErr = 0;
    let swingKnee = 0;
    for (let i = 0; i < 180; i++) {
      const pose = sim.update(dt, 8, 1, 0);
      if (pose.bob < lo) lo = pose.bob;
      if (pose.bob > hi) hi = pose.bob;
      if (pose.suspension > 0.5) air++;
      for (const h of pose.hooves) {
        if (!h.stance) swingKnee = Math.max(swingKnee, Math.abs(h.knee));
        else {
          planted++;
          plantErr = Math.max(plantErr, Math.abs(h.footY));
        }
      }
      expect(pose.gait).toBe('gallop');
    }
    expect(swingKnee).toBeGreaterThan(0.35);
    expect(hi - lo).toBeGreaterThan(0.08);
    expect(air).toBeGreaterThan(20);
    expect(planted).toBeGreaterThan(0);
    expect(plantErr).toBeLessThan(0.03);
  });

  it('fore knees fold back and hind hocks fold the other way in the swing', () => {
    const sim = new HorseGaitSim();
    const dt = 1 / 60;
    for (let i = 0; i < 90; i++) sim.update(dt, 3.2, 1, 0);
    let foreSwing = 0;
    let hindSwing = 0;
    for (let i = 0; i < 90; i++) {
      const pose = sim.update(dt, 3.2, 1, 0);
      for (let leg = 0; leg < 4; leg++) {
        const h = pose.hooves[leg]!;
        if (h.stance || h.lift < 0.05) continue;
        if (leg < 2) foreSwing = Math.min(foreSwing, h.knee);
        else hindSwing = Math.max(hindSwing, h.knee);
      }
    }
    expect(foreSwing).toBeLessThan(-0.2);
    expect(hindSwing).toBeGreaterThan(0.2);
  });

  it('a higher patch of ground lifts that hoof and the flat ones stay down', () => {
    const sim = new HorseGaitSim();
    const dt = 1 / 60;
    const mound = [0.12, 0, 0, 0];
    for (let i = 0; i < 120; i++) sim.update(dt, 1.5, 1, 0, mound);
    let saw = false;
    for (let i = 0; i < 80 && !saw; i++) {
      const pose = sim.update(dt, 1.5, 1, 0, mound);
      const fl = pose.hooves[0]!;
      if (!fl.stance) continue;
      saw = true;
      expect(fl.footY).toBeGreaterThan(0.08);
      expect(fl.footY).toBeLessThan(0.16);
      for (let leg = 1; leg < 4; leg++) {
        const h = pose.hooves[leg]!;
        if (h.stance) expect(Math.abs(h.footY)).toBeLessThan(0.03);
      }
    }
    expect(saw).toBe(true);
  });

  it('gait weights ease and stay a partition of the moving amount', () => {
    const sim = new HorseGaitSim();
    let prev = 0;
    let phase = 0;
    for (let i = 0; i <= 120; i++) {
      const speed = (i / 120) * 12;
      const w = gaitWeights(speed);
      const sum = w.walk + w.trot + w.canter + w.gallop;
      expect(sum).toBeLessThanOrEqual(1.0001);
      expect(w.walk).toBeGreaterThanOrEqual(0);
      expect(w.gallop).toBeGreaterThanOrEqual(0);
      const pose = sim.update(1 / 60, speed, 1, 0);
      const eased = pose.weights.walk + pose.weights.trot + pose.weights.canter + pose.weights.gallop;
      const jumped = Math.abs(pose.phase - phase);
      phase = pose.phase;
      // A harsh ramp (the test, not the rig — the rig eases speed) may step the phase
      // while the gait weight is still catching up. Settled gaits stay well under this.
      if (i > 2) expect(Math.min(jumped, 1 - jumped)).toBeLessThan(0.45);
      if (i > 0) expect(Math.abs(eased - prev)).toBeLessThan(0.2);
      prev = eased;
    }
    expect(dominantGait(gaitWeights(0))).toBe('idle');
    expect(dominantGait(gaitWeights(1.5))).toBe('walk');
    expect(dominantGait(gaitWeights(3.2))).toBe('trot');
    expect(dominantGait(gaitWeights(5))).toBe('canter');
    expect(dominantGait(gaitWeights(8))).toBe('gallop');
    expect(dominantGait(gaitWeights(11))).toBe('gallop');
  });

  it('the phone LOD keeps the ridden horse near and drops a far loose horse to mid', () => {
    expect(horseDetail(4, true, undefined, false, '')).toBe('near');
    expect(horseDetail(30, true, undefined, false, '')).toBe('near');
    expect(horseDetail(6, false, undefined, false, '')).toBe('near');
    expect(horseDetail(22, false, undefined, false, '')).toBe('near');
    expect(horseDetail(22, false, undefined, false, '', false)).toBe('far');
    expect(horseDetail(14, false, 'mid', false, '?horselod=0', false)).toBe('mid');
    expect(horseDetail(8, false, 'mid', false, '?horselod=0', false)).toBe('near');
    expect(horseDetail(4, true, undefined, true, '')).toBe('mid');
    expect(horseDetail(4, true, undefined, true, '?horselod=near')).toBe('near');
    expect(horseQuery('?horsegait=0').gait).toBe(false);
    expect(horseQuery('').gait).toBe(true);
    expect(horseQuery('?horselod=mid').lod).toBe('mid');
    expect(horseQuery('?horselod=far').lod).toBe('far');
    expect(horseQuery('?horselod=0').lod).toBe(null);
    expect(horseFarOn('')).toBe(true);
    expect(horseFarOn('?horselod=0')).toBe(false);
    expect(horseDetail(6, false, undefined, false, '', false)).toBe('far');
    expect(horseDetail(6, false, undefined, false, '', true)).toBe('near');
    expect(horseDetail(6, false, undefined, false, '?horselod=0', false)).toBe('near');
    expect(horseDetail(22, false, undefined, false, '?horselod=0', false)).toBe('mid');
  });

  it('a left lead mirrors canter and gallop, and a turn eases into it', () => {
    const order = (gait: 'canter' | 'gallop', lead: number) => {
      const hits = [0, 1, 2, 3].map((leg) => {
        const out = scratch();
        let prev = hoofAt(gait, 1 - 1e-4, leg, out, lead).stance;
        let at = -1;
        for (let i = 0; i < 720; i++) {
          const on = hoofAt(gait, i / 720, leg, out, lead).stance;
          if (on && !prev) at = i / 720;
          prev = on;
        }
        return { leg: LEGS[leg], at };
      });
      return hits.sort((a, b) => a.at - b.at).map((h) => h.leg);
    };
    expect(order('gallop', 1)).toEqual(['HL', 'HR', 'FL', 'FR']);
    expect(order('gallop', -1)).toEqual(['HR', 'HL', 'FR', 'FL']);
    expect(order('canter', -1)[0]).toBe('HR');
    expect(leadOffset('walk', 0, -1)).toBe(leadOffset('walk', 0, 1));

    const sim = new HorseGaitSim();
    const dt = 1 / 60;
    for (let i = 0; i < 180; i++) sim.update(dt, 8, 1, 0);
    expect(sim.pose.lead).toBeGreaterThan(0.8);
    let mid = sim.pose.lead;
    for (let i = 0; i < 6; i++) mid = sim.update(dt, 8, 1, 1.4).lead;
    expect(mid).toBeGreaterThan(0); // still the old lead after a tenth of a second
    let end = mid;
    for (let i = 0; i < 150; i++) end = sim.update(dt, 8, 1, 1.4).lead;
    expect(end).toBeLessThan(-0.45);
  });

  it('walk to gallop and back does not pop a hoof', () => {
    const sim = new HorseGaitSim();
    const dt = 1 / 60;
    let prev = sim.update(dt, 0, 1, 0).hooves.map((h) => h.forward);
    let worst = 0;
    for (let i = 0; i <= 180; i++) {
      const speed = i < 90 ? (i / 90) * 10 : ((180 - i) / 90) * 10;
      const pose = sim.update(dt, speed, 1, 0);
      for (let h = 0; h < 4; h++) {
        const d = Math.abs(pose.hooves[h]!.forward - prev[h]!);
        if (d > worst) worst = d;
      }
      prev = pose.hooves.map((h) => h.forward);
      expect(pose.hooves.every((h) => Number.isFinite(h.hip) && Number.isFinite(h.knee))).toBe(true);
    }
    expect(worst).toBeLessThan(0.28);
  });

  it('the loin rounds while a hind hoof pushes and hollows in the gallop suspension', () => {
    const sim = new HorseGaitSim();
    const dt = 1 / 60;
    for (let i = 0; i < 180; i++) sim.update(dt, 8, 1, 0);
    let round = -Infinity;
    let hollow = Infinity;
    for (let i = 0; i < 120; i++) {
      const pose = sim.update(dt, 8, 1, 0);
      const hind = pose.hooves[2]!.stance || pose.hooves[3]!.stance;
      if (hind && pose.suspension < 0.5 && pose.loin > round) round = pose.loin;
      if (pose.suspension > 0.5 && pose.loin < hollow) hollow = pose.loin;
    }
    expect(round).toBeGreaterThan(0.04);
    expect(hollow).toBeLessThan(round - 0.05);
  });

  it('the rider hands follow the head and the inside rein follows the lead', () => {
    const down = riderHands(-0.2, 1);
    const up = riderHands(0.2, 1);
    expect(down.shoulder).toBeLessThan(up.shoulder);
    const right = riderHands(0, 1);
    const left = riderHands(0, -1);
    expect(right.right).toBeLessThan(right.left); // right lead: right hand eases back
    expect(left.left).toBeLessThan(left.right);
  });
});

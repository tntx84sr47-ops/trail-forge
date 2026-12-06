// OD-2b (COMBAT, claude5): body motion for mobs and bosses (client/src/combat/motion.ts, no three.js import).
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { BOSS_STYLE, MOB_STYLE, FLOATERS, Motion, RUN_REF, WALK_REF, applyBody, type BossStyle, type Shape } from '../client/src/combat/motion.ts';

const DT = 1 / 60;
/** Drive one creature along +z at `speed` m/s for `sec` seconds in `mode`; returns the last pose (copied). */
function drive(m: Motion, uid: string, kind: 'mob' | 'boss', mode: string, speed: number, sec: number, size = 1, z0 = 0, shape: Shape = '', tele = 0, float = false) {
  let z = z0;
  let p = m.step(uid, kind, mode, 0, z, 0, 0, size, shape, tele, float);
  for (let t = 0; t < sec; t += DT) {
    m.tick(DT);
    z += speed * DT;
    p = m.step(uid, kind, mode, 0, z, 0, DT, size, shape, tele, float);
  }
  return { ...p, z };
}

describe('OD-2b body motion', () => {
  it('a mob wandering in idle mode walks (leg clip by real speed) instead of sliding with the idle pose', () => {
    const p = drive(new Motion(), 'w', 'mob', 'idle', 0.9, 2);
    expect(p.clip).toBe('walk');
    expect(p.clipSpeed).toBeCloseTo(0.9 / WALK_REF, 1);
    expect(p.speed).toBeCloseTo(0.9, 1);
  });

  it('a standing mob keeps its mode clip; an approaching one that stands still does not run on the spot', () => {
    expect(drive(new Motion(), 'a', 'mob', 'idle', 0, 1).clip).toBeNull();
    expect(drive(new Motion(), 'b', 'mob', 'approach', 0, 1).clip).toBe('idle');
  });

  it('approach / flee run with legs matched to speed, lean into the run and bank into turns', () => {
    const m = new Motion();
    const p = drive(m, 'r', 'mob', 'approach', 4.2, 2);
    expect(p.clip).toBe('run');
    expect(p.clipSpeed).toBeCloseTo(4.2 / RUN_REF, 1);
    expect(p.lean).toBeGreaterThan(0.1);
    // a hard left turn at speed banks the body
    let x = 0, z = p.z, yaw = 0, roll = 0;
    for (let t = 0; t < 0.5; t += DT) {
      m.tick(DT);
      yaw += 2 * DT;
      x += Math.sin(yaw) * 4.2 * DT;
      z += Math.cos(yaw) * 4.2 * DT;
      roll = m.step('r', 'mob', 'approach', x, z, yaw, DT).roll;
    }
    expect(roll).toBeLessThan(-0.05);
  });

  it('a teleport (respawn / reload) is not read as a sprint', () => {
    const m = new Motion();
    drive(m, 't', 'mob', 'idle', 0, 1);
    m.tick(DT);
    const p = m.step('t', 'mob', 'idle', 0, 50, 0, DT);
    expect(p.speed).toBeLessThan(0.5);
    expect(p.clip).toBeNull();
  });

  it('notice: a startled hop; telegraph: rear back and crouch; attack: lunge forward', () => {
    const m = new Motion();
    drive(m, 'n', 'mob', 'idle', 0, 0.5);
    expect(drive(m, 'n', 'mob', 'notice', 0, 0.2).dy).toBeGreaterThan(0.1);
    const early = drive(m, 'n', 'mob', 'telegraph', 0, 0.1);
    const late = drive(m, 'n', 'mob', 'telegraph', 0, 0.6);
    expect(late.lean).toBeLessThan(early.lean);
    expect(late.sy).toBeLessThan(1);
    expect(drive(m, 'n', 'mob', 'attack', 0, 0.15).fwd).toBeGreaterThan(0.25);
  });

  it('a boss approaching dips on heavy footfalls and leans; amplitudes grow with its size', () => {
    const m = new Motion();
    let minDy = 0;
    let z = 0;
    m.step('B', 'boss', 'approach', 0, 0, 0, 0, 2);
    for (let t = 0; t < 2; t += DT) {
      m.tick(DT);
      z += 2.5 * DT;
      const p = m.step('B', 'boss', 'approach', 0, z, 0, DT, 2);
      minDy = Math.min(minDy, p.dy);
      if (t > 1) expect(p.lean).toBeGreaterThan(0.04);
    }
    expect(minDy).toBeLessThan(-0.05);
    const small = drive(new Motion(), 's', 'boss', 'phase', 0, 0.4, 1).dy;
    const big = drive(new Motion(), 'g', 'boss', 'phase', 0, 0.4, 3).dy;
    expect(big).toBeGreaterThan(small * 2);
  });

  it('calmed settles down; defeated (Hardcore) tips over; stagger wobbles and fades', () => {
    expect(drive(new Motion(), 'c', 'mob', 'calmed', 0, 1.5).dy).toBeLessThan(-0.05);
    expect(drive(new Motion(), 'd', 'boss', 'defeated', 0, 1.5, 2).roll).toBeGreaterThan(1);
    const m = new Motion();
    const a = Math.abs(drive(m, 'x', 'mob', 'stagger', 0, 0.1).roll);
    const b = Math.abs(drive(new Motion(), 'y', 'mob', 'stagger', 0, 2.5).roll);
    expect(b).toBeLessThan(Math.max(0.02, a));
  });

  it('no per-frame allocation: one shared pose object; gone creatures are swept', () => {
    const m = new Motion();
    const a = m.step('1', 'mob', 'idle', 0, 0, 0, DT);
    const b = m.step('2', 'mob', 'idle', 0, 0, 0, DT);
    expect(a).toBe(b);
    m.sweep();
    m.step('1', 'mob', 'idle', 0, 0, 0, DT);
    m.sweep();
    m.sweep();
    expect(m.size).toBe(0);
  });

  it('stage 2: the wind-up follows the attack shape — circle rises tall, cone winds back to the side, strip drops low', () => {
    const circle = drive(new Motion(), 'c1', 'boss', 'telegraph', 0, 1.5, 2, 0, 'circle', 1.5);
    const cone = drive(new Motion(), 'c2', 'boss', 'telegraph', 0, 1.5, 2, 0, 'cone', 1.5);
    const strip = drive(new Motion(), 'c3', 'boss', 'telegraph', 0, 1.5, 2, 0, 'strip', 1.5);
    expect(circle.dy).toBeGreaterThan(0.3);
    expect(circle.sy).toBeGreaterThan(1.04);
    expect(cone.yawOff).toBeLessThan(-0.4);
    expect(strip.sy).toBeLessThan(0.93);
    expect(strip.lean).toBeGreaterThan(0.15);
    // the pose builds over the real telegraph time: halfway through a 2 s wind-up it is about half done
    const half = drive(new Motion(), 'c4', 'boss', 'telegraph', 0, 1, 2, 0, 'cone', 2);
    expect(half.yawOff).toBeGreaterThan(-0.4);
    expect(half.yawOff).toBeLessThan(-0.15);
  });

  it('stage 2: the strike follows the shape — circle slams down and squashes, cone swings through, strip bursts forward', () => {
    const m = new Motion();
    drive(m, 's1', 'boss', 'telegraph', 0, 1.2, 2, 0, 'circle', 1.2);
    const slam = drive(m, 's1', 'boss', 'attack', 0, 0.22, 2, 0, 'circle', 1.2);
    expect(slam.sy).toBeLessThan(0.97);
    const m2 = new Motion();
    drive(m2, 's2', 'boss', 'telegraph', 0, 1.2, 2, 0, 'cone', 1.2);
    const swing = drive(m2, 's2', 'boss', 'attack', 0, 0.3, 2, 0, 'cone', 1.2);
    expect(swing.yawOff).toBeGreaterThan(0.1);
    const dash = drive(new Motion(), 's3', 'boss', 'attack', 0, 0.25, 2, 0, 'strip', 1);
    expect(dash.fwd).toBeGreaterThan(1);
  });

  it('stage 2: poses ease — switching attack → recover does not snap back in one frame', () => {
    const m = new Motion();
    const a = drive(m, 'e', 'boss', 'attack', 0, 0.2, 2, 0, 'strip', 1);
    m.tick(DT);
    const b = m.step('e', 'boss', 'recover', 0, a.z, 0, DT, 2, 'strip', 1);
    expect(b.fwd).toBeGreaterThan(a.fwd * 0.6);
  });

  it('stage 2: Murk drifters hover and sway with no leg clip, even when moving', () => {
    const p = drive(new Motion(), 'f', 'mob', 'approach', 3, 2, 1, 0, 'cone', 1.2, true);
    expect(p.clip).toBeNull();
    expect(p.dy).toBeGreaterThan(0.15);
    expect(p.lean).toBeGreaterThan(0.1);
  });

  it('flinch: the world-space tilt from feel.ts becomes lean + roll that tip the top away from the blow at any heading', () => {
    for (const yaw of [0, 1.2, -2.5]) {
      const g = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: yaw, z: 0 }, scale: { x: 1, y: 1, z: 1 }, userData: { feelTx: 0.2, feelTz: -0.1 } as Record<string, unknown> };
      const pose = new Motion().step('t', 'mob', 'idle', 0, 0, yaw, 0);
      const lean0 = pose.lean, roll0 = pose.roll;
      applyBody(g, yaw, pose);
      // small angles (YXZ): the top moves by lean * forward + roll * right
      const l = g.rotation.x - lean0, r = g.rotation.z - roll0;
      const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -Math.cos(yaw), rz = Math.sin(yaw);
      expect(l * fx + r * rx).toBeCloseTo(0.2, 6);
      expect(l * fz + r * rz).toBeCloseTo(-0.1, 6);
    }
  });

  it('dust: a walking boss kicks up a puff on each heavy footfall (none standing, none for mobs); a ground strike throws a cloud in front', () => {
    const count = (kind: 'mob' | 'boss', speed: number) => {
      const m = new Motion();
      let n = 0, z = 0;
      for (let i = 0; i < 180; i++) {
        z += speed * DT;
        m.tick(DT);
        if (m.step('d', kind, 'approach', 0, z, 0, DT, 2).dust > 0) n++;
      }
      return n;
    };
    const walk = count('boss', 2); // 6 m in 3 s, stride 1.1 × size 2 = 2.2 m per π → ~2.7 footfalls
    expect(walk).toBeGreaterThanOrEqual(2);
    expect(walk).toBeLessThanOrEqual(4);
    expect(count('boss', 0)).toBe(0);
    expect(count('mob', 3)).toBe(0);
    const m = new Motion();
    drive(m, 'sl', 'boss', 'telegraph', 0, 1, 2, 0, 'circle', 1);
    m.tick(DT);
    const hit = m.step('sl', 'boss', 'attack', 0, 0, 0, DT, 2, 'circle', 1);
    expect(hit.dust).toBeGreaterThanOrEqual(12);
    expect(hit.dustFwd).toBeGreaterThan(1);
    m.tick(DT);
    expect(m.step('sl', 'boss', 'attack', 0, 0, 0, DT, 2, 'circle', 1).dust).toBe(0); // once per strike
    const m2 = new Motion();
    drive(m2, 'cn', 'boss', 'telegraph', 0, 1, 2, 0, 'cone', 1);
    m2.tick(DT);
    expect(m2.step('cn', 'boss', 'attack', 0, 0, 0, DT, 2, 'cone', 1).dust).toBe(0); // a sweep through the air raises none
  });

  describe('stage 4: boss signature motion', () => {
    /** Walk a boss (size 2) at 2 m/s for 3 s; min/max of each channel over the last 2 s. */
    const walk = (style: BossStyle, mode = 'approach', speed = 2, shape: Shape = '', tele = 0) => {
      const m = new Motion();
      const st = { dyMin: 9, dyMax: -9, yawMin: 9, yawMax: -9, rollAbs: 0, syMin: 9, syMax: -9 };
      let z = 0;
      for (let i = 0; i < 180; i++) {
        z += speed * DT;
        m.tick(DT);
        const p = m.step('w', 'boss', mode, 0, z, 0, DT, 2, shape, tele, false, style);
        if (i < 60) continue;
        st.dyMin = Math.min(st.dyMin, p.dy); st.dyMax = Math.max(st.dyMax, p.dy);
        st.yawMin = Math.min(st.yawMin, p.yawOff); st.yawMax = Math.max(st.yawMax, p.yawOff);
        st.rollAbs = Math.max(st.rollAbs, Math.abs(p.roll));
        st.syMin = Math.min(st.syMin, p.sy); st.syMax = Math.max(st.syMax, p.sy);
      }
      return st;
    };
    const base = walk('');
    it('every fighting boss in data/bosses.json has a style; puzzle bosses need none', () => {
      const data = JSON.parse(readFileSync('data/bosses.json', 'utf8'));
      const list = (Array.isArray(data) ? data : data.bosses ?? Object.values(data)) as { id: string; attacks?: unknown[] }[];
      const fighters = list.filter((b) => b && Array.isArray(b.attacks) && b.attacks.length > 0).map((b) => b.id);
      expect(fighters.length).toBeGreaterThanOrEqual(13);
      for (const id of fighters) expect(BOSS_STYLE[id], id).toBeTruthy();
    });
    it('Squall beats its wings (stretch pulses), even while hovering in place', () => {
      const w = walk('flyer', 'idle', 0);
      expect(w.syMax - w.syMin).toBeGreaterThan(0.08);
    });
    it('Python weaves its body from side to side while moving', () => {
      const w = walk('serpent');
      expect(w.yawMax - w.yawMin).toBeGreaterThan(0.2);
      expect(base.yawMax - base.yawMin).toBeLessThan(0.02);
    });
    it('the crab walks sideways and spins its shell on the strip strike', () => {
      expect(walk('crab').yawMin).toBeGreaterThan(0.5);
      const m = new Motion();
      m.step('c', 'boss', 'telegraph', 0, 0, 0, DT, 2, 'strip', 1, false, 'crab');
      m.tick(DT);
      let mid = 0;
      for (let i = 0; i < 30; i++) {
        m.tick(DT);
        const p = m.step('c', 'boss', 'attack', 0, 0, 0, DT, 2, 'strip', 1, false, 'crab');
        if (i === 14) mid = p.yawOff;
      }
      expect(Math.abs(mid)).toBeGreaterThan(2); // ~half a turn into the spin
      // the turn ends at a full 2π (looks like no turn): recover must not unwind the long way
      m.tick(DT);
      const after = m.step('c', 'boss', 'recover', 0, 0, 0, DT, 2, 'strip', 1, false, 'crab');
      expect(Math.abs(after.yawOff)).toBeLessThan(0.5);
    });
    it('the deer prance higher than a plain gait; golems stomp lower and stiffer; the Thorn Queen glides', () => {
      expect(walk('stag').dyMax).toBeGreaterThan(base.dyMax + 0.1);
      const g = walk('golem');
      expect(g.dyMin).toBeLessThan(base.dyMin - 0.05);
      expect(g.rollAbs).toBeLessThan(base.rollAbs * 0.6);
      expect(walk('regal').dyMin).toBeGreaterThan(base.dyMin + 0.03);
    });
    it('Captain Soot swaggers; Tinnik jiggles and melts down on "sink"', () => {
      expect(walk('swagger').rollAbs).toBeGreaterThan(base.rollAbs + 0.05);
      const b = walk('blob');
      expect(b.syMax - b.syMin).toBeGreaterThan(base.syMax - base.syMin + 0.03);
      const m = new Motion();
      m.step('t', 'boss', 'telegraph', 0, 0, 0, DT, 2, 'circle', 1, false, 'blob');
      let low = 9, lowPlain = 9;
      const m2 = new Motion();
      m2.step('t', 'boss', 'telegraph', 0, 0, 0, DT, 2, 'circle', 1);
      for (let i = 0; i < 27; i++) {
        m.tick(DT);
        m2.tick(DT);
        low = Math.min(low, m.step('t', 'boss', 'attack', 0, 0, 0, DT, 2, 'circle', 1, false, 'blob').dy);
        lowPlain = Math.min(lowPlain, m2.step('t', 'boss', 'attack', 0, 0, 0, DT, 2, 'circle', 1).dy);
      }
      expect(low).toBeLessThan(lowPlain - 0.15);
    });
    it('calmed bosses drop their signature (they settle the same calm way)', () => {
      const a = walk('flyer', 'calmed', 0), b = walk('', 'calmed', 0);
      expect(a.syMax).toBeCloseTo(b.syMax, 6);
    });
  });

  describe('stage 5: big and distinctive mobs reuse the styles', () => {
    it('every styled mob exists in data/mobs.json; drifters keep their hover instead of a style', () => {
      const data = JSON.parse(readFileSync('data/mobs.json', 'utf8'));
      const list = (Array.isArray(data) ? data : data.mobs ?? Object.values(data)) as { id: string }[];
      const ids = new Set(list.map((m) => m.id));
      expect(Object.keys(MOB_STYLE).length).toBeGreaterThanOrEqual(10);
      for (const id of Object.keys(MOB_STYLE)) {
        expect(ids.has(id), id).toBe(true);
        expect(FLOATERS.has(id), id).toBe(false);
      }
    });
    it('a styled mob moves differently from a plain one: the beetle walks sideways, the boar stomps stiffly, the eel weaves', () => {
      const run = (style: BossStyle) => {
        const m = new Motion();
        let z = 0, yawMin = 9, yawMax = -9, roll = 0;
        for (let i = 0; i < 180; i++) {
          z += 2 * DT;
          m.tick(DT);
          const p = m.step('m', 'mob', 'approach', 0, z, 0, DT, 1, 'cone', 0.8, false, style);
          if (i < 60) continue;
          yawMin = Math.min(yawMin, p.yawOff); yawMax = Math.max(yawMax, p.yawOff); roll = Math.max(roll, Math.abs(p.roll));
          expect(p.clip).toBe('run'); // the legs still follow the real speed
        }
        return { yawMin, yawMax, roll };
      };
      const plain = run('');
      expect(run(MOB_STYLE.ore_beetle!).yawMin).toBeGreaterThan(0.4);
      expect(run(MOB_STYLE.touched_boar!).roll).toBeLessThan(plain.roll * 0.6 + 1e-6);
      const eel = run(MOB_STYLE.touched_eel!);
      expect(eel.yawMax - eel.yawMin).toBeGreaterThan(0.2);
    });
  });

  it('stage 6: every ground a boss can step on has an existing realistic hoof sound (no new sound files)', async () => {
    const { SOUNDS } = await import('../client/src/audio/bank.ts');
    for (const surf of ['grass', 'sand', 'stone', 'wood', 'water', 'mud']) expect(Object.prototype.hasOwnProperty.call(SOUNDS, `hoof-${surf}`), surf).toBe(true);
  });

  it('C-B1e: a mob waiting its turn paces at a walk (not a run), crouched and leaning back, swaying', () => {
    const run = new Motion();
    const wait = new Motion();
    let rp = null as null | ReturnType<Motion['step']>;
    let wp = null as null | ReturnType<Motion['step']>;
    let sway = 0;
    let swayMin = 0;
    for (let f = 0; f < 90; f++) {
      const x = f * (1.4 / 60); // 1.4 m/s sideways pacing
      run.tick(1 / 60);
      wait.tick(1 / 60);
      rp = { ...run.step('a', 'mob', 'approach', x, 0, 0, 1 / 60) };
      wp = { ...wait.step('a', 'mob', 'approach', x, 0, 0, 1 / 60, 1, '', 0, false, '', true) };
      sway = Math.max(sway, wp.roll);
      swayMin = Math.min(swayMin, wp.roll);
    }
    expect(rp!.clip).toBe('run');
    expect(wp!.clip).toBe('walk');
    expect(wp!.lean).toBeLessThan(rp!.lean - 0.1);
    expect(wp!.sy).toBeLessThan(0.97);
    expect(sway - swayMin).toBeGreaterThan(0.05);
  });
});

/**
 * Shared people motion: idle breath and weight shift, walk/run arms opposite the legs,
 * turn-in-place, a clip crossfade, look-at, dialogue gestures, villager body/clothes/LOD.
 * Pure — no three.js (CI installs root deps only).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  NPC_TRI_BUDGET,
  PeopleBlend,
  addSamples,
  armsAreSet,
  bodyKind,
  bodyScale,
  garmentFor,
  GARMENT_COLOR,
  gestureAt,
  lodFaceDetail,
  lodLatheSegments,
  lodRadial,
  peopleGait,
  peopleGesture,
  peopleIdle,
  peopleLod,
  peopleLook,
  peopleOn,
  peopleTurn,
  profileScale,
} from '../client/src/actors/people-motion.ts';

const finite = (o: object) => {
  for (const v of Object.values(o)) expect(Number.isFinite(v as number)).toBe(true);
};

describe('people motion', () => {
  it('idle breathes and shifts weight onto one side at a time', () => {
    const peak = Math.PI / 2 / 0.72;
    const a = peopleIdle(peak, 0);
    const b = peopleIdle(peak + Math.PI / 0.72, 0);
    finite(a);
    expect(Math.abs(a.breath)).toBeGreaterThan(0.008);
    expect(Math.abs(a.torsoRZ)).toBeGreaterThan(0.1);
    expect(Math.sign(a.sLz)).toBe(Math.sign(a.torsoRZ));
    expect(Math.sign(a.sRz)).toBe(-Math.sign(a.torsoRZ));
    expect(Math.sign(a.headRY)).toBe(-Math.sign(a.torsoRZ));
    // half a sway later the hips have crossed the other way
    expect(a.torsoRZ * b.torsoRZ).toBeLessThan(0);
  });

  it('walk and run swing the arms opposite each other, and opposite the grounded leg', () => {
    const phase = Math.PI / 2; // sin = 1; Grounding writes hLx = -sin = leg back
    const walk = peopleGait(phase, 1.4, 'walk');
    const run = peopleGait(phase, 4.2, 'run');
    finite(walk);
    expect(walk.sLx).toBeGreaterThan(0.85);
    expect(walk.sRx).toBeLessThan(-0.85);
    expect(Math.sign(walk.sLx)).not.toBe(Math.sign(walk.sRx));
    // left arm forward (+X) while Grounding's left hip is -sin (leg back)
    expect(Math.sign(walk.sLx)).toBe(1);
    expect(run.eLx).toBeLessThan(walk.eLx - 0.2);
    expect(run.eRx).toBeLessThan(walk.eRx - 0.2);
    expect(Math.abs(run.sLx)).toBeGreaterThan(Math.abs(walk.sLx));
    // the sample does not invent a foot slide — no foot channels at all
    expect(walk).not.toHaveProperty('hLx');
    expect(walk).not.toHaveProperty('fLx');
  });

  it('a turn in place leads with the chest and does not invent a step', () => {
    const left = peopleTurn(1.6);
    const right = peopleTurn(-1.6);
    expect(left.torsoRY).toBeGreaterThan(0.15);
    expect(left.headRY).toBeGreaterThan(0);
    expect(left.headRY).toBeLessThan(left.torsoRY);
    expect(right.torsoRY).toBeLessThan(0);
    expect(left.sLz).toBeLessThan(0);
    expect(peopleTurn(8).torsoRY).toBeLessThan(0.6);
  });

  it('crossfades to the new clip in about 0.18 s and holds once it arrives', () => {
    const blend = new PeopleBlend();
    const idle = peopleIdle(0, 1);
    const first = blend.step('idle', 0.016, idle);
    expect(first.breath).toBeCloseTo(idle.breath, 5);
    expect(blend.w).toBe(1);
    const walk = peopleGait(Math.PI / 2, 1.4, 'walk');
    const mid = blend.step('walk', 0.09, walk);
    expect(blend.w).toBeCloseTo(0.5, 5);
    expect(mid.sLx).toBeGreaterThan(idle.sLx);
    expect(mid.sLx).toBeLessThan(walk.sLx);
    blend.step('walk', 0.2, walk);
    expect(blend.w).toBe(1);
    expect(blend.step('walk', 0.016, walk).sLx).toBeCloseTo(walk.sLx, 5);
  });

  it('look-at gives the head more of the turn than the chest', () => {
    const L = peopleLook(1, -0.2);
    expect(Math.abs(L.headRY)).toBeGreaterThan(Math.abs(L.torsoRY));
    expect(L.headRY).toBeGreaterThan(0.6);
    expect(L.torsoRY).toBeGreaterThan(0.2);
    expect(L.headRX).toBeLessThan(0);
    expect(peopleLook(4, 2).headRY).toBeLessThan(1);
  });

  it('dialogue gestures are distinct and large enough to read', () => {
    const nod = peopleGesture('nod', 0.4, 0.2);
    const open = peopleGesture('open', 0.4, 0.2);
    const point = peopleGesture('point', 0.4, 0.2);
    const shrug = peopleGesture('shrug', 0.4, 0.2);
    expect(Math.abs(nod.headRX)).toBeGreaterThan(0.15);
    expect(Math.abs(open.sLz)).toBeGreaterThan(0.5);
    expect(Math.abs(open.sRz)).toBeGreaterThan(0.5);
    expect(point.sRx).toBeLessThan(-1.2);
    expect(point.sLx).toBeGreaterThan(-0.6);
    expect(Math.abs(shrug.sLz)).toBeGreaterThan(0.8);
    expect(Math.sign(shrug.sLz)).not.toBe(Math.sign(shrug.sRz));
    const seen = new Set<string>();
    for (let i = 0; i < 4; i++) seen.add(gestureAt(i * 2.6, 0));
    expect(seen.size).toBe(4);
    expect(addSamples(nod, shrug).headRX).toBeCloseTo(nod.headRX + shrug.headRX, 5);
  });

  it('body types differ in width and height, clothes stay frontier colours, LOD gets cheaper', () => {
    const kinds = ['average', 'stocky', 'lean', 'tall', 'broad', 'slight'] as const;
    const scales = kinds.map((k) => bodyScale(k));
    expect(Math.max(...scales.map((s) => s.x)) - Math.min(...scales.map((s) => s.x))).toBeGreaterThan(0.25);
    expect(bodyScale('tall').y).toBeGreaterThan(bodyScale('stocky').y);
    expect(bodyScale('broad').shoulder).toBeGreaterThan(bodyScale('lean').shoulder);
    expect(bodyKind(0.01, true, false)).toBe('average');
    expect(bodyKind(0.1, false, true)).toBe('slight');
    expect(bodyKind(0.9, false, true)).toBe('stocky');
    const adults = new Set<string>();
    for (let i = 0; i < 6; i++) adults.add(bodyKind(i / 6 + 0.01, false, false));
    expect(adults.size).toBeGreaterThanOrEqual(4);
    expect(garmentFor(0.1, false, true)).toBe('coat');
    expect(garmentFor(0.1, true, false)).not.toBe(garmentFor(0.1, false, false));
    for (const c of Object.values(GARMENT_COLOR)) expect(c).toMatch(/^#[0-9a-f]{6}$/);
    expect(peopleLod(4)).toBe('near');
    expect(peopleLod(18)).toBe('mid');
    expect(peopleLod(40)).toBe('far');
    expect(lodLatheSegments('far')).toBeLessThan(lodLatheSegments('mid'));
    expect(lodLatheSegments('mid')).toBeLessThan(lodLatheSegments('near'));
    expect(lodRadial('far')).toBeLessThan(lodRadial('near'));
    expect(lodFaceDetail('near')).toBe('near');
    expect(lodFaceDetail('far')).toBe('far');
    expect(NPC_TRI_BUDGET.near).toBeGreaterThan(NPC_TRI_BUDGET.mid);
    expect(NPC_TRI_BUDGET.mid).toBeGreaterThan(NPC_TRI_BUDGET.far);
    expect(profileScale('toddler')).toBeLessThan(profileScale('child'));
    expect(profileScale('child')).toBeLessThan(profileScale('adult'));
    expect(armsAreSet('walk')).toBe(true);
    expect(armsAreSet('idle')).toBe(false);
    expect(armsAreSet('talk:nod')).toBe(true);
    expect(peopleOn('')).toBe(true);
    expect(peopleOn('?people=0')).toBe(false);
    expect(peopleOn('?gpu=1&people=0&x=1')).toBe(false);
  });

  it('the villager rig grew a foot joint and the overlay does not touch horse gaits or hero meshes', () => {
    const look = readFileSync('client/src/actors/npc-look.ts', 'utf8');
    const motion = readFileSync('client/src/actors/character-motion.ts', 'utf8');
    expect(look).toContain('foot: fp');
    expect(look).toContain("lodLatheSegments(lod)");
    expect(look).toContain('garmentFor(');
    const poser = look.indexOf('new Poser(');
    expect(look.slice(poser, poser + 400)).toContain('legL');
    expect(motion).toContain('peopleGait');
    expect(motion).toContain("anim!=='ride_horse'");
    expect(readFileSync('client/src/actors/animal-motion.ts', 'utf8')).not.toContain('peopleGait');
    expect(readFileSync('client/src/actors/people-motion.ts', 'utf8')).not.toContain("from 'three'");
  });
});

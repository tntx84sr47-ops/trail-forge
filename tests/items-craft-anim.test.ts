/**
 * ITEMS OD-2c: craft animation by kind of work. Pure checks on client/src/actors/craft-motion.ts (no three.js import):
 * every recipe has a style, styles are distinct poses, strokes land on the sim's craft beat, the inspect pause and the
 * finish flourish happen when they should, and each style's tool has a shaped mesh. It must not load pose.ts (three.js):
 * CI installs only root deps, and the Pages job type-checks the root project.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { RECIPES } from '../shared/data.ts';
import { CRAFT_BEAT, CRAFT_STYLES, FLASH_SEC, INSPECT_EVERY, craftBeat, craftPose, craftStyle, craftTool, fellPose, FELL_SEC, isFelled, flashFor, gatherPose, gatherTool, GATHER_KINDS, isGatherKind, mealFor, mealPose, mealTool, MEAL_SEC, type PoseVec } from '../client/src/actors/craft-motion.ts';

const KEYS = ['bodyY', 'torsoY', 'torsoRX', 'torsoRY', 'torsoRZ', 'headRX', 'headRY', 'sLx', 'sLy', 'sLz', 'sRx', 'sRy', 'sRz', 'eLx', 'eRx', 'hLx', 'hLz', 'hRx', 'hRz', 'kLx', 'kRx', 'fLx', 'fRx'];
const blank = () => Object.fromEntries(KEYS.map((k) => [k, 0])) as PoseVec;
const pose = (style: (typeof CRAFT_STYLES)[number], p: number, d = 600) => { const T = blank(); craftPose(T, style, p, d, 0); return T; };
const dist = (a: PoseVec, b: PoseVec) => Math.sqrt(KEYS.reduce((s, k) => s + ((a as never)[k] - (b as never)[k]) ** 2, 0));

describe('OD-2c craft motion', () => {
  it('every recipe maps to a style; the mapping is not one style for everything', () => {
    const used = new Set<string>();
    for (const r of RECIPES) {
      const s = craftStyle(r.id);
      expect(CRAFT_STYLES).toContain(s);
      used.add(s);
    }
    expect(used.size).toBeGreaterThanOrEqual(6);
    expect(craftStyle('craft_axe')).toBe('forge');
    expect(craftStyle('craft_hide_vest')).toBe('sew');
    expect(craftStyle('craft_rope')).toBe('twist');
    expect(craftStyle('craft_bread')).toBe('cook');
    expect(craftStyle(undefined)).toBe('build');
  });
  it('styles are distinct poses and all joint targets are finite', () => {
    const P = CRAFT_STYLES.map((s) => pose(s, 1.0));
    for (const T of P) for (const k of KEYS) expect(Number.isFinite((T as never)[k])).toBe(true);
    for (let i = 0; i < P.length; i++)
      for (let j = i + 1; j < P.length; j++)
        if (!(CRAFT_STYLES[i] === 'forge' && CRAFT_STYLES[j] === 'build')) expect(dist(P[i]!, P[j]!)).toBeGreaterThan(0.4);
    // seated / kneeling work lowers the body; forging stands
    expect(pose('sew', 1).bodyY).toBeLessThan(-0.3);
    expect(pose('forge', 1).bodyY).toBeGreaterThan(-0.15);
  });
  it('the stroke lands on the beat: wind-up peaks before contact, the hit pulse peaks at the beat end (craftHit time)', () => {
    const top = craftBeat(CRAFT_BEAT * 1.72, 600);
    const contact = craftBeat(CRAFT_BEAT * 1.999, 600);
    expect(top.wind).toBeGreaterThan(0.95);
    expect(contact.hit).toBeGreaterThan(0.95);
    expect(contact.wind).toBeLessThan(0.05);
    // the hammer arm is high at the top of the wind-up and low at contact
    expect(pose('forge', CRAFT_BEAT * 1.72).sRx).toBeLessThan(pose('forge', CRAFT_BEAT * 1.999).sRx - 1.2);
  });
  it('inspect pause every 5th beat, finish flourish only in the last half second, both smooth', () => {
    const n = INSPECT_EVERY - 1;
    expect(craftBeat(CRAFT_BEAT * (n + 0.5), 600).inspect).toBeCloseTo(1, 5);
    expect(craftBeat(CRAFT_BEAT * (n + 1.5), 600).inspect).toBe(0);
    expect(craftBeat(10, 20).finish).toBe(0);
    expect(craftBeat(19.99, 20).finish).toBeGreaterThan(0.99);
    expect(craftBeat(0.8, 0.9).finish).toBe(0); // very short jobs skip the flourish
    // no jumps: sampling every 1/60 s never moves a joint target more than 0.35 rad
    for (const s of CRAFT_STYLES) {
      let prev = pose(s, 0, 30);
      for (let p = 1 / 60; p < 30; p += 1 / 60) {
        const cur = pose(s, p, 30);
        for (const k of KEYS) expect(Math.abs((cur as never)[k] - (prev as never)[k])).toBeLessThan(0.35);
        prev = cur;
      }
    }
  });
  it('each style holds a shaped tool (or bare hands for rope)', () => {
    const src = readFileSync('client/src/actors/tool-meshes.ts', 'utf8');
    for (const s of CRAFT_STYLES) {
      const tool = craftTool(s);
      if (s === 'twist') expect(tool).toBeNull();
      else expect(src).toContain(`  ${tool}: () =>`);
    }
  });
  it('stage 2: repair / refit toasts start a short gesture (hammer taps; stitches for clothes; whetstone for tools)', () => {
    expect(flashFor({ type: 'toast', key: 'toast.repaired', args: { item: 'axe' } })).toEqual({ style: 'forge', dur: FLASH_SEC, tool: 'hammer' });
    expect(flashFor({ type: 'toast', key: 'toast.refit_sturdy', args: { item: 'hide_vest' } })?.style).toBe('sew');
    expect(flashFor({ type: 'toast', key: 'toast.refit_swift', args: { item: 'axe' } })?.style).toBe('scrape');
    // refusals and other toasts play nothing
    for (const key of ['toast.refit_bench', 'toast.refit_same', 'toast.need', 'toast.eat']) expect(flashFor({ type: 'toast', key })).toBeNull();
    expect(flashFor({ type: 'craftHit' })).toBeNull();
    // the gesture is a few beats long and ends with the finish look
    expect(FLASH_SEC).toBeGreaterThan(2);
    expect(FLASH_SEC).toBeLessThan(4);
    expect(craftBeat(FLASH_SEC - 0.01, FLASH_SEC).finish).toBeGreaterThan(0.95);
  });
  it('stage 3: fiber / scrap / carcass get their own gather pose and tool; trees and stone keep the chop / pick swing', () => {
    expect(GATHER_KINDS.map(gatherTool)).toEqual(['sickle', 'pick', 'knife']);
    expect(isGatherKind('tree')).toBe(false);
    expect(isGatherKind('stone')).toBe(false);
    const P = GATHER_KINDS.map((k) => { const T = blank(); gatherPose(T, k, 0.6, 1.2); return T; });
    for (const T of P) for (const k of KEYS) expect(Number.isFinite((T as never)[k])).toBe(true);
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) expect(dist(P[i]!, P[j]!)).toBeGreaterThan(0.4);
    // all three work low (crouch / kneel), the carcass is never an overhead chop
    for (const T of P) expect(T.bodyY).toBeLessThan(-0.25);
    for (let t = 0; t < 1.2; t += 0.05) { const T = blank(); gatherPose(T, 'carcass', t, 1.2); expect(T.sRx).toBeGreaterThan(-1.3); }
    // the sickle is out to the side at the top of the swing and across at contact (gatherHit at the cycle end)
    const top = blank(); gatherPose(top, 'fiber', 0.72 * 1.2, 1.2);
    const hit = blank(); gatherPose(hit, 'fiber', 1.199, 1.2);
    expect(top.sRz).toBeLessThan(hit.sRz - 0.6);
    // smooth through the cycle and its wrap
    for (const k of GATHER_KINDS) {
      let prev = blank(); gatherPose(prev, k, 0, 1.2);
      for (let t = 1 / 60; t < 3.6; t += 1 / 60) {
        const cur = blank(); gatherPose(cur, k, t % 1.2, 1.2);
        for (const key of KEYS) expect(Math.abs((cur as never)[key] - (prev as never)[key])).toBeLessThan(0.35);
        prev = cur;
      }
    }
  });
  it('stage 4: a felled tree starts the watch-and-wipe reaction; other hits do not', () => {
    expect(isFelled({ type: 'gatherHit', kind: 'tree', felled: true })).toBe(true);
    expect(isFelled({ type: 'gatherHit', kind: 'tree', felled: false })).toBe(false);
    expect(isFelled({ type: 'gatherHit', kind: 'stone', felled: true })).toBe(false);
    const watch = blank(); fellPose(watch, 0.6);
    const wipe = blank(); fellPose(wipe, 1.45);
    expect(watch.headRX).toBeLessThan(-0.4); // looking up at the falling trunk
    expect(watch.sLx).toBeLessThan(-1.8); // a hand over the eyes
    expect(wipe.eLx).toBeLessThan(-1.5); // the forearm over the brow
    // starts and ends at rest, no jumps
    const a = blank(); fellPose(a, 0); const z = blank(); fellPose(z, FELL_SEC);
    for (const k of KEYS) { expect(Math.abs((a as never)[k])).toBeLessThan(0.35); expect(Math.abs((z as never)[k])).toBeLessThan(0.35); }
    let prev = a;
    for (let t = 1 / 60; t <= FELL_SEC; t += 1 / 60) { const c = blank(); fellPose(c, t); for (const k of KEYS) expect(Math.abs((c as never)[k] - (prev as never)[k])).toBeLessThan(0.35); prev = c; }
  });
  it('stage 5: eating and drinking play a hand-to-mouth gesture with the real prop', () => {
    expect(mealFor({ type: 'toast', key: 'toast.eat' })).toBe('eat');
    expect(mealFor({ type: 'toast', key: 'toast.drink' })).toBe('drink');
    expect(mealFor({ type: 'toast', key: 'toast.repaired' })).toBe(null);
    expect(mealFor({ type: 'gatherHit' })).toBe(null);
    expect(mealTool('eat')).toBe('meat');
    expect(mealTool('drink')).toBe('water_skin');
    const meshes = readFileSync(new URL('../client/src/actors/tool-meshes.ts', import.meta.url), 'utf8');
    expect(meshes).toMatch(/meat/);
    expect(meshes).toMatch(/water_skin/);
    // second bite: the hand is at the mouth; mid-drink: the arm is up and the head tipped back
    const bite = blank(); mealPose(bite, 'eat', ((1 + 0.55 / 2) / 3) * MEAL_SEC);
    expect(bite.eRx).toBeLessThan(-1.8);
    expect(bite.sRx).toBeLessThan(-1.0);
    const sip = blank(); mealPose(sip, 'drink', 0.5 * MEAL_SEC);
    expect(sip.headRX).toBeLessThan(-0.35);
    expect(sip.sRx).toBeLessThan(-1.4);
    expect(sip.eLx).toBeLessThan(-1.0); // the free hand on the hip
    for (const k of ['eat', 'drink'] as const) {
      const a = blank(); mealPose(a, k, 0); const z = blank(); mealPose(z, k, MEAL_SEC);
      for (const key of KEYS) { expect(Math.abs((a as never)[key])).toBeLessThan(0.35); expect(Math.abs((z as never)[key])).toBeLessThan(0.35); }
      let prev = a;
      for (let t = 1 / 60; t <= MEAL_SEC; t += 1 / 60) { const c = blank(); mealPose(c, k, t); for (const key of KEYS) expect(Math.abs((c as never)[key] - (prev as never)[key])).toBeLessThan(0.35); prev = c; }
    }
  });
});

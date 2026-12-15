/**
 * WORLD W104 WET-STEPS — the shared pure part (client/src/render/world2/wet-feet.ts): a step in a drawn puddle is
 * found (rotated ellipse), soaked feet give WET.steps wet prints fading step by step, weaker prints start part dried,
 * and wet prints dry within WET.dryS.
 */
import { describe, expect, it } from 'vitest';
import { TRACKS, printGone } from '../client/src/render/world2/snow-tracks-model.ts';
import { WET, WET_AGE_K, puddleAt, soak, wetStartAge, wetStep, type PuddleShape } from '../client/src/render/world2/wet-feet.ts';

const fresh = () => ({ puddles: [] as PuddleShape[], soaked: new Map<string, number>(), splashes: [] });

describe('W104 wet steps', () => {
  it('a puddle long along its road (yaw) is hit inside, missed outside', () => {
    const p: PuddleShape = { x: 10, z: 20, y: 1, a: 1.6, c: 0.5, yaw: Math.PI / 2 }; // road runs along +x
    const list = [p];
    expect(puddleAt(list, 10, 20)).toBe(p);
    expect(puddleAt(list, 11.4, 20)).toBe(p); // along the long axis
    expect(puddleAt(list, 10, 21.2)).toBeNull(); // across: past the short half axis
    expect(puddleAt(list, 10, 20.4)).toBe(p);
    expect(puddleAt(list, 12, 20)).toBeNull();
    const q: PuddleShape = { ...p, yaw: 0 }; // road along +z
    expect(puddleAt([q], 10, 21.4)).toBe(q);
    expect(puddleAt([q], 11.2, 20)).toBeNull();
  });

  it('soaked feet leave WET.steps wet prints, each fainter, then dry ones', () => {
    const st = fresh();
    expect(wetStep(st, 'hero')).toBe(0);
    soak(st, 'hero');
    const s: number[] = [];
    for (let i = 0; i < WET.steps + 2; i++) s.push(wetStep(st, 'hero'));
    expect(s.slice(0, WET.steps).every((v) => v > 0)).toBe(true);
    for (let i = 1; i < WET.steps; i++) expect(s[i]!).toBeLessThan(s[i - 1]!);
    expect(s[WET.steps]).toBe(0);
    expect(st.soaked.has('hero')).toBe(false);
    // walkers are separate: the horse stays dry
    soak(st, 'h:1');
    expect(wetStep(st, 'hero')).toBe(0);
    expect(wetStep(st, 'h:1')).toBe(1);
  });

  it('wet prints dry in WET.dryS at their strongest, sooner when fainter', () => {
    expect(wetStartAge(1)).toBe(0);
    expect(wetStartAge(0.25)).toBeGreaterThan(wetStartAge(0.75));
    const goneAfter = (strength: number) => { let age = wetStartAge(strength), t = 0; while (!printGone(age)) { age += 0.5 * WET_AGE_K; t += 0.5; } return t; };
    expect(goneAfter(1)).toBeCloseTo(WET.dryS, 0);
    expect(goneAfter(0.25)).toBeLessThan(WET.dryS * 0.7);
    expect(WET_AGE_K).toBeCloseTo((TRACKS.holdS + TRACKS.fadeS) / WET.dryS);
  });
});

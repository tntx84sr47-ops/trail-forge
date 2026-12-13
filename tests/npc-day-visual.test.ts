import { describe, expect, it } from 'vitest';
import { blinkShut, conversation, faceMood, talkNod, visibleClip } from '../client/src/actors/npc-day-visual.ts';
import { CLOTH_TONE, SKIN_TONE, npcSurfaceOn, toneIndex } from '../client/src/actors/npc-human-plan.ts';

describe('villager day face', () => {
  it('sleeps with the eyes shut, squints in the rain, and nods only while talking', () => {
    expect(faceMood('sleep', 'clear')).toBe('sleep');
    expect(faceMood('talk', 'clear')).toBe('talk');
    expect(faceMood('idle', 'rain')).toBe('shelter');
    expect(faceMood('idle', 'clear', 'day:eaves:hall')).toBe('shelter');
    expect(faceMood('walk', 'rain')).toBe('calm');
    expect(blinkShut(0, 'sleep')).toBe(1);
    expect(blinkShut(3700, 'calm')).toBeGreaterThan(0.5);
    expect(blinkShut(1000, 'calm')).toBe(0);
    expect(blinkShut(1000, 'shelter')).toBeGreaterThan(0.4);
    expect(Math.abs(talkNod(0.5, 'talk'))).toBeGreaterThan(0.05);
    expect(talkNod(0.5, 'calm')).toBe(0);
    expect(talkNod(0, 'sleep')).toBeGreaterThan(0.3);
  });

  it('pairs two idle neighbours and lets the lower id speak', () => {
    const a = { id: 'a', x: 0, z: 0, yaw: 0, clip: 'idle' };
    const b = { id: 'b', x: 1.2, z: 0.4, yaw: 1, clip: 'idle' };
    const far = { id: 'c', x: 20, z: 0, yaw: 0, clip: 'idle' };
    const walking = { id: 'd', x: 0.5, z: 0, yaw: 0, clip: 'walk' };
    const ab = conversation(a, [b, far, walking]);
    const ba = conversation(b, [a]);
    expect(ab?.peer).toBe('b');
    expect(ab?.speaks).toBe(true);
    expect(ba?.speaks).toBe(false);
    expect(Math.abs(ab!.yaw)).toBeGreaterThan(0.2);
    expect(conversation(a, [far])).toBeNull();
    expect(conversation(walking, [a])).toBeNull();
  });

  it('keeps walking, lets neighbours talk, and sleeps or shelters when the day says so', () => {
    expect(visibleClip('walk', 'idle', true, 'rain')).toBe('walk');
    expect(visibleClip('talk', 'idle', false, 'clear')).toBe('talk');
    expect(visibleClip('idle', 'idle', true, 'clear')).toBe('talk');
    expect(visibleClip('idle', 'idle', true, 'rain')).toBe('idle');
    expect(visibleClip('idle', 'sleep', false, 'clear')).toBe('sleep');
    expect(visibleClip('idle', 'talk', false, 'clear')).toBe('talk');
  });

  it('gives neighbours different skin and cloth from the shared scans', () => {
    expect(SKIN_TONE.man.length).toBeGreaterThan(2);
    expect(new Set(SKIN_TONE.man).size).toBe(SKIN_TONE.man.length);
    const a = toneIndex('miller', CLOTH_TONE.length);
    const b = toneIndex('baker', CLOTH_TONE.length);
    expect(CLOTH_TONE[a]).not.toBe(CLOTH_TONE[b]);
    expect(npcSurfaceOn('?gpu=1')).toBe(true);
    expect(npcSurfaceOn('?gpu=1&npcsurface=0')).toBe(false);
    expect(npcSurfaceOn('?npchuman=0')).toBe(true);
  });
});

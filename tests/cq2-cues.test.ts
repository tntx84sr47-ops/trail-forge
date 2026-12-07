// CQ2/CQ3 cues: the banner lines for interrupt / startle / deep (client/src/combat/behaviour-cues.ts, pure — no three).
import { describe, it, expect } from 'vitest';
import { BehaviourCues, CUE_GAP_SEC, cueOf } from '../client/src/combat/behaviour-cues.ts';

describe('CQ2/CQ3 behaviour cues', () => {
  it('maps events to cues: my interrupt, any elk startle, a pike going deep', () => {
    expect(cueOf({ type: 'mob', name: 'interrupt', pid: 'me' }, 'me')).toBe('interrupt');
    expect(cueOf({ type: 'mob', name: 'interrupt', pid: 'other' }, 'me')).toBeNull();
    expect(cueOf({ type: 'boss', name: 'startle', boss: 'boss_white_elk' }, 'me')).toBe('startle');
    expect(cueOf({ type: 'mob', name: 'deep', mob: 'touched_pike' }, 'me')).toBe('deep');
    expect(cueOf({ type: 'mob', name: 'notice', mob: 'touched_pike' }, 'me')).toBeNull();
  });
  it('RU / EN, at most once per gap, waits while the banner is busy', () => {
    const c = new BehaviourCues();
    const said: string[] = [];
    const say = (t: string) => said.push(t);
    expect(c.on('interrupt', false, say, false)).toBe('Wind-up knocked out! 🔨');
    expect(c.on('interrupt', false, say, false)).toBeNull();
    expect(c.on('startle', true, say, true)).toBeNull(); // banner busy
    expect(c.on('startle', true, say, false)).toBe('Лось испугался бега — замри и присядь');
    c.tick(CUE_GAP_SEC + 0.1);
    expect(c.on('interrupt', true, say, false)).toBe('Замах сбит! 🔨');
    expect(said).toHaveLength(3);
  });
});

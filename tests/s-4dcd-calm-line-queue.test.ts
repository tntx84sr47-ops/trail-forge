/* S-4dcd58c — a «Calmed» line that meets a busy banner waits (max 2, stale after 6 s) instead of being dropped. */
import { describe, expect, it } from 'vitest';
import { BANNER_GAP, CalmLineQueue, LINE_QUEUE_MAX, LINE_STALE_S, MobFinishes, mobFinishStats } from '../client/src/combat/mob-finish.ts';

describe('S-4dcd58c calm line queue', () => {
  it('a busy banner = the line waits, then is said in order', () => {
    const q = new CalmLineQueue();
    q.push('Calmed: Touched boar', 0);
    expect(q.take(0, true)).toBeNull();
    q.push('Calmed: Artel thug', 1);
    expect(q.take(3, true)).toBeNull();
    const w0 = mobFinishStats.waited;
    expect(q.take(3.5, false)).toBe('Calmed: Touched boar');
    expect(q.take(3.6, false)).toBe('Calmed: Artel thug');
    expect(q.take(4, false)).toBeNull();
    expect(mobFinishStats.waited).toBe(w0 + 2);
  });
  it('a free banner says it at once', () => {
    const q = new CalmLineQueue();
    q.push('a', 10);
    expect(q.take(10, false)).toBe('a');
  });
  it('stale lines are dropped; the queue keeps the newest', () => {
    const q = new CalmLineQueue();
    q.push('old', 0);
    expect(q.take(LINE_STALE_S + 0.1, false)).toBeNull();
    for (let i = 0; i < LINE_QUEUE_MAX + 2; i++) q.push(`l${i}`, 20);
    expect(q.size).toBe(LINE_QUEUE_MAX);
    expect(q.take(20, false)).toBe(`l${2}`);
  });
  it('within the gap: the same name is held back, another creature is named', () => {
    const f = new MobFinishes();
    f.frame(0.05);
    f.step({ uid: 'b1', id: 'touched_boar', mode: 'calmed' }, true, false, 0, 0, 0.05);
    f.frame(BANNER_GAP / 2);
    f.step({ uid: 'b2', id: 'touched_boar', mode: 'calmed' }, true, false, 0, 0, 0.05);
    f.step({ uid: 't1', id: 'artel_thug', mode: 'calmed' }, true, false, 0, 0, 0.05);
    expect(f.drain().lines).toEqual(['Calmed: Touched boar', 'Calmed: Artel thug']);
  });
});

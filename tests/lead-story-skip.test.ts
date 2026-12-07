import { describe, it, expect, beforeEach } from 'vitest';
import { recapPush, recapList, skipLoop, RECAP_MAX, setStoryMode, currentStoryMode } from '../client/src/ui/story-skip.ts';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage; };
beforeEach(() => { (globalThis as { localStorage?: Storage }).localStorage = mem(); });

describe('LEAD QUEST-UX-1 Q-A: story skip helpers', () => {
  it('Recap keeps a card once (dedup by card id), in order, with speaker names', () => {
    recapPush('q1:a', [{ who: 'Dad', text: 'one' }, { who: 'Jac', text: 'two' }]);
    recapPush('q1:a', [{ who: 'Dad', text: 'one' }, { who: 'Jac', text: 'two' }]);
    recapPush('q1:b', [{ who: 'Il', text: 'three' }]);
    expect(recapList().map((e) => e.text)).toEqual(['one', 'two', 'three']);
    expect(recapList()[1]!.who).toBe('Jac');
  });
  it('Recap is capped to the last RECAP_MAX lines', () => {
    for (let i = 0; i < RECAP_MAX + 12; i++) recapPush(`c${i}`, [{ who: 'x', text: `t${i}` }]);
    const l = recapList();
    expect(l).toHaveLength(RECAP_MAX);
    expect(l[l.length - 1]!.text).toBe(`t${RECAP_MAX + 11}`);
  });
  it('a corrupt or missing store never throws', () => {
    (globalThis as { localStorage?: Storage }).localStorage = { getItem: () => '{not json', setItem: () => { throw new Error('quota'); } } as unknown as Storage;
    expect(recapList()).toEqual([]);
    expect(() => recapPush('z', [{ who: 'a', text: 'b' }])).not.toThrow();
    delete (globalThis as { localStorage?: Storage }).localStorage;
    expect(recapList()).toEqual([]);
  });
  it('skipLoop: runs until the step returns null, and stops when a step makes no progress (online state lags)', () => {
    let n = 0;
    expect(skipLoop(() => (n < 5 ? `k${n++}` : null))).toBe(5);
    expect(skipLoop(() => 'same')).toBe(1); // the second call returns the same key → stop
    let m = 0;
    expect(skipLoop(() => `k${m++}`, 7)).toBe(7); // hard cap
  });
  it('Story mode defaults to full and remembers skip', () => {
    expect(currentStoryMode()).toBe('full');
    setStoryMode('skip');
    expect(currentStoryMode()).toBe('skip');
    setStoryMode('full');
    expect(currentStoryMode()).toBe('full');
  });
});

/* LEAD STORY-SUBS stage 1: reading time, which lines are subtitles, the timer. */
import { describe, it, expect } from 'vitest';
import { readMs as baseReadMs } from '../shared/subtitle.ts';
import { readMs, asSubtitle, SubsClock, asSpeed, READ_MIN_MS, READ_MAX_MS, SPEED_FACTOR, subsHtml } from '../client/src/ui/story-subs.ts';

describe('story subtitles (STORY-SUBS)', () => {
  it('reading time grows with the text, scales with speed and stays within bounds', () => {
    expect(readMs('Hi')).toBe(Math.max(READ_MIN_MS, Math.round(2500 * SPEED_FACTOR.normal)));
    expect(readMs('Hi', 'normal')).toBe(baseReadMs(2)); // same time as the quest-scene subtitles (D-1)
    const line = 'Мы должны перейти реку до заката, пока мост не унесло, а то придётся ночевать на берегу.';
    const n = readMs(line, 'normal');
    expect(n).toBeGreaterThan(READ_MIN_MS);
    expect(readMs(line, 'slow')).toBeGreaterThan(n);
    expect(readMs(line, 'fast')).toBeLessThan(n);
    expect(readMs(line.repeat(40), 'slow')).toBe(READ_MAX_MS);
    expect(SPEED_FACTOR.slow).toBeGreaterThan(SPEED_FACTOR.normal);
  });
  it('only mode subs uses subtitles; a choice card keeps its window on the last line', () => {
    const plain = { idx: 0, lines: ['a', 'b'], choices: [] };
    expect(asSubtitle('full', plain)).toBe(false);
    expect(asSubtitle('skip', plain)).toBe(false);
    expect(asSubtitle('subs', plain)).toBe(true);
    const ch = { idx: 0, lines: ['a', 'b'], choices: [{ id: 'x' }] };
    expect(asSubtitle('subs', ch)).toBe(true); // line before the choice
    expect(asSubtitle('subs', { ...ch, idx: 1 })).toBe(false); // the choice line: buttons needed
  });
  it('the clock fires once per line after its reading time, then waits 1 s before it could fire again', () => {
    const c = new SubsClock();
    const text = 'x'.repeat(10);
    const due = readMs(text, 'normal');
    expect(c.tick('k1', text, 'normal', 0)).toBe(false);
    expect(c.tick('k1', text, 'normal', due - 1)).toBe(false);
    expect(c.tick('k1', text, 'normal', due)).toBe(true);
    expect(c.tick('k1', text, 'normal', due + 500)).toBe(false); // no repeat while the answer travels
    expect(c.tick('k1', text, 'normal', due + 1000)).toBe(true);
    expect(c.tick('k2', text, 'normal', due + 1001)).toBe(false); // a new line starts fresh
    c.reset();
    expect(c.tick('k2', text, 'normal', 99999)).toBe(false);
  });
  it('speed parsing falls back to normal; html escapes text and only the reader gets the next mark', () => {
    expect(asSpeed('slow')).toBe('slow');
    expect(asSpeed('banana')).toBe('normal');
    const h = subsHtml('Марта', '🧶', '<b>hi</b> & "you"', true, true);
    expect(h).not.toContain('<b>');
    expect(h).toContain('ss-next');
    expect(subsHtml('Марта', '🧶', 'x', false, true)).not.toContain('ss-next');
  });
});

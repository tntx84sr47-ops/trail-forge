// LEAD D-1: reading time of a subtitle line.
import { describe, it, expect } from 'vitest';
import { readMs } from '../shared/subtitle.ts';
describe('subtitle reading time', () => {
  it('2 s + 65 ms a character, between 2.5 s and 12 s', () => {
    expect(readMs(0)).toBe(2500);
    expect(readMs(40)).toBe(4600);
    expect(readMs(100)).toBe(8500);
    expect(readMs(100000)).toBe(12000);
    expect(readMs(-5)).toBe(2500);
  });
});

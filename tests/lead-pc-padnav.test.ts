import { describe, expect, it } from 'vitest';
import { pickNext, type NavRect } from '../client/src/input/pad-nav.ts';

// a 3x2 grid of 100x50 buttons with 10 px gaps, then a wide Close button underneath
const grid: NavRect[] = [];
for (let row = 0; row < 2; row++) for (let col = 0; col < 3; col++) grid.push({ l: col * 110, t: row * 60, r: col * 110 + 100, b: row * 60 + 50 });
grid.push({ l: 0, t: 140, r: 320, b: 190 }); // 6 = Close

describe('pad menu navigation', () => {
  it('nothing focused: the top-left button', () => {
    expect(pickNext(grid, -1, 'down')).toBe(0);
  });
  it('moves along rows and columns', () => {
    expect(pickNext(grid, 0, 'right')).toBe(1);
    expect(pickNext(grid, 1, 'right')).toBe(2);
    expect(pickNext(grid, 2, 'left')).toBe(1);
    expect(pickNext(grid, 0, 'down')).toBe(3);
    expect(pickNext(grid, 4, 'up')).toBe(1);
  });
  it('the edge stays put instead of wrapping to the other side', () => {
    expect(pickNext(grid, 2, 'right')).toBe(-1);
    expect(pickNext(grid, 0, 'up')).toBe(-1);
    expect(pickNext(grid, 0, 'left')).toBe(-1);
  });
  it('a wide button below is reached from any column of the last row', () => {
    expect(pickNext(grid, 3, 'down')).toBe(6);
    expect(pickNext(grid, 5, 'down')).toBe(6);
    expect(pickNext(grid, 6, 'up')).toBeGreaterThanOrEqual(3);
  });
  it('an empty window gives nothing', () => {
    expect(pickNext([], -1, 'down')).toBe(-1);
  });
});

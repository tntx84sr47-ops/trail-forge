/**
 * G208: clamp haul dest to minimap rim for the bearing arrow.
 */
import { describe, it, expect } from 'vitest';
import { clampToMinimapEdge } from '../shared/pack-dest-guide.ts';

describe('G208 minimap haul edge', () => {
  it('keeps near points inside the disc', () => {
    const p = clampToMinimapEdge(90, 84, 84, 84, 70);
    expect(p.onEdge).toBe(false);
    expect(p.x).toBe(90);
    expect(p.y).toBe(84);
  });

  it('projects far points onto the rim toward the dest', () => {
    const p = clampToMinimapEdge(84 + 200, 84, 84, 84, 70);
    expect(p.onEdge).toBe(true);
    expect(p.x).toBeCloseTo(84 + 70, 5);
    expect(p.y).toBeCloseTo(84, 5);
  });
});

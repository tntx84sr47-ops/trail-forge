import { describe, expect, it } from 'vitest';
import { minimapEdgeMark } from '../shared/world/minimap-edge.ts';

/** W54 (S-6ac8d5e): the tamed horse on the heading-up minimap edge when it is out of range. */
describe('W54 minimap edge mark', () => {
  const at = (tx: number, tz: number, yaw: number) => minimapEdgeMark(tx, tz, 0, 0, yaw, 180, 100, 100, 80);

  it('inside the range → null (the normal dot); beyond it → on the edge circle', () => {
    expect(at(0, 179, 0)).toBeNull();
    const m = at(0, 300, 0)!;
    expect(Math.hypot(m.x - 100, m.y - 100)).toBeCloseTo(80);
    expect(m.dist).toBeCloseTo(300);
  });

  it('follows the hud basis: ahead → top, screen-right = (−cos yaw, sin yaw) → right', () => {
    const ahead = at(0, 300, 0)!; // yaw 0: forward is +z
    expect(ahead.x).toBeCloseTo(100);
    expect(ahead.y).toBeCloseTo(20);
    const right = at(-300, 0, 0)!;
    expect(right.x).toBeCloseTo(180);
    expect(right.y).toBeCloseTo(100);
    const behind = at(0, -300, 0)!;
    expect(behind.y).toBeCloseTo(180);
    // turned to face +x (yaw π/2): a horse at +x is ahead → top
    const turned = at(300, 0, Math.PI / 2)!;
    expect(turned.x).toBeCloseTo(100);
    expect(turned.y).toBeCloseTo(20);
  });
});

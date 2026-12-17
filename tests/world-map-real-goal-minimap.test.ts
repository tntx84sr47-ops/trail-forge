/** WORLD MAP-REAL-36 — the quest goal's trail route on the HUD minimap: progress along a way, re-plan rules, ink. */
import { describe, expect, it } from 'vitest';
import { CART_INK, drawMinimapWay, goalLabel, GOAL_INK, GOAL_NEAR, OFF_WAY, updateGoalWay, wayProgress, type GoalWay } from '../client/src/ui/panels/map-way.ts';

const L = [{ x: 0, z: 0 }, { x: 0, z: 100 }, { x: 50, z: 100 }];

describe('MAP-REAL-36 goal route on the minimap', () => {
  it('wayProgress: distance to the line and the metres still ahead', () => {
    expect(wayProgress(L, { x: 0, z: 0 })).toEqual({ off: 0, left: 150 });
    expect(wayProgress(L, { x: 5, z: 40 }).off).toBeCloseTo(5);
    expect(wayProgress(L, { x: 5, z: 40 }).left).toBeCloseTo(110);
    expect(wayProgress(L, { x: 20, z: 110 })).toEqual({ off: 10, left: 30 });
    expect(wayProgress(L, { x: 60, z: 100 })).toEqual({ off: 10, left: 0 });
    expect(wayProgress([{ x: 3, z: 4 }], { x: 0, z: 0 })).toEqual({ off: 5, left: 0 });
  });
  it('plans once, keeps the route while you follow it, re-plans off it or for a new goal, drops it at the goal', () => {
    const way: GoalWay = { pts: null, gx: 0, gz: 0, px: 0, pz: 0 };
    let calls = 0;
    const route = (a: { x: number; z: number }, b: { x: number; z: number }) => { calls++; return [a, { x: a.x, z: b.z }, b]; };
    const goal = { x: 50, z: 100 };
    expect(updateGoalWay(way, { x: 0, z: 0 }, goal, route)).toBe(true);
    for (const z of [10, 30, 60, 90]) expect(updateGoalWay(way, { x: 2, z }, goal, route)).toBe(false); // walking it
    expect(updateGoalWay(way, { x: OFF_WAY + 5, z: 50 }, goal, route)).toBe(true); // wandered off
    expect(updateGoalWay(way, { x: OFF_WAY + 5, z: 50 }, { x: -40, z: 0 }, route)).toBe(true); // the next quest step
    expect(calls).toBe(3);
    expect(updateGoalWay(way, { x: -40 + GOAL_NEAR - 1, z: 0 }, { x: -40, z: 0 }, route)).toBe(false);
    expect(way.pts).toBeNull(); // at the goal
    expect(updateGoalWay(way, { x: 0, z: 0 }, null, route)).toBe(false);
    expect(way.pts).toBeNull();
  });
  it('gold ink for the goal, blue for the cart', () => {
    const strokes: string[] = [];
    const ctx: Record<string, unknown> = { lineWidth: 1, lineCap: '', lineJoin: '' };
    for (const m of ['save', 'restore', 'beginPath', 'arc', 'clip', 'setLineDash', 'moveTo', 'lineTo']) ctx[m] = () => {};
    ctx.stroke = () => strokes.push(ctx.strokeStyle as string);
    const sp = [{ x: 100, y: 100 }, { x: 100, y: 60 }];
    expect(drawMinimapWay(ctx as unknown as CanvasRenderingContext2D, sp, 200, GOAL_INK)).toBe(2);
    expect(drawMinimapWay(ctx as unknown as CanvasRenderingContext2D, sp, 200)).toBe(2);
    expect(strokes).toEqual([GOAL_INK.under, GOAL_INK.over, CART_INK.under, CART_INK.over]);
  });
  it('MAP-REAL-37: the big map goal label gives the metres still ahead by trail (toddler: icon + word)', () => {
    expect(goalLabel('📜', false, 418)).toBe('📜 Goal · 420 m');
    expect(goalLabel('📜', true, 1234)).toBe('📜 Цель · 1230 м');
    expect(goalLabel('⭐', false, 12)).toBe('⭐ Goal'); // nearly there
    expect(goalLabel('⭐', false, undefined)).toBe('⭐ Goal'); // no route (v1 map)
    expect(goalLabel('⭐', true, 500, true)).toBe('⭐ Цель'); // toddler
  });
  it('MAP-REAL-37: the plan records how long it took (the big map shows it)', () => {
    const way: GoalWay = { pts: null, gx: 0, gz: 0, px: 0, pz: 0 };
    updateGoalWay(way, { x: 0, z: 0 }, { x: 100, z: 0 }, (a, b) => [a, b]);
    expect(way.ms).toBeGreaterThanOrEqual(0);
  });
});

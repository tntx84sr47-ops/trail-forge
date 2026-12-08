import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { toolBroken } from '../shared/tool-broken.ts';

describe('LEAD S-98c591f toolBroken', () => {
  it('starting axe at 0 durability is broken, at 40 not; a crafted axe in hand decides by its own wear; no tool = not broken', () => {
    const g = createGame({ seed: 3 });
    const s = g.state;
    s.toolDurability = { ...(s.toolDurability ?? {}), axe: 40 } as never;
    expect(toolBroken(s, 'axe')).toBe(false);
    (s.toolDurability as Record<string, number>).axe = 0;
    expect(toolBroken(s, 'axe')).toBe(true);
    s.inventory.push({ id: 'axe', qty: 1, uid: 'u1', eq: 1, dur: 12 } as never);
    expect(toolBroken(s, 'axe')).toBe(false);
    (s.inventory.find((r) => r.uid === 'u1') as { dur: number }).dur = 0;
    expect(toolBroken(s, 'axe')).toBe(true);
    expect(toolBroken(s, null)).toBe(false);
    expect(toolBroken(s, 'net')).toBe(false);
  });
});

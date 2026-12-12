/**
 * ITEMS I-H7: guard for the I-H5 / I-H6 bug class. In a room every member ticks on the SAME GameState object (create-game
 * withPlayer swaps the member's slice in and sets activeId), so a module-level runtime keyed on the world state is shared by
 * all members. That is right for host-only or world-scoped work and wrong for anything about "this player" (I-H5: the items
 * upkeep timer and distance ridden; I-H6: the broken-tool toast). Every such map in shared/** is listed here with why it is
 * fine; a new one fails this test until its author adds it with a reason (or keys it per member, e.g. Map<activeId, …>).
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(__dirname, '..');
const REVIEWED: Record<string, string> = {
  'shared/repair.ts#riding': 'per member: Map<activeId, Ride> inside (I-H5)',
  'shared/repair.ts#brokeToastAt': 'per member: Map<activeId, time> inside (I-H6)',
  'shared/world/horse-trust.ts#last': 'host only: tickHorseTrust runs under isHost in create-game',
  'shared/world/collapse-rules.ts#floatingTold': "world-scoped: which of the world's buildings were already told about",
};

function files(dir: string): string[] {
  const out: string[] = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) out.push(...files(p));
    else if (n.endsWith('.ts') && !n.endsWith('.d.ts')) out.push(p);
  }
  return out;
}

function found(): string[] {
  const re = /^\s*(?:export\s+)?(?:const|let)\s+(\w+)\s*(?::[^=]+)?=\s*new\s+(?:WeakMap|Map)\s*<\s*GameState\b/gm;
  const out: string[] = [];
  for (const f of files(join(ROOT, 'shared'))) {
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(re)) out.push(`${relative(ROOT, f).replace(/\\/g, '/')}#${m[1]}`);
  }
  return out.sort();
}

describe('I-H7: module-level runtimes keyed on the shared world state', () => {
  it('every one is reviewed (host-only, world-scoped or per member inside)', () => {
    const now = found();
    const unknown = now.filter((k) => !(k in REVIEWED));
    expect(unknown, 'new module-level map keyed on GameState: in a room all members share it — key it per member (activeId) or add it to REVIEWED with the reason').toEqual([]);
  });

  it('the reviewed list has no stale entries (the scan still sees each one)', () => {
    const now = new Set(found());
    expect(Object.keys(REVIEWED).filter((k) => !now.has(k))).toEqual([]);
  });

  it('the two per-member ones really key by activeId', () => {
    const src = readFileSync(join(ROOT, 'shared/repair.ts'), 'utf8');
    expect(src).toMatch(/riding = new WeakMap<GameState, Map<string, Ride>>/);
    expect(src).toMatch(/brokeToastAt = new WeakMap<GameState, Map<string, number>>/);
    expect(src).toMatch(/members\.get\(who\)/);
    expect(src).toMatch(/told\.get\(state\.activeId/);
  });
});

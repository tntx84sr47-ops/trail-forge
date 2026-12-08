// S-f599e7d: where the sling comes from, from the real recipe (client/src/combat/sling-where.ts); K18 chip style guard.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createGame } from '../shared/index.ts';
import { slingWhereLine, SlingWhere, hasSling } from '../client/src/combat/sling-where.ts';

const NAMES: Record<string, string> = { 'item.rope': 'Rope', 'item.leather': 'Leather', 'station.workbench': 'workbench' };
const t = (k: string) => NAMES[k] ?? k;

describe('S-f599e7d sling: where it comes from', () => {
  it('the line is built from data/recipes.json (workbench, rope + leather)', () => {
    expect(slingWhereLine(false, t)).toBe('No sling? Make one at the workbench: Rope + Leather');
    expect(slingWhereLine(true, t)).toMatch(/^Нет пращи\? Её делают: workbench — Rope \+ Leather$/);
  });

  it('said once per device, never to a player who already has a sling', () => {
    const store: Record<string, string> = {};
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => (store[k] = v) };
    const st = createGame({ seed: 5 }).state;
    st.inventory = st.inventory.filter((r) => r.id !== 'sling');
    st.hotbar = st.hotbar.map((h) => (h === 'sling' ? null : h)) as never;
    expect(hasSling(st)).toBe(false);
    const said: string[] = [];
    const w = new SlingWhere();
    expect(w.maybe(st, false, t, (s) => said.push(s))).not.toBeNull();
    expect(w.maybe(st, false, t, (s) => said.push(s))).toBeNull();
    expect(new SlingWhere().maybe(st, false, t, (s) => said.push(s))).toBeNull();
    expect(said).toHaveLength(1);
    delete store['tf.b1.slingWhere'];
    st.inventory.push({ id: 'sling', qty: 1 } as never);
    expect(new SlingWhere().maybe(st, false, t, (s) => said.push(s))).toBeNull();
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it('K18 regression guard: no style property hides behind a // comment on the chips\' font line', () => {
    for (const f of ['client/src/combat/weapon-chip.ts', 'client/src/combat/poise-chip.ts']) {
      for (const line of readFileSync(f, 'utf8').split('\n').filter((l) => l.includes('font:'))) {
        const c = line.indexOf('//');
        if (c >= 0) expect(line.slice(c), `${f}: ${line.trim()}`).not.toMatch(/\w+: '/);
      }
    }
  });
});

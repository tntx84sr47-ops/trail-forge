// S-bec0ae1: a parent resets the one-time combat hints (client/src/combat/hint-reset.ts) — device keys cleared and the
// live hint objects say their line again in this session.
import { describe, it, expect } from 'vitest';
import { ONE_TIME_HINT_KEYS, hintEpoch, resetCombatHints } from '../client/src/combat/hint-reset.ts';
import { HOLD_SEC, MAX_TIPS, TIP_KEY, TurnTip, type TipMob } from '../client/src/combat/turn-tip.ts';
import en from '../client/src/i18n/en.json';
import ru from '../client/src/i18n/ru.json';
import { readFileSync } from 'node:fs';

const scene: TipMob[] = [
  { id: 'touched_wolf', mode: 'telegraph', target: 'p1' },
  { id: 'touched_wolf', mode: 'approach', target: 'p1', wt: 1 },
];
const run = (tip: TurnTip, sec: number) => {
  const said: string[] = [];
  for (let t = 0; t < sec; t += 0.1) tip.tick(scene, 'p1', true, true, 0.1, (s) => said.push(s), false);
  return said;
};

describe('S-bec0ae1 parent reset of one-time hints', () => {
  it('clears every one-time hint key and bumps the epoch', () => {
    const mem = new Map(ONE_TIME_HINT_KEYS.map((k) => [k, '1']));
    mem.set('tf.other', 'x');
    const n0 = hintEpoch.n;
    expect(resetCombatHints({ removeItem: (k) => void mem.delete(k) })).toBe(ONE_TIME_HINT_KEYS.length);
    expect([...mem.keys()]).toEqual(['tf.other']);
    expect(hintEpoch.n).toBe(n0 + 1);
    expect(ONE_TIME_HINT_KEYS).toContain(TIP_KEY);
    expect(ONE_TIME_HINT_KEYS).toEqual(expect.arrayContaining(['tf.b1.firstFightHint', 'tf.b1.amberHint', 'tf.b1.slingWhere']));
  });

  it('blocked storage never throws; the epoch still resets', () => {
    const n0 = hintEpoch.n;
    expect(resetCombatHints({ removeItem: () => { throw new Error('blocked'); } })).toBe(0);
    expect(resetCombatHints(null)).toBe(ONE_TIME_HINT_KEYS.length);
    expect(hintEpoch.n).toBe(n0 + 2);
  });

  it('a live take-turns tip at its cap speaks again after the reset (no reload)', () => {
    const mem = new Map<string, string>([[TIP_KEY, String(MAX_TIPS)]]);
    const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    const tip = new TurnTip(store);
    expect(run(tip, 30)).toEqual([]);
    resetCombatHints({ removeItem: (k) => void mem.delete(k) });
    expect(run(tip, HOLD_SEC + 1)).toHaveLength(1);
  });

  it('the amber, sling and first-fight hint objects check the epoch; the parent panel has the button (RU / EN)', () => {
    for (const f of ['aim-calm', 'sling-where', 'weapon-chip', 'turn-tip']) {
      expect(readFileSync(`client/src/combat/${f}.ts`, 'utf8'), f).toMatch(/this\.epoch !== hintEpoch\.n/);
    }
    const hud = readFileSync('client/src/ui/hud.ts', 'utf8');
    expect(hud).toMatch(/data-p="hints"/);
    expect(hud).toMatch(/resetCombatHints\(\)/);
    for (const d of [en, ru] as Record<string, string>[]) {
      expect(d['parent.reset_hints']).toBeTruthy();
      expect(d['parent.hints_reset']).toContain('{n}');
    }
    expect((ru as Record<string, string>)['parent.reset_hints']).toMatch(/[а-я]/);
  });
});

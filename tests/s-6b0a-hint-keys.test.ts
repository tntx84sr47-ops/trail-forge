// S-6b0a502: one list of one-time hint keys — hint-scope HINT_KEYS; the parent reset (hint-reset) derives from it.
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { HINT_KEYS } from '../client/src/start/hint-scope.ts';
import { NOT_COMBAT_HINTS, ONE_TIME_HINT_KEYS } from '../client/src/combat/hint-reset.ts';

/** COMBAT device keys that are records, not one-time hints (per-boss last try times, S-8b2a). */
const NOT_HINTS = ['tf.b1.lastTry'];

describe('S-6b0a502 one hint-key list', () => {
  it('the reset clears every per-person hint key except cutscenes, and the same six combat keys as before', () => {
    expect(ONE_TIME_HINT_KEYS).toEqual(HINT_KEYS.filter((k) => !NOT_COMBAT_HINTS.includes(k)));
    for (const k of ['tf.b1.firstFightHint', 'tf.b1.amberHint', 'tf.b1.slingWhere', 'tf.tip.turn.n', 'tf.b1.duskHint.n', 'tf.b1.boldZones']) expect(ONE_TIME_HINT_KEYS).toContain(k);
    expect(ONE_TIME_HINT_KEYS).not.toContain('tf.cutscenes.seen');
  });

  it('every tf.b1.* / tf.tip.* key a COMBAT module stores is in HINT_KEYS (or listed as not a hint)', () => {
    const dir = 'client/src/combat';
    const keys = new Set<string>();
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.ts')) continue;
      for (const m of readFileSync(`${dir}/${f}`, 'utf8').matchAll(/'(tf\.(?:b1|tip)\.[A-Za-z0-9_.]+)'/g)) keys.add(m[1]);
    }
    expect(keys.size).toBeGreaterThanOrEqual(6);
    const missing = [...keys].filter((k) => !HINT_KEYS.includes(k) && !NOT_HINTS.includes(k));
    expect(missing).toEqual([]);
  });
});

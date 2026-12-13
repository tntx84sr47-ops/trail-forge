/**
 * ITEMS audits (queue "Audit tasks"):
 * A — every user-visible string of the ITEMS panels and every toast the ITEMS modules emit exists in RU and EN; EN has no
 *     Cyrillic, RU is really Russian; dynamic key families are listed here, so a new `prefix.${x}` pattern fails until covered;
 *     no hard-coded English text between tags or in title / aria-label / placeholder attributes.
 * B — per-frame change checks (open bag, items overlays, market) use the allocation-free hash in items-sig.ts instead of
 *     JSON.stringify; the hash reacts to every shown field and is much faster than the old string signature.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import en from '../client/src/i18n/en.json';
import ru from '../client/src/i18n/ru.json';
import { HASH0, hashInto, hashRows } from '../client/src/ui/panels/items-sig.ts';
import { SIDEGRADES } from '../shared/quality.ts';
import { PROFESSIONS } from '../shared/professions.ts';
import { CROP_GRADES } from '../shared/crops.ts';

const EN = en as Record<string, string>;
const RU = ru as Record<string, string>;
const PANELS = [
  ...readdirSync('client/src/ui/panels').filter((f) => /^(items-|repair-)/.test(f) && f.endsWith('.ts')).map((f) => `client/src/ui/panels/${f}`),
  'client/src/ui/e1-ui.ts',
];
const MODULES = [
  ...'repair resale sidegrade crops professions loot earthworks-bill market orderbook production contracts freight economy container inventory quality craft gather weight skills invariants progression'
    .split(' ')
    .map((f) => `shared/${f}.ts`),
  ...readdirSync('shared/migrate').filter((f) => f.startsWith('items-')).map((f) => `shared/migrate/${f}`),
];
const src = (f: string) => readFileSync(f, 'utf8');
const PREFIX = '(?:toast|items|prof|load|hud|grade|market|e1|ex|mk|wo|fr|order|job|cart|repair|skills|item|trade|prod|fam|parcel|pack|weight|craft|ui|inv|station|slot)';
/** String literals with a key-like prefix that are state paths, not i18n keys. */
const NOT_KEYS = new Set(['fr.jobs', 'market.fr', 'market.wo', 'prod.jobs', 'wo.box', 'wo.orders']);
const ITEM_IDS = Object.keys((JSON.parse(readFileSync('data/items.json', 'utf8')) as { items: object }).items);
/** Every dynamic key family in the scanned files → the full list of keys it can produce. */
const DYNAMIC: Record<string, string[]> = {
  'item.': ITEM_IDS.map((id) => `item.${id}`),
  'grade.': [0, 1, 2, 3, 4].map((g) => `grade.${g}`),
  'items.crop.': [0, 1, 2].map((g) => `items.crop.${g}`),
  'items.fx.': ['speed', 'move', 'carry', 'dur', 'stamina'].map((k) => `items.fx.${k}`),
  'items.sg.': [...SIDEGRADES, 'plain'].map((k) => `items.sg.${k}`),
  'items.where.': [],
  'load.': ['light', 'heavy', 'over'].map((k) => `load.${k}`),
  'prof.': PROFESSIONS.map((p) => `prof.${p}`),
  'prof.title.': ['novice', 'apprentice', 'journeyman', 'expert', 'master', 'grandmaster'].map((k) => `prof.title.${k}`),
  'prof.fx.': ['smith', 'tailor', 'gather'].map((k) => `prof.fx.${k}`),
  'market.': [],
  'toast.crop_': CROP_GRADES.map((g) => `toast.crop_${g}`),
  'toast.boss_gear_': [0, 1, 2, 3].map((g) => `toast.boss_gear_${g}`),
  'toast.fert_': ['far', 'ready', 'done', 'ok'].map((k) => `toast.fert_${k}`),
  'toast.prof_up_': PROFESSIONS.map((p) => `toast.prof_up_${p}`),
  'toast.refit_': [...SIDEGRADES, 'plain', 'bench', 'same'].map((k) => `toast.refit_${k}`),
};
const CYR = /[А-Яа-яЁё]/;

function scan() {
  const fixed = new Set<string>();
  const dyn = new Set<string>();
  for (const f of [...PANELS, ...MODULES]) {
    const s = src(f);
    for (const m of s.matchAll(new RegExp(`['"\`](${PREFIX}\\.[A-Za-z0-9_.]+)['"\`]`, 'g'))) if (!NOT_KEYS.has(m[1]!) && !m[1]!.endsWith('.')) fixed.add(m[1]!);
    for (const m of s.matchAll(new RegExp(`\`(${PREFIX}\\.[A-Za-z0-9_.]*)\\$\\{`, 'g'))) dyn.add(m[1]!);
    for (const m of s.matchAll(new RegExp(`['"](${PREFIX}\\.[A-Za-z0-9_.]*)['"]\\s*\\+`, 'g'))) dyn.add(m[1]!);
  }
  return { fixed, dyn };
}

describe('Audit A — RU/EN strings of the ITEMS panels and toasts', () => {
  const { fixed, dyn } = scan();
  it('every fixed key used in the ITEMS panels / modules exists in EN and RU', () => {
    expect(fixed.size).toBeGreaterThan(150);
    const missing = [...fixed].filter((k) => !(k in EN) || !(k in RU)).sort();
    expect(missing).toEqual([]);
  });
  it('every dynamic key family is listed here, and every key it can produce exists in EN and RU', () => {
    expect([...dyn].filter((p) => !(p in DYNAMIC)).sort()).toEqual([]);
    const keys = Object.values(DYNAMIC).flat();
    // items.sg.<id>.<sg> overrides are optional; item names exist for every item id
    expect(keys.filter((k) => !(k in EN) || !(k in RU)).sort()).toEqual([]);
  });
  it('EN has no Cyrillic, RU is Russian (Cyrillic letters, or only numbers / symbols / placeholders)', () => {
    const all = new Set([...fixed, ...Object.values(DYNAMIC).flat()]);
    for (const k of [...all]) if (k.startsWith('toast.') && `${k}.kid` in EN) all.add(`${k}.kid`);
    const badEn = [...all].filter((k) => CYR.test(EN[k] ?? ''));
    const badRu = [...all].filter((k) => {
      // the same accepted abbreviations as tests/ru-latin-gate.test.ts (HP, OK, …)
      const v = (RU[k] ?? '').replace(/\{[a-z]+\}/g, '').replace(/\b(?:PIN|HP|OK|FPS|PvP|III|II|IV)\b/g, '');
      return /[A-Za-z]{2,}/.test(v) && !CYR.test(v);
    });
    expect(badEn).toEqual([]);
    expect(badRu).toEqual([]);
  });
  it('no hard-coded English text between tags or in title / aria-label / placeholder of the ITEMS panels', () => {
    const hits: string[] = [];
    for (const f of PANELS) {
      const s = src(f);
      for (const m of s.matchAll(/(?:title|aria-label|placeholder)="([A-Za-z][^"$]*)"/g)) hits.push(`${f}: ${m[0]}`);
      for (const m of s.matchAll(/>([^<>`${}=]*[A-Za-z]{3,}[^<>`${}=]*)</g)) if (!/[&|(]|\b(?:r|n|q|kinds)\b/.test(m[1]!)) hits.push(`${f}: ${m[1]}`);
    }
    expect(hits).toEqual([]);
  });
});

describe('Audit B — per-frame signatures without allocations', () => {
  const bag = () =>
    Array.from({ length: 40 }, (_, i) => ({ id: i % 3 ? 'wood' : 'axe', qty: 1 + i, ...(i % 3 ? {} : { g: i % 5, dur: 50 + i * 0.5, uid: `i${i}` }) }));
  it('the hash is stable for equal data and changes with every shown field', () => {
    const a = bag();
    const h = hashRows(HASH0, a);
    expect(hashRows(HASH0, bag())).toBe(h);
    const variants: ((r: (typeof a)[number] & Record<string, unknown>) => void)[] = [
      (r) => (r.qty += 1),
      (r) => (r.id = 'pick'),
      (r) => (r.g = 4),
      (r) => (r.dur = 49.75),
      (r) => (r.uid = 'i999'),
      (r) => (r.sg = 'swift'),
      (r) => (r.eq = 1),
    ];
    for (const v of variants) {
      const b = bag();
      v(b[0] as never);
      expect(hashRows(HASH0, b)).not.toBe(h);
    }
    expect(hashRows(HASH0, a.slice(1))).not.toBe(h);
    expect(hashInto(HASH0, { a: 1, b: [1, 'x', null] })).toBe(hashInto(HASH0, { a: 1, b: [1, 'x', null] }));
    expect(hashInto(HASH0, { a: 1 })).not.toBe(hashInto(HASH0, { a: 2 }));
    expect(hashInto(HASH0, 0.5)).not.toBe(hashInto(HASH0, 0.75));
    expect(hashInto(HASH0, undefined)).not.toBe(hashInto(HASH0, null));
  });
  it('profile: the per-frame check of a 40-row bag stays in the old JSON signature\'s class (and builds no strings or arrays)', () => {
    const a = bag();
    const eq = { feet: { g: 2, dur: 80, uid: 'i1' } };
    const old = () => JSON.stringify([a.map((r) => [r.id, r.qty, (r as { g?: number }).g, (r as { dur?: number }).dur, (r as { uid?: string }).uid]), eq]);
    const now = () => hashInto(hashRows(HASH0, a), eq);
    const time = (f: () => unknown) => {
      for (let i = 0; i < 2000; i++) f();
      const t0 = performance.now();
      for (let i = 0; i < 20000; i++) f();
      return (performance.now() - t0) / 20000;
    };
    // I-H12: interleave the runs so a busy runner slows both sides alike, take the best of 5.
    let tOld = Infinity, tNew = Infinity;
    for (let k = 0; k < 5; k++) { tOld = Math.min(tOld, time(old)); tNew = Math.min(tNew, time(now)); }
    console.log(`[audit B] bag signature per frame: JSON ${(tOld * 1000).toFixed(2)} µs → hash ${(tNew * 1000).toFixed(2)} µs`);
    // The hash is ~1.6× faster when the machine is quiet; a strict «faster» was one noisy sample away from a red Nightly
    // (LIVEOPS shuffle sweep, seed 8675309: 3.41 vs 3.34 µs). Fail only on a real regression: twice as slow as JSON.
    expect(tNew).toBeLessThan(tOld * 2);
  });
  it('no JSON.stringify left in the per-frame paths of the ITEMS panels', () => {
    for (const f of ['client/src/ui/panels/items-ui.ts', 'client/src/ui/panels/items-weight.ts']) expect(src(f).includes('JSON.stringify'), f).toBe(false);
    const e1 = src('client/src/ui/e1-ui.ts');
    const body = e1.slice(e1.indexOf('export function e1Signature'), e1.indexOf('\n}', e1.indexOf('export function e1Signature')));
    expect(body.includes('JSON.stringify')).toBe(false);
    expect(body.includes('hashInto')).toBe(true);
  });
});

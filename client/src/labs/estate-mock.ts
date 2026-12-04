/**
 * G07 lab authority: 30 fixture properties standing in for the lead's read model. localStorage keeps access changes so two tabs
 * are two clients. The visibility and the rights check are the real shared/rights.ts, applied here the way the server would.
 * Imported by the lab only (a vitest test forbids any other import).
 */
import { can } from '../../../shared/rights.ts';
import type { GameState } from '../../../shared/types.ts';
import type { EsAccessReq, EsAccessResult, EsName, EsProperty, EsState, EsViewer, EstateSource } from '../estate/dto.ts';
import { isVisible } from '../estate/derive.ts';

const KEY = 'tf-g07-lab-v1';
const DONE = 'tf-g07-lab-v1-done';

const R = {
  lake: { ru: 'Озёрный берег', en: 'Lakeside' },
  pier: { ru: 'Северный причал', en: 'North Pier' },
  ridge: { ru: 'Каменистый гребень', en: 'Stony Ridge' },
  forest: { ru: 'Старый лес', en: 'Old Forest' },
} satisfies Record<string, EsName>;

export const VIEWERS: Record<string, EsViewer> = {
  A: { id: 'A', name: 'Anna', host: true, profile: 'adult', x: 12, z: -8 },
  B: { id: 'B', name: 'Boris', host: false, profile: 'adult', x: 12, z: -8 },
  C: { id: 'C', name: 'Kai', host: false, profile: 'child', x: 12, z: -8 },
  G: { id: 'G', name: 'Guest', host: false, profile: 'guest', x: 12, z: -8 },
};
const OWNERS: Record<string, EsName> = { A: { ru: 'Анна', en: 'Anna' }, B: { ru: 'Борис', en: 'Boris' }, C: { ru: 'Кай', en: 'Kai' }, V: { ru: 'Деревня', en: 'Village' } };

type Ex = Partial<EsProperty>;
const P = (id: string, kind: EsProperty['kind'], type: string, ru: string, en: string, region: EsName, x: number, z: number, owner: string | undefined, access: EsProperty['access'], ex: Ex = {}): EsProperty => ({
  id, kind, type, name: { ru, en }, region, x, z, ...(owner ? { owner } : {}), access, status: 'ok', revision: 1, ...ex,
});

const seed = (): EsProperty[] => [
  P('plot-home', 'land', 'plot', 'Участок у дома', 'Home plot', R.lake, 0, 0, 'A', 'family'),
  P('plot-field', 'land', 'plot', 'Поле у ручья', 'Field by the stream', R.lake, 60, 35, 'A', 'family'),
  P('plot-ridge', 'land', 'plot', 'Участок на гребне', 'Ridge plot', R.ridge, -210, -140, 'B', 'personal'),
  P('plot-pier', 'land', 'plot', 'Участок у причала', 'Pier plot', R.pier, 150, -260, 'B', 'family'),
  P('plot-forest', 'land', 'plot', 'Лесная делянка', 'Forest clearing', R.forest, -320, 180, 'A', 'personal'),
  P('plot-kai', 'land', 'plot', 'Участок Кая', "Kai's plot", R.lake, -40, 55, 'C', 'family'),
  P('house-main', 'building', 'house', 'Главный дом', 'Main house', R.lake, 4, 6, 'A', 'family', { hp: 1, workers: { assigned: 2, capacity: 4, names: ['Maria', 'Tom'] } }),
  P('house-boris', 'building', 'house', 'Дом Бориса', "Boris's house", R.pier, 140, -250, 'B', 'family', { status: 'damaged', hp: 0.45, statusNote: { ru: 'Крыша повреждена', en: 'Roof damaged' } }),
  P('cabin-ridge', 'building', 'house', 'Хижина на гребне', 'Ridge cabin', R.ridge, -205, -150, 'B', 'personal', { hp: 0.9 }),
  P('tower-lake', 'building', 'tower', 'Дозорная башня у озера', 'Lakeside watchtower', R.lake, 85, -40, 'A', 'public', { hp: 0.8 }),
  P('hall', 'building', 'hall', 'Зал деревни', 'Village hall', R.lake, -15, -60, undefined, 'public', { landmark: true, hp: 1 }),
  P('gate-north', 'building', 'gate', 'Северные ворота', 'North gate', R.lake, 20, -110, 'A', 'family', { status: 'building', progress: 0.6, stage: { ru: 'Стены', en: 'Walls' }, hp: 0.6 }),
  P('mill', 'building', 'mill', 'Мельница на ручье', 'Stream mill', R.lake, 70, 40, 'A', 'family', { status: 'idle', workers: { assigned: 0, capacity: 2 }, statusNote: { ru: 'Нет работников', en: 'No workers assigned' } }),
  P('shed-kai', 'building', 'shed', 'Сарай Кая', "Kai's shed", R.lake, -38, 52, 'C', 'family', { hp: 1 }),
  P('bench-home', 'workshop', 'workbench', 'Верстак', 'Workbench', R.lake, 6, 2, 'A', 'family', { hp: 1, workers: { assigned: 1, capacity: 1, names: ['Anna'] } }),
  P('forge', 'workshop', 'forge', 'Кузница', 'Forge', R.lake, 30, 12, 'A', 'family', { status: 'blocked', statusNote: { ru: 'Не хватает камня: нужно 12', en: 'Missing stone: 12 needed' }, workers: { assigned: 1, capacity: 2, names: ['Pavel'] } }),
  P('carpenter', 'workshop', 'carpenter', 'Столярная мастерская Бориса и Жаклин', "Boris and Jacqueline's carpentry workshop", R.pier, 160, -240, 'B', 'family', { status: 'idle', workers: { assigned: 0, capacity: 1 }, statusNote: { ru: 'Нет работников', en: 'No workers assigned' } }),
  P('bakery', 'workshop', 'bakery', 'Пекарня', 'Bakery', R.lake, -22, -48, 'A', 'public', { hp: 1, workers: { assigned: 1, capacity: 1, names: ['Rosa'] } }),
  P('smokehouse', 'workshop', 'smokehouse', 'Коптильня', 'Smokehouse', R.ridge, -200, -135, 'B', 'personal', { hp: 0.95 }),
  P('loom', 'workshop', 'loom', 'Ткацкий станок', 'Loom', R.lake, 10, 20, 'A', 'family', { status: 'damaged', hp: 0.5, statusNote: { ru: 'Нужен ремонт', en: 'Needs repair' } }),
  P('crate-home', 'storage', 'crate', 'Общий ящик у дома', 'Shared crate by the house', R.lake, 8, -2, 'A', 'family', { storage: { rowsUsed: 11, rowsCap: 12, kg: 2286 } }),
  P('wh-home', 'storage', 'warehouse', 'Склад Анны', "Anna's warehouse", R.lake, -14, 24, 'A', 'family', { storage: { rowsUsed: 9, rowsCap: 40, kg: 11614 } }),
  P('crate-field', 'storage', 'crate', 'Ящик для сдачи у поля', 'Drop crate by the field', R.lake, 58, 30, 'A', 'public', { storage: { rowsUsed: 3, rowsCap: 12, kg: 90 } }),
  P('wh-pier', 'storage', 'warehouse', 'Склад на причале', 'Pier warehouse', R.pier, 148, -255, 'B', 'family', { storage: { rowsUsed: 22, rowsCap: 40, kg: 18040 } }),
  P('crate-boris', 'storage', 'crate', 'Личный ящик Бориса', "Boris's private crate", R.pier, 152, -246, 'B', 'personal', { storage: { rowsUsed: 5, rowsCap: 12, kg: 140 } }),
  P('crate-kai', 'storage', 'crate', 'Ящик Кая', "Kai's crate", R.lake, -36, 50, 'C', 'family', { storage: { rowsUsed: 2, rowsCap: 12, kg: 12 } }),
  P('cart-1', 'transport', 'cart', 'Грузовая тележка', 'Hand cart', R.lake, 14, -4, 'A', 'family', { transport: { loadPct: 0.4, capacityKg: 300, parked: true } }),
  P('horse-gray', 'transport', 'horse', 'Серая лошадь', 'Gray horse', R.lake, 40, 8, 'A', 'family', { transport: { loadPct: 0, capacityKg: 120, parked: true }, hp: 1 }),
  P('boat-1', 'transport', 'boat', 'Лодка у причала', 'Pier boat', R.pier, 155, -262, 'B', 'family', { transport: { loadPct: 0.15, capacityKg: 500, parked: true }, hp: 0.85 }),
  P('boat-old', 'transport', 'boat', 'Старая лодка', 'Old boat', R.lake, 96, 70, 'A', 'personal', { status: 'damaged', hp: 0.3, transport: { loadPct: 0, capacityKg: 200, parked: true }, statusNote: { ru: 'Течь', en: 'Leaking' } }),
];

export interface EstateMock extends EstateSource {
  reset(): void;
  setViewer(id: string): void;
  setCount(n: number): void;
  dropNext(): void;
  raw(): EsProperty[];
  viewerId(): string;
}

export function createEstateMock(opts: { viewer?: string } = {}): EstateMock {
  let viewer = VIEWERS[opts.viewer ?? 'A'] ?? VIEWERS.A!;
  let dropNext = false;
  const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
  const load = (): { rev: number; props: EsProperty[] } => {
    try {
      const s = localStorage.getItem(KEY);
      if (s) return JSON.parse(s) as { rev: number; props: EsProperty[] };
    } catch { /* fresh fixture */ }
    const f = { rev: 1, props: seed() };
    localStorage.setItem(KEY, JSON.stringify(f));
    return f;
  };
  const save = (s: { rev: number; props: EsProperty[] }): void => localStorage.setItem(KEY, JSON.stringify(s));
  const fake = (v: EsViewer): GameState => ({ players: v.profile === 'guest' ? {} : { [v.id]: { host: v.host, profile: v.profile } } }) as unknown as GameState;
  const view = (s: { rev: number; props: EsProperty[] }): EsState => ({ revision: s.rev, viewer: clone(viewer), owners: clone(OWNERS), props: clone(s.props.filter((p) => isVisible(p, viewer))) });
  const seen = (): Record<string, EsAccessResult> => {
    try { return JSON.parse(localStorage.getItem(DONE) ?? '{}') as Record<string, EsAccessResult>; } catch { return {}; }
  };

  return {
    async read() {
      return view(load());
    },
    async setAccess(req: EsAccessReq): Promise<EsAccessResult> {
      const done = seen();
      const key = `${viewer.id}|${req.requestId}`;
      let res: EsAccessResult;
      if (done[key]) {
        const r = done[key]!;
        res = r.ok ? { ...r, replay: true } : r;
      } else {
        const s = load();
        const p = s.props.find((x) => x.id === req.id);
        const fail = (reason: 'denied' | 'stale' | 'unknown'): EsAccessResult => ({ ok: false, reason, state: view(s) });
        if (!p || !isVisible(p, viewer)) res = fail('unknown');
        else if (p.revision !== req.revision) res = fail('stale');
        else if (!can(fake(viewer), viewer.id, 'setAccess', { owner: p.owner, access: p.access, landmark: p.landmark })) res = fail('denied');
        else {
          p.access = req.access;
          p.revision += 1;
          s.rev += 1;
          save(s);
          res = { ok: true, state: view(s) };
        }
        done[key] = res;
        const ks = Object.keys(done);
        for (const k of ks.slice(0, Math.max(0, ks.length - 20))) delete done[k];
        localStorage.setItem(DONE, JSON.stringify(done));
      }
      if (dropNext) {
        dropNext = false;
        throw new Error('lost reply');
      }
      return res;
    },
    reset() {
      localStorage.removeItem(DONE);
      save({ rev: 1, props: seed() });
    },
    setViewer(id) {
      viewer = VIEWERS[id] ?? viewer;
    },
    setCount(n) {
      const base = seed();
      const props = [...base];
      for (let i = base.length; i < n; i++) {
        const b = base[i % base.length]!;
        props.push({ ...clone(b), id: `${b.id}-x${i}`, name: { ru: `${b.name.ru} №${i}`, en: `${b.name.en} #${i}` }, x: b.x + (i % 17) * 9, z: b.z - (i % 13) * 7 });
      }
      save({ rev: load().rev + 1, props });
    },
    dropNext() {
      dropNext = true;
    },
    raw() {
      return clone(load().props);
    },
    viewerId: () => viewer.id,
  };
}

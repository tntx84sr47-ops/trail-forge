/** G07 pure derivations: visibility, rights (real shared/rights.ts), search/filter/sort, route hints, summary. No DOM. */
import { accessOf, can, type Act } from '../../../shared/rights.ts';
import type { GameState } from '../../../shared/types.ts';
import type { EsKind, EsName, EsProperty, EsState, EsStatus, EsViewer, Lang } from './dto.ts';

export const KINDS: readonly EsKind[] = ['land', 'building', 'workshop', 'storage', 'transport'];
export const KIND_NAME: Record<EsKind, EsName> = {
  land: { ru: 'Земля', en: 'Land' },
  building: { ru: 'Здания', en: 'Buildings' },
  workshop: { ru: 'Мастерские', en: 'Workshops' },
  storage: { ru: 'Склады', en: 'Storage' },
  transport: { ru: 'Транспорт', en: 'Transport' },
};
export const KIND_ICON: Record<EsKind, string> = { land: '🟩', building: '🏠', workshop: '⚒️', storage: '📦', transport: '🛶' };
export const STATUS_NAME: Record<EsStatus, EsName> = {
  ok: { ru: 'в порядке', en: 'fine' },
  building: { ru: 'строится', en: 'building' },
  damaged: { ru: 'повреждено', en: 'damaged' },
  idle: { ru: 'простаивает', en: 'idle' },
  blocked: { ru: 'остановлено', en: 'blocked' },
};
/** shape + text, never colour alone */
export const STATUS_MARK: Record<EsStatus, string> = { ok: '●', building: '◐', damaged: '▲', idle: '○', blocked: '■' };

export type Scope = 'all' | 'mine' | 'family' | 'public' | 'attention';
export type SortKey = 'near' | 'name' | 'status';
export interface Filter {
  q: string;
  kind: EsKind | 'all';
  scope: Scope;
  sort: SortKey;
}

export const fmtN = (n: number, lang: Lang): string => Math.round(n).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US').replace(/\u00a0/g, ' ');
export const fmtDist = (m: number, lang: Lang): string => (m < 1000 ? `${Math.round(m)} ${lang === 'ru' ? 'м' : 'm'}` : `${(m / 1000).toFixed(1).replace('.', lang === 'ru' ? ',' : '.')} ${lang === 'ru' ? 'км' : 'km'}`);

export const needsAttention = (p: EsProperty): boolean => p.status === 'damaged' || p.status === 'idle' || p.status === 'blocked';

function fakeState(v: EsViewer): GameState {
  const players = v.profile === 'guest' ? {} : { [v.id]: { host: v.host, profile: v.profile } };
  return { players } as unknown as GameState;
}
const target = (p: EsProperty) => ({ owner: p.owner, access: p.access, landmark: p.landmark });

/** Belt and braces: the source must not send what the viewer may not know about, and the panel drops it again if it does. */
export function isVisible(p: EsProperty, v: EsViewer): boolean {
  if (p.landmark) return true;
  const a = accessOf(target(p));
  if (a === 'personal') return !!p.owner && p.owner === v.id;
  if (a === 'family') return v.profile !== 'guest' || p.owner === v.id;
  return true;
}
export const visibleProps = (props: EsProperty[], v: EsViewer): EsProperty[] => props.filter((p) => isVisible(p, v));

export interface Perms {
  use: boolean;
  storeTake: boolean;
  repair: boolean;
  setAccess: boolean;
}
export function permsOf(p: EsProperty, v: EsViewer): Perms {
  const s = fakeState(v);
  const ok = (a: Act): boolean => can(s, v.id, a, target(p));
  return { use: ok('use'), storeTake: ok('store_take'), repair: ok('repair'), setAccess: ok('setAccess') };
}
export type Why = 'owner_only' | 'no_rights' | 'landmark' | 'none';
export function denyReason(p: EsProperty, v: EsViewer, act: keyof Perms): Why {
  if (permsOf(p, v)[act]) return 'none';
  if (p.landmark) return 'landmark';
  return act === 'setAccess' || accessOf(target(p)) === 'personal' ? 'owner_only' : 'no_rights';
}

export const scopeOf = (p: EsProperty, v: EsViewer): 'mine' | 'family' | 'public' => (p.owner === v.id ? 'mine' : p.landmark || accessOf(target(p)) === 'public' ? 'public' : 'family');

const norm = (s: string): string => s.toLocaleLowerCase().replace(/ё/g, 'е');
export function haystack(p: EsProperty, st: EsState): string {
  return norm([p.id, p.type, p.name.ru, p.name.en, p.region.ru, p.region.en, KIND_NAME[p.kind].ru, KIND_NAME[p.kind].en, p.owner ? (st.owners[p.owner]?.ru ?? '') + ' ' + (st.owners[p.owner]?.en ?? '') : ''].join(' '));
}
const statusRank: Record<EsStatus, number> = { blocked: 0, damaged: 1, idle: 2, building: 3, ok: 4 };
export const distanceTo = (v: EsViewer, p: EsProperty): number => Math.hypot(p.x - v.x, p.z - v.z);

export function filterProps(st: EsState, f: Filter, lang: Lang): EsProperty[] {
  const v = st.viewer;
  const q = norm(f.q.trim());
  const words = q ? q.split(/\s+/) : [];
  const list = visibleProps(st.props, v).filter((p) => {
    if (f.kind !== 'all' && p.kind !== f.kind) return false;
    if (f.scope === 'attention' && !needsAttention(p)) return false;
    if ((f.scope === 'mine' || f.scope === 'family' || f.scope === 'public') && scopeOf(p, v) !== f.scope) return false;
    if (words.length) {
      const h = haystack(p, st);
      if (!words.every((w) => h.includes(w))) return false;
    }
    return true;
  });
  const byName = (a: EsProperty, b: EsProperty): number => a.name[lang].localeCompare(b.name[lang], lang);
  list.sort(f.sort === 'name' ? byName : f.sort === 'status' ? (a, b) => statusRank[a.status] - statusRank[b.status] || distanceTo(v, a) - distanceTo(v, b) : (a, b) => distanceTo(v, a) - distanceTo(v, b) || byName(a, b));
  return list;
}

export interface Summary {
  total: number;
  byKind: Record<EsKind, number>;
  attention: number;
  workersAssigned: number;
  workersCapacity: number;
}
export function summaryOf(props: EsProperty[]): Summary {
  const byKind = { land: 0, building: 0, workshop: 0, storage: 0, transport: 0 } as Record<EsKind, number>;
  let attention = 0;
  let wa = 0;
  let wc = 0;
  for (const p of props) {
    byKind[p.kind]++;
    if (needsAttention(p)) attention++;
    if (p.workers) {
      wa += p.workers.assigned;
      wc += p.workers.capacity;
    }
  }
  return { total: props.length, byKind, attention, workersAssigned: wa, workersCapacity: wc };
}

const DIRS = [
  { ru: 'С', en: 'N' },
  { ru: 'СВ', en: 'NE' },
  { ru: 'В', en: 'E' },
  { ru: 'ЮВ', en: 'SE' },
  { ru: 'Ю', en: 'S' },
  { ru: 'ЮЗ', en: 'SW' },
  { ru: 'З', en: 'W' },
  { ru: 'СЗ', en: 'NW' },
] as const;
/** World +z is south, +x is east (the map convention of the game). */
export function routeInfo(v: EsViewer, p: EsProperty, lang: Lang): { dist: number; dir: string; arrow: string } {
  const dx = p.x - v.x;
  const dz = p.z - v.z;
  const dist = Math.hypot(dx, dz);
  const ang = (Math.atan2(dx, -dz) * 180) / Math.PI;
  const i = ((Math.round(ang / 45) % 8) + 8) % 8;
  const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
  return { dist, dir: DIRS[i]![lang], arrow: arrows[i]! };
}

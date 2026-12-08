/**
 * S-fef2336 (owner: "windows look stupid"): the empty Market / Exchange windows.
 * Away from a village the market showed a full-height dark card with one grey line and three tabs that all led to it;
 * the exchange with nobody near did the same. Now: an icon, one clear line and one action —
 * «Ближайшая деревня: Приозёрная, 230 м» + «Показать на карте», or «Рядом нет игроков» + «Семейный склад».
 * Pure helpers (no DOM, no three) so root tests can pin them; e1-ui.ts only calls them.
 */
import type { GameState } from '@shared/types.ts';

export interface NearestVillage {
  id: string;
  name: { ru: string; en: string };
  x: number;
  z: number;
  /** metres from the player to the village centre, rounded to 10 m (a child reads «230 м», not «228.4 м») */
  m: number;
}

/** The village whose centre is closest to the player, or null in a world with no villages. */
export function nearestVillage(s: Pick<GameState, 'villages' | 'player'>): NearestVillage | null {
  const p = s.player.position;
  let best: NearestVillage | null = null;
  let bd = Infinity;
  for (const v of s.villages ?? []) {
    const d = Math.hypot(v.center.x - p.x, v.center.z - p.z);
    if (d < bd) {
      bd = d;
      best = { id: v.id, name: v.name, x: v.center.x, z: v.center.z, m: Math.max(10, Math.round(d / 10) * 10) };
    }
  }
  return best;
}

export interface EmptyText {
  t: (k: string) => string;
  esc: (s: string) => string;
  loc: (n: { ru: string; en: string }) => string;
  fill: (s: string, a: Record<string, string | number>) => string;
}

/** Market away from every village: 🏘 + nearest village and distance + «Show on the map» (data-mapgo = village id). */
export function emptyMarketHtml(s: Pick<GameState, 'villages' | 'player'>, x: EmptyText): string {
  const v = nearestVillage(s);
  const line = v ? x.fill(x.t('market.empty_near'), { name: x.loc(v.name), m: v.m }) : x.t('market.none');
  const act = v ? `<button type="button" class="mk-b big buy mk-empty-go" data-mapgo="${x.esc(v.id)}">🗺 ${x.esc(x.t('market.show_map'))}</button>` : '';
  return `<div class="mk-empty"><span class="mk-empty-ic" aria-hidden="true">🏘</span><p class="mk-note mk-empty-t">${x.esc(line)}</p><p class="mk-note mk-empty-sub">${x.esc(x.t('market.none'))}</p>${act}</div>`;
}

/** Exchange with nobody in reach: 👥 + «No players nearby» + the distance rule + «Family store» when it can be used. */
export function emptyExchangeHtml(x: EmptyText, reachM: number, family: boolean): string {
  const act = family ? `<button type="button" class="mk-b big buy mk-empty-go" data-xt="family">📦 ${x.esc(x.t('exch.tab_family'))}</button>` : '';
  return `<div class="mk-empty"><span class="mk-empty-ic" aria-hidden="true">👥</span><p class="mk-note mk-empty-t">${x.esc(x.t('exch.empty'))}</p><p class="mk-note mk-empty-sub">${x.esc(x.fill(x.t('exch.none'), { n: reachM }))}</p>${act}</div>`;
}

/** What «Show on the map» sends: the map listens for this window event (map-v2.ts MAP_SHOW_EVENT, v1 and v2). */
export function mapShowDetail(v: NearestVillage, label: string): { x: number; z: number; label: string; icon: string } {
  return { x: v.x, z: v.z, label, icon: '🏘' };
}

/**
 * G169: HUD icon atlas + panel shells.
 * Hotbar/orbs use painted gi()/itemIcon (no raw emoji). Panels map to 4 shells for chrome.
 */
import type { PanelId } from '@shared/types.ts';
import { ITEMS } from '../data/items';
import { hasIcon, itemIco, gi } from './gicon';

export type HudShell = 'play' | 'bag' | 'map' | 'social' | 'system';

/** Panel → chrome shell (Play / Bag / Map / Social / System). */
export const PANEL_SHELL: Record<PanelId, HudShell> = {
  inventory: 'bag',
  craft: 'bag',
  blueprints: 'bag',
  build: 'bag',
  cart: 'bag',
  market: 'bag',
  exchange: 'bag',
  science: 'bag',
  hero: 'bag',
  skills: 'bag',
  journal: 'map',
  album: 'map',
  craftmap: 'map',
  travel: 'map',
  village: 'map',
  chat: 'social',
  together: 'social',
  dialog: 'social',
  minigames: 'social',
  pause: 'system',
  menu: 'system',
  report: 'system',
  whatsnew: 'system',
  parental: 'system',
  photo: 'system',
  controls: 'system',
  away: 'system',
};

export function panelShell(panel: PanelId | null | undefined): HudShell | null {
  if (!panel) return null;
  return PANEL_SHELL[panel] ?? 'system';
}

/** Core hotbar / orb ids that must resolve to an atlas icon (PNG or SVG). */
export const ATLAS_CORE = [
  'axe',
  'pick',
  'sickle',
  'hammer',
  'lasso',
  'sling',
  'dart_rifle',
  'net_gun',
  'knife',
  'bandage',
  'wood',
  'stone',
  'rope',
  'water_skin',
  'meat',
  'fiber',
  'hide',
  'scrap',
  'fist',
  'bag',
  'hammer',
  'map',
  'horse',
  'mount',
] as const;

export function atlasMissing(ids: readonly string[] = ATLAS_CORE): string[] {
  return ids.filter((id) => !hasIcon(id));
}

/** Hotbar cell HTML from the painted/SVG atlas (bag keeps grade frames via items-art). */
export function hotbarIconHtml(id: string | null | undefined, _row?: { g?: number; dur?: number } | null): string {
  void _row;
  if (!id) return '<span class="hb-empty">·</span>';
  return itemIco(id) || gi('spark') || '<span class="hb-miss">?</span>';
}

/** Action orb glyph from atlas (never emoji). */
export function orbIconHtml(kind: 'action' | 'aim' | 'fire' | 'jump' | 'crouch' | 'party'): string {
  const map: Record<typeof kind, string> = {
    action: 'fist',
    aim: 'dart_rifle',
    fire: 'bolt',
    jump: 'jump', // G184 dedicated jump glyph
    crouch: 'hide',
    party: 'talk',
  };
  return gi(map[kind]) || gi('spark');
}

/** Every catalog item should ideally have an atlas entry — report gaps. */
export function itemAtlasCoverage(): { total: number; covered: number; missing: string[] } {
  const ids = Object.keys(ITEMS);
  const missing = ids.filter((id) => !hasIcon(id));
  return { total: ids.length, covered: ids.length - missing.length, missing };
}

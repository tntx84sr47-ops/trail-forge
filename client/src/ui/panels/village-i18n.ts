/**
 * L-i18n: the village panel (hud.ts, Lead code) prints raw ids in RU: the tier ("Озёрная · camp"), the stock rows
 * (wood, stone…), the project ("warehouse · frame (20%)", "нужно: wood:10"), the relations ("player:10 ·
 * lakeside:100") and the food days ("13.0d"). This swaps them for words, RU only (English keeps hud's text), by
 * the panel's own selectors. It never touches buttons, data-* or listeners, and writes only when the text changes.
 */
import type { GameState } from '@shared/types.ts';
import { getLocale, has, t } from '../../i18n';

const STOCK = new Set(['wood', 'stone', 'fiber', 'food', 'hide', 'tools', 'goods', 'coins']);
const tr = (key: string, raw: string) => (has(key) ? t(key) : raw);
const stockName = (k: string) => tr(k === 'coins' ? 'village.res_coins' : `item.${k}`, k).toLowerCase();
const set = (n: Node, v: string) => {
  if (n.textContent !== v) n.textContent = v;
};

export function localizeVillage(root: HTMLElement, st: GameState): void {
  if (getLocale() !== 'ru') return;
  const v = st.villages.find((x) => x.id === st.selectedVillageId) ?? st.villages[0];
  if (!v) return;
  const villageName = (id: string) => {
    if (id === 'player') return t('village.rel_player');
    const o = st.villages.find((x) => x.id === id);
    return o ? o.name.ru : id;
  };
  const h = root.querySelector('h3');
  if (h) set(h, h.textContent!.replace(new RegExp(` · ${v.tier}$`), ` · ${tr(`vtier.${v.tier}`, v.tier)}`));
  const stats = root.querySelector('p'); // the stats line is the panel's first paragraph (the frame wraps h3 in .pn-head)
  if (stats) set(stats, stats.textContent!.replace(/(\d+(?:\.\d+)?)d\b/, `$1 ${t('village.days')}`));
  root.querySelectorAll('.v-stock span').forEach((s) => {
    const el = s as HTMLElement;
    const k = (el.dataset.vk || el.textContent || '').trim();
    if (STOCK.has(k)) set(s, stockName(k));
  });
  const proj = root.querySelector('.v-proj');
  if (proj && v.project) {
    const b = proj.querySelector('b');
    if (b && b.textContent === v.project.type) set(b, tr(`vbt.${v.project.type}`, v.project.type));
    const after = b?.nextSibling;
    if (after?.nodeType === Node.TEXT_NODE) set(after, after.textContent!.replace(/· (\w+) \(/, (_m, s: string) => `· ${tr(`vstage.${s}`, s)} (`));
    const need = proj.querySelector('.muted');
    if (need) set(need, need.textContent!.replace(/\b([a-z]+):(\d+)/g, (m, k: string, n: string) => (STOCK.has(k) ? `${stockName(k)} ${n}` : m)));
  }
  root.querySelectorAll('h4').forEach((h4) => {
    const p = h4.nextElementSibling;
    if (h4.textContent !== t('village.relations') || p?.tagName !== 'P') return;
    set(p, p.textContent!.replace(/([a-z][a-z0-9_-]*):(-?\d+)/g, (_m, id: string, n: string) => `${villageName(id)}: ${n}`));
  });
}

const STANCES = ['ally', 'peace', 'neutral', 'war'];
/**
 * Dialog sheet (hud.ts): the header ends with the NPC's raw profession/role ("Мигрант · lumberjack") and the
 * village line / relation line end with the raw stance ("… · peace"). RU only; same rules as the village panel.
 */
export function localizeDialog(root: HTMLElement): void {
  if (getLocale() !== 'ru') return;
  const h = root.querySelector('.dlg-head h3');
  if (h) set(h, h.textContent!.replace(/ · ([a-z_]+)$/, (m, p: string) => (has(`vprof.${p}`) ? ` · ${t(`vprof.${p}`)}` : m)));
  root.querySelectorAll('p').forEach((p) => {
    if (p.children.length) return; // only plain text lines
    set(p, p.textContent!.replace(/ · ([a-z]+)$/, (m, s: string) => (STANCES.includes(s) ? ` · ${t(`stance.${s}`)}` : m)));
  });
}

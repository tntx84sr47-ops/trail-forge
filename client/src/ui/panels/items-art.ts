/**
 * ITEMS B4: item art for graded / durable rows. Integrates ChatGPT's T-34 candidate (review/chatgpt-t34-equipment-art b68c9779):
 * `client/public/art/items/equipment-quality.svg`, a 5×4 CSS sprite (columns = grade 0–4, rows = axe, pick, trail_boots, ranger_bag;
 * the grade is also drawn as 1–5 rivets, so it never depends on colour alone). Other durable items get the same frame in CSS
 * around their usual icon. Every frame carries a text label (grade name, "Broken") for accessibility. Legible at 24 and 48 px.
 */
import type { Grade } from '@shared/quality.ts';
import { isDurable, itemMax } from '@shared/repair.ts';
import { itemIco, esc } from '../gicon';
import { t } from '../../i18n';
import { iconWear } from './items-icon-wear.ts';

export const SPRITE_ROWS = ['axe', 'pick', 'trail_boots', 'ranger_bag'] as const;
export const GRADE_COLORS = ['#a49d88', '#8db789', '#82b9d7', '#c2a1dc', '#e8bd68'] as const;

const CSS = `
.it-ico { position: relative; display: inline-grid; place-items: center; width: 48px; height: 48px; border-radius: 10px; vertical-align: middle;
  background-repeat: no-repeat; background-size: 500% 400%; flex: none; }
.it-ico.s24 { width: 24px; height: 24px; border-radius: 6px; }
.it-ico.s32 { width: 32px; height: 32px; border-radius: 7px; }
.it-ico.framed { background: #252a26; box-shadow: inset 0 0 0 2px var(--gc); }
.it-ico.framed .gi { width: 64%; height: 64%; }
.it-ico.framed::after { content: attr(data-rv); position: absolute; bottom: 1px; left: 0; right: 0; text-align: center; font: 700 7px/1 Outfit, sans-serif;
  letter-spacing: 1px; color: var(--gc); }
.it-ico.s24.framed::after { display: none; }
.it-ico.broken { filter: grayscale(.35) brightness(.85); }
.it-ico.broken::before { content: ''; position: absolute; inset: 0; border-radius: inherit;
  background: linear-gradient(135deg, transparent 46%, #e0453a 46%, #e0453a 54%, transparent 54%); }
.it-wear { position: absolute; inset: 0; pointer-events: none; border-radius: inherit;
  -webkit-mask: var(--src) var(--mp, center) / var(--ms, 64%) no-repeat; mask: var(--src) var(--mp, center) / var(--ms, 64%) no-repeat; }
.it-wear.metal { background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.16' numOctaves='3' seed='7'/%3E%3CfeColorMatrix values='0 0 0 0 0.47 0 0 0 0 0.21 0 0 0 0 0.08 -3.6 0 0 0 2.15'/%3E%3C/filter%3E%3Crect width='64' height='64' filter='url(%23f)'/%3E%3C/svg%3E") center / 100% 100%, url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.45' numOctaves='3' seed='3'/%3E%3CfeColorMatrix values='0 0 0 0 0.2 0 0 0 0 0.09 0 0 0 0 0.04 0 -4 0 0 2.2'/%3E%3C/filter%3E%3Crect width='64' height='64' filter='url(%23f)'/%3E%3C/svg%3E") center / 100% 100%; opacity: var(--rust); }
.it-wear.soft { background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.12' numOctaves='3' seed='5'/%3E%3CfeColorMatrix values='0 0 0 0 0.66 0 0 0 0 0.61 0 0 0 0 0.52 0 -3.2 0 0 1.85'/%3E%3C/filter%3E%3Crect width='64' height='64' filter='url(%23f)'/%3E%3C/svg%3E") center / 100% 100%; opacity: var(--fade); }
.it-wear .gr { position: absolute; inset: 0; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.22' numOctaves='3' seed='11'/%3E%3CfeColorMatrix values='0 0 0 0 0.16 0 0 0 0 0.11 0 0 0 0 0.07 -3.4 0 0 0 1.95'/%3E%3C/filter%3E%3Crect width='64' height='64' filter='url(%23f)'/%3E%3C/svg%3E") center / 100% 100%; opacity: var(--grime); }
.it-wear.crack::after { content: ''; position: absolute; inset: 0;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cpath d='M18 6 L27 20 L22 28 L33 37 L29 46 L40 58' fill='none' stroke='%23120c08' stroke-width='3.2' stroke-linejoin='bevel'/%3E%3Cpath d='M27 20 L36 17 M33 37 L42 35' fill='none' stroke='%23120c08' stroke-width='2'/%3E%3Cpath d='M19 6 L28 20 L23 28 L34 37' fill='none' stroke='rgba(255,236,200,.35)' stroke-width='1'/%3E%3C/svg%3E") center / 100% 100% no-repeat; }
.it-grade { display: inline-block; padding: 1px 7px; border-radius: 999px; font: 700 11px Outfit, sans-serif; color: #10140f; background: var(--gc); }
.it-grade.broken { background: #e0453a; color: #fff; }
.it-dur { position: relative; height: 12px; border-radius: 999px; background: rgba(0,0,0,.45); border: 1px solid rgba(255,255,255,.18); overflow: hidden; min-width: 120px; }
.it-dur i { display: block; height: 100%; background: linear-gradient(90deg, #2e5a2a, #6fb35a); }
.it-dur.w25 i { background: linear-gradient(90deg, #6a4a12, #e0a63a); }
.it-dur.w10 i, .it-dur.w0 i { background: linear-gradient(90deg, #6a1a12, #d9544d); }
.it-dur em { position: absolute; inset: 0; display: grid; place-items: center; font: 700 9px Outfit, sans-serif; font-style: normal; color: #fff; text-shadow: 0 1px 2px #000; }
`;

export function ensureItemsCss(id = 'items-art-css', css = CSS) {
  if (typeof document === 'undefined' || document.getElementById(id)) return;
  const st = document.createElement('style');
  st.id = id;
  st.textContent = css;
  document.head.appendChild(st);
}

type Row = { id: string; g?: number; dur?: number };
export const gradeOf = (r: Row): Grade => (r.g ?? 0) as Grade;
export const isGraded = (r: Row): boolean => r.g !== undefined || r.dur !== undefined;
export const isBroken = (r: Row): boolean => r.dur !== undefined && r.dur <= 0;
export const gradeName = (g: number): string => t('grade.' + g);

/** Sprite position of an item/grade in the T-34 sheet, or null when the item has no sprite row. */
export function spritePos(id: string, g: number): string | null {
  const row = (SPRITE_ROWS as readonly string[]).indexOf(id);
  return row < 0 ? null : `${g * 25}% ${(row * 100) / 3}%`;
}

/** Icon of a row: T-34 sprite for the four quality items, CSS frame + usual icon for other graded/durable items, plain icon otherwise. */
export function itemIcon(r: Row, size: 24 | 32 | 48 = 48): string {
  if (!isGraded(r) && !isDurable(r.id)) return itemIco(r.id);
  const g = gradeOf(r);
  const label = esc(`${t('item.' + r.id)} · ${gradeName(g)}${isBroken(r) ? ' · ' + t('items.broken') : ''}`);
  const cls = `it-ico s${size}${isBroken(r) ? ' broken' : ''}`;
  const wear = r.dur !== undefined ? iconWear(r.id, r.dur, rowMax(r)) : null;
  const pos = wear ? null : spritePos(r.id, g); // a worn T-34 item is drawn framed, so its wear masks only the object
  if (pos) {
    const sheet = ((import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/') + 'art/items/equipment-quality.svg';
    return `<span class="${cls}" role="img" aria-label="${label}" data-g="${g}" style="background-image:url('${sheet}');background-position:${pos}"></span>`;
  }
  const ico = wear ? itemIco(r.id).replace('<img ', `<img style="filter:${wearFilter(wear)}" `) : itemIco(r.id);
  return `<span class="${cls} framed" role="img" aria-label="${label}" data-g="${g}" data-rv="${'•'.repeat(g + 1)}" style="--gc:${GRADE_COLORS[g]}">${ico}${wearLayer(r, /src="([^"]+)"/.exec(ico)?.[1], 'center', '64%')}</span>`;
}

/** GFX-45: rust / grime / fade (and a crack when broken) over the icon, masked by the icon's own picture; '' when fresh. */
function wearLayer(r: Row, src: string | undefined, mp: string, ms: string): string {
  if (!src || r.dur === undefined) return '';
  const w = iconWear(r.id, r.dur, rowMax(r));
  if (!w) return '';
  const k = (v: number) => v.toFixed(2);
  return `<i class="it-wear ${w.kind}${w.crack ? ' crack' : ''}" data-wear="${w.band}" aria-hidden="true" style="--src:url('${src}');--mp:${mp};--ms:${ms};--rust:${k(w.rust)};--fade:${k(w.fade)};--grime:${k(w.grime)}"><b class="gr"></b></i>`;
}

/** GFX-45: the picture itself dulls with wear (reads even on a thin blade at 24 px): metal browns and darkens, soft goods fade. */
export function wearFilter(w: NonNullable<ReturnType<typeof iconWear>>): string {
  const k = (v: number) => v.toFixed(2);
  return w.kind === 'metal'
    ? `sepia(${k(w.rust * 0.75)}) saturate(${k(1 + w.rust * 0.3)}) hue-rotate(-${Math.round(w.rust * 12)}deg) brightness(${k(1 - w.rust * 0.28)})`
    : `saturate(${k(1 - w.fade * 0.55)}) sepia(${k(w.fade * 0.3)}) brightness(${k(1 - w.grime * 0.3)})`;
}

/** Grade chip with the grade NAME (text, not only colour); "Broken" when at 0. */
export function gradeChip(r: Row): string {
  if (isBroken(r)) return `<span class="it-grade broken">${esc(gradeName(gradeOf(r)))} · ${esc(t('items.broken'))}</span>`;
  const g = gradeOf(r);
  return `<span class="it-grade" style="--gc:${GRADE_COLORS[g]}">${esc(gradeName(g))}</span>`;
}

/** Durability bar "dur/max" with warn classes at 25 % / 10 % / 0. */
export function durBar(dur: number, max: number): string {
  const f = max > 0 ? Math.max(0, Math.min(1, dur / max)) : 0;
  const w = dur <= 0 ? 'w0' : f <= 0.1 ? 'w10' : f <= 0.25 ? 'w25' : '';
  return `<div class="it-dur ${w}" role="meter" aria-label="${esc(t('items.durability'))}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${Math.round(dur)}"><i style="width:${(f * 100).toFixed(1)}%"></i><em>${Math.round(dur)}/${max}</em></div>`;
}

export const rowMax = (r: Row): number => itemMax(r.id, gradeOf(r), (r as { sg?: string }).sg);

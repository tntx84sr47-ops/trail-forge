/**
 * ITEMS B4: repair panel. Lists everything repairable (bag instances, worn gear, nearby stations), shows the exact quote from
 * shared/repair.ts `quoteRepair` (target durability, cost with have/need, field kit vs workbench) BEFORE confirming, then sends the
 * same `repairItem` command the game already accepts (atomic, idempotent by txId). Broken items are listed first — never a dead end.
 */
import type { Game, GameState, GearSlot } from '@shared/types.ts';
import { isStation, quoteRepair, stationDur, stationMax, type RepairTargetRef } from '@shared/repair.ts';
import { DURABLE_TOOLS, toolInstance } from '@shared/repair.ts'; // ==== LEAD ==== S-aedfecc
import { itemQty } from '@shared/inventory.ts';
import type { ItemId } from '@shared/data.ts';
import { itemIco, esc } from '../gicon';
import { t } from '../../i18n';
import { durBar, gradeChip, itemIcon, rowMax } from './items-art.ts';
import { starterRepairTargets } from '../starter-repair'; // ==== LIVEOPS ==== S-d911d1c

export interface RepairTarget {
  key: string;
  ref: RepairTargetRef;
  id: string;
  g: number;
  dur: number;
  max: number;
  where: 'bag' | 'worn' | 'station';
}

const STATION_NEAR = 5;

/** Everything the active player can repair right now; broken first, then most worn. */
export function repairTargets(st: GameState): RepairTarget[] {
  const out: RepairTarget[] = [];
  for (const r of st.inventory) {
    if (r.dur === undefined || !r.uid) continue;
    out.push({ key: 'u:' + r.uid, ref: { uid: r.uid }, id: r.id, g: r.g ?? 0, dur: r.dur, max: rowMax(r), where: 'bag' });
  }
  for (const [slot, q] of Object.entries(st.equipQ ?? {})) {
    const id = st.equipment[slot as GearSlot];
    if (!q || !id) continue;
    out.push({ key: 's:' + slot, ref: { slot: slot as GearSlot }, id, g: q.g, dur: q.dur, max: rowMax({ id, g: q.g }), where: 'worn' });
  }
  // ==== LEAD begin ==== S-aedfecc: the starting axe / pick / sickle / hammer (state.toolDurability, no bag row) were never listed,
  // so a broken starting tool could not be repaired from this window (shared repair already takes ref {tool})
  for (const [tool, dur] of Object.entries(st.toolDurability ?? {})) {
    if (!DURABLE_TOOLS.has(tool) || toolInstance(st, tool) || (dur ?? 100) >= 100) continue;
    out.push({ key: 't:' + tool, ref: { tool }, id: tool, g: 0, dur: dur ?? 100, max: 100, where: 'bag' });
  }
  // ==== LEAD end ====
  const p = st.player.position;
  for (const b of st.builds) {
    if (!isStation(b) || Math.hypot(b.x - p.x, b.z - p.z) > STATION_NEAR) continue;
    out.push({ key: 'b:' + b.uid, ref: { build: b.uid }, id: b.id, g: 0, dur: stationDur(b), max: stationMax(b), where: 'station' });
  }
  out.push(...starterRepairTargets(st)); // ==== LIVEOPS ==== S-d911d1c starting tools (toolDurability) are repairable too
  return out.sort((a, b) => a.dur / a.max - b.dur / b.max);
}

let txN = 0;
const txId = () => `rp-${Date.now().toString(36)}-${(txN++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/** Render the panel body into `el`. `sel` is the selected target key (kept by the caller). Returns the selected key. */
export function renderRepair(el: HTMLElement, g: Game, sel: string | null): string | null {
  const st = g.state;
  const list = repairTargets(st);
  if (!sel || !list.some((x) => x.key === sel)) sel = list[0]?.key ?? null;
  const cur = list.find((x) => x.key === sel);
  const q = cur ? quoteRepair(st, cur.ref) : null;
  const name = (id: string) => t('item.' + id);
  const rows = list
    .map(
      (x) => `<button type="button" class="rp-row ${x.key === sel ? 'on' : ''}" data-rp-target="${esc(x.key)}">
        ${x.where === 'station' ? `<span class="it-ico s32 framed" style="--gc:#a49d88" data-rv="">${itemIco(x.id)}</span>` : itemIcon({ id: x.id, g: x.g as never, dur: x.dur }, 32)}
        <span class="rp-meta"><b>${esc(name(x.id))}</b> ${x.where === 'station' ? `<small>${esc(t('items.station'))}</small>` : gradeChip({ id: x.id, g: x.g as never, dur: x.dur })}
        <small>${esc(t('items.where.' + x.where))}</small>${durBar(x.dur, x.max)}</span></button>`,
    )
    .join('');
  let quote = `<p class="hint">${esc(t('items.repair_none'))}</p>`;
  if (cur && q) {
    const cost = Object.entries(q.cost)
      .map(([id, n]) => {
        const have = itemQty(st.inventory, id as ItemId);
        return `<span class="${have >= n ? 'need-ok' : 'need-miss'}">${itemIco(id)} ${esc(name(id))} ${have}/${n}</span>`;
      })
      .join(' ');
    const why = q.reason === 'full' ? t('items.repair_full') : q.reason === 'no_kit' ? t('items.repair_need_kit') : !q.affordable && q.ok ? t('items.repair_need_mats') : '';
    const mode = cur.where === 'station' ? t('items.repair_mode_station') : q.workshop ? t('items.repair_mode_workbench') : t('items.repair_mode_field');
    quote = `<div class="rp-quote" data-rp-quote>
      <div><b>${esc(name(cur.id))}</b> ${cur.where === 'station' ? '' : gradeChip({ id: cur.id, g: cur.g as never, dur: cur.dur })}</div>
      <div class="rp-mode">${esc(mode)}</div>
      <div class="rp-arrow">${Math.round(q.dur)}/${q.max} → <b data-rp-after>${Math.round(q.target)}/${q.max}</b></div>
      ${durBar(q.target, q.max)}
      <div class="rp-cost">${esc(t('items.repair_cost'))}: ${cost || '—'}</div>
      ${why ? `<p class="rp-why">${esc(why)}</p>` : ''}
      <button type="button" class="ok" data-rp-confirm ${q.ok && q.affordable ? '' : 'disabled'}>${esc(t('items.repair_confirm'))}</button>
      <p class="hint">${esc(t('items.repair_keeps'))}</p>
    </div>`;
  }
  el.innerHTML = `<div class="rp-wrap"><div class="rp-list">${rows || `<p class="hint">${esc(t('items.repair_empty'))}</p>`}</div>${quote}</div>`;
  return sel;
}

/** Confirm the quoted repair for target `key` (one txId per tap: a double tap or replay repairs once). */
export function confirmRepair(g: Game, key: string): void {
  const x = repairTargets(g.state).find((y) => y.key === key);
  if (!x) return;
  g.command({ type: 'repairItem', ...x.ref, txId: txId() } as never);
}

export const REPAIR_CSS = `
.rp-wrap { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 10px; min-height: 0; }
.rp-list { display: grid; gap: 6px; align-content: start; overflow: auto; max-height: calc(100dvh - 120px); }
.rp-row { display: flex; gap: 8px; align-items: center; text-align: left; padding: 6px; border-radius: 10px; background: rgba(255,255,255,.06); border: 1px solid transparent; color: inherit; }
.rp-row.on { border-color: #e8bd68; background: rgba(232,189,104,.12); }
.rp-meta { display: grid; gap: 3px; flex: 1; min-width: 0; }
.rp-meta small { opacity: .75; }
.rp-quote { display: grid; gap: 6px; align-content: start; padding: 8px; border-radius: 12px; background: rgba(0,0,0,.25); }
.rp-mode { font-size: 12px; opacity: .85; }
.rp-arrow { font-size: 14px; }
.rp-cost { display: flex; flex-wrap: wrap; gap: 6px; font-size: 12px; }
.rp-why { color: #ffb4a8; font-size: 12px; margin: 0; }
.rp-quote button[disabled] { opacity: .45; }
`;

/** LEAD HORSE-2 stage 3 (owner 2026-12-07: horses and their gear like BDO / Red Dead). The Stable sheet: the horse in the
 *  middle, 8 gear slots around it (RDR2-style), the 6 stats with what the gear adds, and the bag pieces that fit a slot.
 *  Tap a slot → the pieces for it from the bag (best first) → tap one to put it on; tap the worn piece's ✕ to take it off.
 *  Saddlebags and blanket use ITEMS' tack commands; the 5 new slots use HORSE-2's. The riding saddle shows read-only.
 *  Opened from the mount bar (🐎). 956×440 first; nothing here changes rules. */
import { t, getLocale } from '../i18n/index.ts';
import { GEAR_SLOTS, HORSE_GEAR, HORSE_STATS, type GearSlot } from '../../../shared/horse-gear.ts';
import { horseSheet, gearSlotOf, OWN_SLOTS } from '../../../shared/horse-gear-play.ts';
import { tamedHorse } from '../../../shared/horse-aa.ts';
import { bondInfo, ALL_SKILLS, WORKING_SKILLS } from '../../../shared/horse-bond.ts';
import { GRADE_COLORS, ensureItemsCss } from './panels/items-art.ts';
import type { Game } from '../../../shared/types.ts';
import { HORSE_BROKEN_CSS_ID, horseBrokenCss, markBrokenHorseSlots } from './horse-broken.ts'; // ==== WORLD ==== S-5488549

const L = (ru: string, en: string) => (getLocale() === 'ru' ? ru : en);
const SLOT_NAME: Record<GearSlot, [string, string, string]> = {
  saddle: ['🐴', 'Седло', 'Saddle'], stirrups: ['🪜', 'Стремена', 'Stirrups'], horseshoes: ['🐾', 'Подковы', 'Shoes'],
  bridle: ['🏇', 'Уздечка', 'Bridle'], blanket: ['🧣', 'Попона', 'Blanket'], saddlebags: ['🧺', 'Сумы', 'Saddlebags'],
  barding: ['🛡️', 'Защита', 'Barding'], head: ['🪶', 'Налобник', 'Head'],
};
const STAT_NAME: Record<string, [string, string]> = {
  speed: ['Скорость', 'Speed'], accel: ['Разгон', 'Acceleration'], turn: ['Поворот', 'Turning'],
  stamina: ['Выносливость', 'Stamina'], carry: ['Груз', 'Carry'], courage: ['Смелость', 'Courage'],
};
const SKILL_NAME: Record<string, [string, string]> = {
  call: ['Зов', 'Call'], follow: ['Следование', 'Follow'], sprint_plus: ['Рывок +1 с', 'Dash +1 s'], skid_stop: ['Торможение', 'Skid stop'],
  drift_turn: ['Занос', 'Drift turn'], rear: ['Свечка', 'Rear'], instant_accel: ['Рывок −5 с отдыха', 'Dash cooldown −5 s'], piaffe: ['Пьяффе', 'Piaffe'],
};
/** bag item → which slot it fills (tack items map to their HORSE-2 slot) */
const BAG_SLOT: Record<string, GearSlot> = { pack_saddle: 'saddlebags', horse_blanket: 'blanket' };
const TACK_OF: Partial<Record<GearSlot, 'pack' | 'blanket'>> = { saddlebags: 'pack', blanket: 'blanket' };

const CSS = `
body:has(#tf-horse-stable:not([hidden])) :is(#tf-horse-aa, #tf-horse-bag) { display: none !important; }
#tf-horse-stable { position: fixed; inset: 0; z-index: 70; display: none; place-items: center; background: rgba(6,9,7,.55); }
#tf-horse-stable.on:not([hidden]) { display: grid; }
#tf-horse-stable .st-bond { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 6px; padding: 0 8px; font-size: 11px; line-height: 1.2; }
#tf-horse-stable .st-bond .st-bar { flex: 0 0 90px; height: 5px; width: 90px; }
#tf-horse-stable .st-sks { display: flex; flex-wrap: wrap; gap: 3px; flex: 1 1 auto; }
#tf-horse-stable .st-sk { padding: 0 6px; border-radius: 8px; background: rgba(255,255,255,.08); font-size: 10px; white-space: nowrap; }
#tf-horse-stable .st-sk.on { background: rgba(120,190,110,.28); }
#tf-horse-stable .st-sk.soon { opacity: .75; }
#tf-horse-stable .st-sk.lock { opacity: .45; }
#tf-horse-stable .st-card { width: min(900px, 96vw); max-height: 94vh; overflow: auto; background: #0e140f; border: 1px solid #6b5a33; border-radius: 16px;
  padding: 10px 12px; color: #efe6cc; box-shadow: 0 10px 40px rgba(0,0,0,.5); }
#tf-horse-stable header { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
#tf-horse-stable header h3 { margin: 0; font-size: 17px; flex: 1; }
#tf-horse-stable header button { min-width: 44px; min-height: 44px; border-radius: 22px; border: 1px solid #8a7240; background: #3a2414; color: #fff; font-size: 18px; }
#tf-horse-stable .st-main { display: grid; grid-template-columns: 1fr 1.1fr 1fr; gap: 8px; align-items: stretch; }
#tf-horse-stable .st-col { display: grid; gap: 6px; }
#tf-horse-stable .st-slot { position: relative; display: flex; align-items: center; gap: 8px; min-height: 52px; padding: 4px 8px; border-radius: 10px; border: 1px solid #3c4a37;
  background: #162016; color: inherit; text-align: left; font: inherit; }
#tf-horse-stable .st-slot.sel { outline: 2px solid #e8c46a; }
#tf-horse-stable .st-slot.empty { opacity: .75; border-style: dashed; }
#tf-horse-stable .st-ico { font-size: 22px; width: 30px; text-align: center; }
#tf-horse-stable .st-tx { display: grid; line-height: 1.15; min-width: 0; }
#tf-horse-stable .st-tx b { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#tf-horse-stable .st-tx small { font-size: 11px; opacity: .8; }
#tf-horse-stable .st-dur { position: absolute; left: 8px; right: 8px; bottom: 3px; height: 3px; border-radius: 2px; background: #2b3a2a; overflow: hidden; }
#tf-horse-stable .st-dur i { display: block; height: 100%; background: #8db789; }
#tf-horse-stable .st-off { margin-left: auto; min-width: 36px; min-height: 36px; border-radius: 18px; border: 1px solid #6b5a33; background: #2a1a10; color: #f3e1c0; }
#tf-horse-stable .st-horse { display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 4px; padding: 6px; border-radius: 12px; background: radial-gradient(circle at 50% 60%, #26331f, #0e140f 70%); }
#tf-horse-stable .st-horse > span { font-size: 64px; line-height: 1; filter: drop-shadow(0 6px 10px rgba(0,0,0,.6)); }
#tf-horse-stable .st-horse em { font-style: normal; font-size: 13px; opacity: .85; }
#tf-horse-stable .st-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px 12px; margin-top: 8px; font-size: 12px; }
#tf-horse-stable .st-stat { display: grid; grid-template-columns: 1fr auto; gap: 2px; }
#tf-horse-stable .st-bar { grid-column: 1 / -1; height: 6px; background: #223022; border-radius: 3px; overflow: hidden; position: relative; }
#tf-horse-stable .st-bar i { position: absolute; left: 0; top: 0; bottom: 0; background: #7f9a6e; }
#tf-horse-stable .st-bar b { position: absolute; top: 0; bottom: 0; background: #e8c46a; }
#tf-horse-stable .st-plus { color: #e8c46a; }
#tf-horse-stable .st-minus { color: #e08a7a; }
#tf-horse-stable .st-pick { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; align-items: center; }
#tf-horse-stable .st-pick button { min-height: 44px; padding: 4px 10px; border-radius: 10px; border: 1px solid var(--gc, #6b5a33); background: #1d2a1c; color: inherit; font: inherit; }
#tf-horse-stable .st-none { opacity: .75; font-size: 12px; text-align: center; }
@media (max-height: 420px) { #tf-horse-stable .st-slot { min-height: 46px; } #tf-horse-stable .st-horse > span { font-size: 48px; } #tf-horse-stable .st-card { padding: 8px 10px; } }
`;

export function mountStable(getGame: () => Game | null) {
  ensureItemsCss('tf-horse-stable-css', CSS);
  ensureItemsCss(HORSE_BROKEN_CSS_ID, horseBrokenCss()); // ==== WORLD ==== S-5488549 broken gear: red frame + «Сломано»
  const root = document.createElement('div');
  root.id = "tf-horse-stable";
  root.setAttribute('role', 'dialog');
  root.hidden = true; // panels.css hides the mount bar while #tf-horse-stable is not [hidden]
  document.body.appendChild(root);
  let open = false;
  let sel: GearSlot = 'horseshoes';
  let sig = '';

  root.addEventListener('pointerdown', (e) => { if (e.target === root) setOpen(false); e.stopPropagation(); });
  root.addEventListener('click', (e) => {
    e.stopPropagation();
    const g = getGame(); if (!g) return;
    const offEl = (e.target as HTMLElement).closest('[data-off]') as HTMLElement | null;
    const b = (offEl ?? (e.target as HTMLElement).closest('button')) as HTMLElement | null; if (!b) return;
    if (b.dataset.stx) return setOpen(false);
    if (b.dataset.slot) { sel = b.dataset.slot as GearSlot; sig = ''; return render(); }
    if (b.dataset.off) {
      const s = b.dataset.off as GearSlot;
      if (TACK_OF[s]) g.command({ type: 'horseTackOff', slot: TACK_OF[s] } as never);
      else g.command({ type: 'horseGearOff', slot: s } as never);
      sig = ''; return render();
    }
    if (b.dataset.put) {
      const [item, uid] = b.dataset.put.split('|');
      if (BAG_SLOT[item!]) g.command({ type: 'horseTackOn', item, uid: uid || undefined } as never);
      else g.command({ type: 'horseGearOn', item, uid: uid || undefined } as never);
      sig = ''; return render();
    }
  });

  function setOpen(v: boolean) { open = v; root.hidden = !v; root.classList.toggle('on', v); sig = ''; if (v) render(); }

  function render() {
    const g = getGame(); if (!g || !open) return;
    const h = tamedHorse(g.state);
    if (!h) { root.innerHTML = `<div class="st-card"><header><h3>🐎 ${L('Конюшня', 'Stable')}</h3><button data-stx="1">✕</button></header><p class="st-none">${L('Сначала приручи коня.', 'Tame a horse first.')}</p></div>`; return; }
    const s = horseSheet(h);
    const inv = g.state.inventory;
    const bi = bondInfo(h);
    const key = JSON.stringify([sel, s.worn, bi.xp, inv.map((r) => r.id + (r.uid ?? '') + (r.dur ?? '')).join(','), getLocale()]);
    if (key === sig) return;
    sig = key;
    const name = (id: string) => { const k = 'item.' + id; const v = t(k); return v !== k ? v : (HORSE_GEAR[id] ? L(HORSE_GEAR[id]!.ru, HORSE_GEAR[id]!.en) : id); };
    const slotHtml = (slot: GearSlot) => {
      const w = s.worn[slot];
      const [ic, ru, en] = SLOT_NAME[slot];
      const ro = slot === 'saddle';
      const bagId = w ? (slot === 'saddlebags' ? 'pack_saddle' : slot === 'blanket' ? 'horse_blanket' : w.id) : '';
      const pct = w && w.max ? Math.round(((w.cond ?? w.max) / w.max) * 100) : 0;
      return `<button type="button" class="st-slot ${w ? '' : 'empty'} ${sel === slot ? 'sel' : ''}" data-slot="${slot}" style="${w ? `border-color:${GRADE_COLORS[w.grade ?? 0]}` : ''}">
        <span class="st-ico">${ic}</span><span class="st-tx"><small>${L(ru, en)}</small><b>${w ? name(bagId) : ro ? L('скоро', 'soon') : L('пусто', 'empty')}</b></span>
        ${w && !ro ? `<span class="st-off" role="button" data-off="${slot}" aria-label="${L('снять', 'take off')}">✕</span>` : ''}
        ${w ? `<span class="st-dur"><i style="width:${pct}%;${pct <= 0 ? 'background:#c0574a' : ''}"></i></span>` : ''}
      </button>`;
    };
    const left: GearSlot[] = ['saddle', 'stirrups', 'bridle', 'head'];
    const right: GearSlot[] = ['blanket', 'saddlebags', 'horseshoes', 'barding'];
    const stats = HORSE_STATS.map((k) => {
      const bare = s.bare[k], withG = s.withGear[k];
      const d = Math.round((withG / Math.max(0.01, bare) - 1) * 100);
      const w1 = Math.min(100, bare * 60), w2 = Math.min(100, withG * 60);
      return `<div class="st-stat"><span>${L(...STAT_NAME[k]!)}</span><span class="${d > 0 ? 'st-plus' : d < 0 ? 'st-minus' : ''}">${d > 0 ? '+' : ''}${d}%</span>
        <span class="st-bar"><i style="width:${Math.min(w1, w2)}%"></i>${w2 > w1 ? `<b style="left:${w1}%;width:${w2 - w1}%"></b>` : ''}</span></div>`;
    }).join('');
    const fits = inv.filter((r) => (BAG_SLOT[r.id] ?? gearSlotOf(r.id)) === sel)
      .sort((a, b) => ((b.dur ?? 1) > 0 ? 1 : 0) - ((a.dur ?? 1) > 0 ? 1 : 0) || (b.g ?? 0) - (a.g ?? 0));
    const pick = sel === 'saddle'
      ? `<span class="st-none">${L('Седло для верховой езды надевается как раньше; сюда переедет в следующем этапе.', 'The riding saddle works as before; it moves here next stage.')}</span>`
      : fits.length
        ? fits.slice(0, 8).map((r) => `<button type="button" data-put="${r.id}|${r.uid ?? ''}" style="--gc:${GRADE_COLORS[(r.g ?? 0) as 0]}">${name(r.id)} · ${t('grade.' + (r.g ?? 0))}${(r.dur ?? 1) <= 0 ? ' ⚠' : ''}</button>`).join('')
        : `<span class="st-none">${L('В сумке нет вещей для этого места — их делают во вкладке крафта «Конь».', 'Nothing for this slot in the bag — make it in the Craft → Horse tab.')}</span>`;
    const bpct = bi.to ? Math.round(((bi.xp - bi.from) / (bi.to - bi.from)) * 100) : 100;
    const chips = ALL_SKILLS.map((k) => {
      const on = bi.skills.includes(k), live = WORKING_SKILLS.includes(k);
      const [ru, en] = SKILL_NAME[k] ?? [k, k];
      return `<span class="st-sk ${on ? (live ? 'on' : 'soon') : 'lock'}" title="${on && !live ? L('скоро: пока не влияет на езду', 'soon: no effect on riding yet') : ''}">${on ? (live ? '✓ ' : '· ') : '🔒 '}${L(ru, en)}</span>`;
    }).join('');
    const bond = `<div class="st-bond"><span class="st-bl">${L('Связь', 'Bond')} ${bi.level}/4</span><span class="st-bar"><i style="width:${bpct}%"></i></span><small>${bi.to ? `${bi.xp - bi.from}/${bi.to - bi.from}` : L('максимум', 'max')}</small><div class="st-sks">${chips}</div></div>`;
    root.innerHTML = `<div class="st-card">
      <header><h3>🐎 ${L('Конюшня', 'Stable')}${h.name ? ' · ' + h.name : ''}</h3><button data-stx="1" aria-label="close">✕</button></header>
      ${bond}
      <div class="st-main"><div class="st-col">${left.map(slotHtml).join('')}</div>
        <div class="st-horse"><span>🐎</span><em>${L(SLOT_NAME[sel][1], SLOT_NAME[sel][2])}: ${L('что надеть', 'put on')}</em><div class="st-pick">${pick}</div></div>
        <div class="st-col">${right.map(slotHtml).join('')}</div></div>
      <div class="st-stats">${stats}</div>
    </div>`;
    markBrokenHorseSlots(root, s.worn, t('items.broken')); // ==== WORLD ==== S-5488549
  }

  return { setOpen, toggle: () => setOpen(!open), get open() { return open; }, update: () => { if (open) render(); } };
}

export { GEAR_SLOTS, OWN_SLOTS };

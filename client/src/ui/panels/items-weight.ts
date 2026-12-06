/**
 * ITEMS B3 (T-28 rest) HUD: carry-weight bar (under the vitals, top-left — never over the aim dot) and the weak-spot chip
 * (just below the aim dot) for resource nodes. Pure DOM, RU/EN through i18n, state-only reads. Styling pass: ChatGPT later.
 * Mounted from the `// ==== ITEMS ====` hook lines in hud.ts: `const itemsHud = mountItemsWeight(root)` … `itemsHud.update(g)`.
 */
import type { Game } from '@shared/types.ts';
import { TOOL_FOR } from '@shared/data.ts';
import { playerLoad } from '@shared/weight.ts';
import { weakSpotHint } from '@shared/gather.ts';

const WEAK_SPOT_HINT_ON = false;
import { getLocale, t } from '../../i18n';

const CSS = `
.bar.wt i { background: linear-gradient(90deg, #2e5a2a, #6fb35a 55%, #b8e0a0); }
.bar.wt.heavy i { background: linear-gradient(90deg, #6a4a12, #e0a63a 55%, #f5d690); }
.bar.wt.over i { background: linear-gradient(90deg, #6a1a12, #d9544d 55%, #f0a090); }
.bar.wt b { position: absolute; left: 26px; top: 50%; transform: translateY(-50%); font: 700 9px Outfit, sans-serif; color: #fff; z-index: 1; text-transform: uppercase; letter-spacing: .04em; }
.weak-chip { position: fixed; left: 50%; top: calc(50% + 22px); transform: translateX(-50%); pointer-events: none; z-index: 6;
  padding: 2px 8px; border-radius: 999px; font: 700 11px Outfit, sans-serif; color: #fff; background: rgba(0,0,0,.5);
  border: 1px solid rgba(255,224,138,.55); text-shadow: 0 1px 2px #000; white-space: nowrap; }
.weak-chip.on { background: rgba(140,100,10,.75); border-color: #ffe08a; }
`;

const NEAR = 3.2;

export function mountItemsWeight(root: HTMLElement) {
  if (!document.getElementById('items-weight-css')) {
    const st = document.createElement('style');
    st.id = 'items-weight-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  const vitals = root.querySelector('#vitals');
  const bar = document.createElement('div');
  bar.className = 'bar wt';
  bar.id = 'wtBar';
  bar.innerHTML = `<span class="bar-label" role="img">🎒</span><b></b><i></i><em></em>`;
  vitals?.appendChild(bar);
  const fill = bar.querySelector('i') as HTMLElement;
  const label = bar.querySelector('b') as HTMLElement;
  const text = bar.querySelector('em') as HTMLElement;
  const icon = bar.querySelector('.bar-label') as HTMLElement;
  const chip = document.createElement('div');
  chip.className = 'weak-chip';
  chip.id = 'weakChip';
  chip.hidden = true;
  root.appendChild(chip);
  let lastKg = -1;
  let lastCap = -1;
  let lastLoad = '';
  let lastLoc = '';

  return {
    update(g: Game) {
      const s = g.state;
      const ld = playerLoad(s);
      // audit B: compare numbers, not a fresh string every frame
      const kg = Math.round(ld.kg);
      const cap = Math.round(ld.cap);
      // the locale too: a live RU↔EN switch must relabel the bar (WORLD inbox, g41 RU shot said "HEAVY")
      const loc = getLocale();
      if (kg !== lastKg || cap !== lastCap || ld.load !== lastLoad || loc !== lastLoc) {
        lastLoc = loc;
        lastKg = kg;
        lastCap = cap;
        lastLoad = ld.load;
        fill.style.width = `${Math.max(0, Math.min(100, (ld.kg / ld.cap) * 100))}%`;
        text.textContent = `${Math.round(ld.kg)}/${Math.round(ld.cap)} ${t('hud.kg')}`;
        bar.classList.toggle('heavy', ld.load === 'heavy');
        bar.classList.toggle('over', ld.load === 'over');
        bar.classList.toggle('warn', ld.kg >= ld.cap * 0.5); // HUD hides full vitals; the load bar stays from half load up
        label.textContent = ld.load === 'light' ? '' : t('load.' + ld.load); // text, not only colour
        bar.title = `${t('hud.weight')}: ${t('load.' + ld.load)}`;
        icon.setAttribute('aria-label', t('hud.weight'));
      }
      // Weak-spot chip: the node being worked, or the nearest node the tool in hand fits.
      const p = s.player.position;
      const w = s.player.work;
      let node = w ? s.resources.find((r) => r.id === w.nodeId && r.hp > 0) : undefined;
      if (!node && !s.panel && !s.player.mounted) {
        const tool = s.hotbar[s.hotbarIndex];
        let best = NEAR;
        for (const r of s.resources) {
          if (r.hp <= 0 || TOOL_FOR[r.kind] !== tool) continue;
          const d = Math.hypot(r.x - p.x, r.z - p.z);
          if (d < best) (best = d), (node = r);
        }
      }
      if (!node) {
        if (!chip.hidden) chip.hidden = true;
        return;
      }
      // Owner 2026-12-06: weak-spot hint is parked until aiming controls and node art are good enough; the mechanic in gather.ts stays.
      if (!WEAK_SPOT_HINT_ON) {
        if (!chip.hidden) chip.hidden = true;
        return;
      }
      const h = weakSpotHint(node, p.x, p.z);
      // +1 = the spot lies at a larger angle around the node = to the player's left when facing it (y-up, right-handed).
      const key = h.on ? 'hud.weak_spot' : h.dir > 0 ? 'hud.weak_spot_left' : 'hud.weak_spot_right';
      const txt = t(key);
      if (chip.textContent !== txt) chip.textContent = txt;
      chip.classList.toggle('on', h.on);
      chip.dataset.on = h.on ? '1' : '0';
      chip.hidden = false;
    },
  };
}

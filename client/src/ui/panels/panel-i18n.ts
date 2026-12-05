/**
 * L-i18n: localizes the controls / parental / photo panel bodies after hud.ts draws them (their literals are English
 * in Lead's code; see panel-i18n-table.ts). One MutationObserver on #panel; it only rewrites text nodes, <option>
 * labels and `[data-i18n]` elements, never values, ids or listeners, so every binder in hud.ts keeps working.
 */
import { t } from '../../i18n';
import type { GameState } from '@shared/types.ts';
import { PANEL_I18N_EXACT, PANEL_I18N_PANELS, PANEL_I18N_PREFIX } from './panel-i18n-table';
import { localizeDialog, localizeVillage } from './village-i18n';

export function localizePanel(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const v = t(el.dataset.i18n!);
    if (v && el.textContent !== v) el.textContent = v;
  });
  root.querySelectorAll('option').forEach((o) => {
    const k = PANEL_I18N_EXACT[o.textContent!.trim()];
    if (k && o.textContent !== t(k)) o.textContent = t(k); // equal text (EN) must not write: a write re-fires the observer
  });
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const s = n.nodeValue ?? '';
    const tr = s.trim();
    if (!tr || n.parentElement?.closest('option,[data-i18n],textarea,script,style')) continue;
    const k = PANEL_I18N_EXACT[tr];
    if (k) {
      const v = s.replace(tr, t(k));
      if (v !== s) n.nodeValue = v;
      continue;
    }
    for (const p in PANEL_I18N_PREFIX)
      if (tr.startsWith(p)) {
        const v = s.replace(p, t(PANEL_I18N_PREFIX[p]!));
        if (v !== s) n.nodeValue = v;
        break;
      }
  }
}

/** Watches #panel; `stateOf()` gives the game state (the open panel is `state.panel`). */
export function mountPanelI18n(panelEl: HTMLElement, stateOf: () => GameState): void {
  const run = () => {
    const st = stateOf();
    const p = st.panel;
    if (p && PANEL_I18N_PANELS.includes(p)) localizePanel(panelEl);
    if (p === 'village') localizeVillage(panelEl, st);
    if (p === 'dialog') localizeDialog(panelEl);
  };
  new MutationObserver(run).observe(panelEl, { childList: true, subtree: true });
}

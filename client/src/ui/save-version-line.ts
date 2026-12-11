/* ==== LIVEOPS ==== S-1ae49a1: the menu's version line («Версия 1.4.0 · <sha>», LEAD's hud) also names the save format
   («· сохранения v4»), so a family can tell which build wrote their file and support can match a .tfsave to a build.
   Added from here when the menu renders; hud.ts is not touched. */
import { SAVE_VERSION } from '@shared/save.ts';

export const SAVE_V_ATTR = 'data-save-v';

export function saveVersionText(v: number, lang: 'ru' | 'en'): string {
  return lang === 'ru' ? `сохранения v${v}` : `saves v${v}`;
}

export function watchSaveVersionLine(lang: () => 'ru' | 'en', menu: HTMLElement | null = document.getElementById('menu')): void {
  if (!menu) return;
  const add = () => {
    const line = menu.querySelector('.ver-line');
    if (!line || line.querySelector(`[${SAVE_V_ATTR}]`)) return;
    const s = document.createElement('span');
    s.setAttribute(SAVE_V_ATTR, String(SAVE_VERSION));
    s.textContent = ` · ${saveVersionText(SAVE_VERSION, lang())}`;
    line.append(s);
  };
  new MutationObserver(add).observe(menu, { childList: true, subtree: true });
  add();
}

/**
 * G125: save-code short preview (WORLD L12 ask) + Paste for Load from code (no window.prompt on iPhone).
 * Observes #menu — does not rewrite Lead/WORLD save handlers; Copy still uses game.state.saveCode.
 */
import type { Game } from '@shared/types.ts';
import { codeFromSaveText } from '@shared/save.ts';
import { L, localToast } from './text.ts';

export interface SaveUi {
  update(game: Game): void;
}

const PREVIEW = 60;

export function mountSaveUi(root: HTMLElement, getGame: () => Game): SaveUi {
  const menu = root.querySelector('#menu') as HTMLElement | null;
  if (!menu) {
    return { update() {} };
  }

  function applyPreview(): void {
    const box = menu.querySelector('#saveBox') as HTMLElement | null;
    // Only touch the box while Export save has opened it (never invent text on a hidden shell after renderMenu)
    if (!box || box.hidden) return;
    const code = getGame().state.saveCode || '';
    if (code.length <= PREVIEW) return;
    const shown = `${code.slice(0, PREVIEW)}… (${code.length})`;
    if (box.textContent === shown) return;
    if (box.textContent === code || (box.textContent?.length ?? 0) >= code.length) {
      box.textContent = shown;
      box.dataset.tfPreview = String(code.length);
      box.title = code.slice(0, 120);
    }
  }

  function ensurePaste(): void {
    if (menu.querySelector('[data-paste-save]')) return;
    const loadBtn = menu.querySelector('[data-m="loadcode"]') as HTMLElement | null;
    if (!loadBtn || !loadBtn.parentElement) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('data-paste-save', '1');
    btn.textContent = L('Вставить код сохранения', 'Paste save code');
    btn.addEventListener('click', async () => {
      try {
        const clip = await navigator.clipboard.readText();
        const code = codeFromSaveText(clip || '');
        if (!code) {
          localToast(L('Буфер пуст или это не код', 'Clipboard empty or not a save code'));
          return;
        }
        getGame().command({ type: 'importSave', code });
        localToast(L('Код вставлен', 'Save code pasted'));
      } catch {
        localToast(L('Нет доступа к буферу — используй «Загрузить код»', 'No clipboard access — use Load from code'));
      }
    });
    loadBtn.insertAdjacentElement('afterend', btn);
  }

  const mo = new MutationObserver(() => {
    applyPreview();
    ensurePaste();
  });
  mo.observe(menu, { childList: true, subtree: true, characterData: true, attributes: true });

  return {
    update() {
      if (menu.hidden) return;
      applyPreview();
      ensurePaste();
    },
  };
}

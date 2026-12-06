/**
 * G158: Rust-style chat dock — last 3 lines in play; tap opens the chat sheet.
 * Replaces the always-modal-only chat surface for live reading.
 */
import type { Game } from '@shared/types.ts';
import { getLocale, t } from '../../i18n';
import { esc } from './text.ts';

export interface ChatDockUi {
  update(game: Game): void;
}

export function mountChatDock(root: HTMLElement, getGame: () => Game): ChatDockUi {
  const dock = document.createElement('button');
  dock.type = 'button';
  dock.id = 'tf-chat-dock';
  dock.className = 'tf-chat-dock';
  dock.hidden = true;
  dock.setAttribute('aria-label', t('menu.chat'));
  root.appendChild(dock);

  dock.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    getGame().command({ type: 'openPanel', panel: 'chat' });
  });

  let sig = '';
  return {
    update(g) {
      const st = g.state;
      // Hide under systems chrome / story cards — play mode only
      if (st.panel || st.dialog || st.quests?.scenes?.length) {
        dock.hidden = true;
        sig = '';
        return;
      }
      const lines = (st.chatLog ?? []).slice(-3);
      const next = `${getLocale()}|${lines.map((m) => `${m.ch ?? 'world'}:${m.from}:${m.text}`).join('¦')}`;
      if (next === sig && !dock.hidden) return;
      sig = next;
      dock.hidden = false;
      if (lines.length === 0) {
        dock.innerHTML = `<span class="tf-chat-dock-empty">${esc(t('chat.dock_hint'))}</span>`;
        return;
      }
      // G172: channel tag W/P
      dock.innerHTML = lines
        .map((m) => {
          const tag = m.ch === 'party' ? 'P' : 'W';
          return `<span class="tf-chat-dock-line"><i class="tf-chat-ch">${tag}</i> <b>${esc(m.from)}</b> ${esc(m.text)}</span>`;
        })
        .join('');
    },
  };
}

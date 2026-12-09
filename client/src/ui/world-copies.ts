/**
 * LEAD SAVE-SAFE-1 stage 2: in the owner's world menu, «Копии до обновлений / Copies before updates».
 * The server keeps the world as it was before each new build (server/world/room-premigrate.ts). Here the owner sees the
 * copies (newest first, with their age) and can put one back: tap the copy → tap again to confirm (like Delete); the
 * current world is kept on the server first, and everybody returns to the start screen to re-enter. PIN as for Delete.
 */
import { L } from '../start/start-ui';
import type { TfClient } from '../net/tf-client';

export interface WorldCopy {
  slot: number;
  from: string;
  to: string;
  at: number;
}

/** "3 ч назад / 3 h ago" for the hub clock stamp; unknown clocks fall back to the date. */
export function ageText(at: number, now: number): string {
  const min = Math.max(0, Math.round((now - at) / 60000));
  if (!Number.isFinite(min)) return '';
  if (min < 2) return L('только что', 'just now');
  if (min < 90) return L(`${min} мин назад`, `${min} min ago`);
  const h = Math.round(min / 60);
  if (h < 36) return L(`${h} ч назад`, `${h} h ago`);
  const d = Math.round(h / 24);
  if (d < 60) return L(`${d} дн. назад`, `${d} d ago`);
  return new Date(at).toLocaleDateString();
}

const short = (b: string): string => (b === 'unknown' ? L('прошлой версии', 'an older version') : b.slice(0, 7));

export function mountWorldCopies(body: HTMLElement, net: TfClient, code: string, pinOf: () => string | undefined, toast: (t: string) => void, rerender: () => void): void {
  const w = window as unknown as { __tfCopies?: Record<string, WorldCopy[]>; __tfCopyArm?: Record<string, number | null> };
  const copies = (w.__tfCopies ||= {})[code];
  const armed = ((w.__tfCopyArm ||= {})[code] ?? null) as number | null;
  const box = document.createElement('div');
  box.className = 's1-copies';
  const head = document.createElement('button');
  head.type = 'button';
  head.className = 's1-act';
  head.id = 's1-copies-btn';
  head.textContent = L('Копии до обновлений', 'Copies before updates');
  head.onclick = () => net.fetchWorldCopies();
  box.appendChild(head);
  if (copies) {
    if (!copies.length) {
      const none = document.createElement('div');
      none.textContent = L('Пока нет копий: они появятся при первом обновлении игры', 'No copies yet: they appear at the next game update');
      box.appendChild(none);
    }
    for (const c of copies) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 's1-act ' + (armed === c.slot ? 'danger' : '');
      b.dataset.copy = String(c.slot);
      b.textContent = armed === c.slot
        ? L('Точно вернуть? Нынешний мир сохранится отдельно', 'Really restore? The current world is kept apart')
        : `${L('Мир до обновления', 'World before update')} ${short(c.to)} · ${ageText(c.at, Date.now())}`;
      b.onclick = () => {
        if (armed !== c.slot) {
          w.__tfCopyArm![code] = c.slot;
          return rerender();
        }
        const pin = pinOf();
        w.__tfCopyArm![code] = null;
        net.restoreWorld(code, c.slot, pin);
        toast(L('Возвращаю мир…', 'Restoring the world…'));
      };
      box.appendChild(b);
    }
  }
  body.appendChild(box);
}

/** Wire once: store the list the server sends and redraw; say so when the restore went through. */
export function wireWorldCopies(net: TfClient, code: () => string | null, toast: (t: string) => void, rerender: () => void): void {
  net.on((e) => {
    const w = window as unknown as { __tfCopies?: Record<string, WorldCopy[]> };
    if (e.k === 'worldCopies') {
      const c = code();
      if (c) ((w.__tfCopies ||= {})[c] = e.copies);
      rerender();
    } else if (e.k === 'restored') {
      toast(L('Мир возвращён. Зайдите в него заново', 'World restored. Please re-enter it'));
    }
  });
}

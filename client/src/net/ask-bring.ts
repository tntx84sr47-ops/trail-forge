/**
 * LIVEOPS S-679472b «ask to bring it» (parent side). LEAD's member list (client/src/ui/panels/member-storage.ts) is
 * read-only; in an online room a tap on one of the member's things now asks them to bring it (hub relays, her phone
 * shows «Папа просит: Топор»; replies come back as notices, see notice-toast.ts). The list file is not edited: one
 * delegated listener here, plus a one-line hint under the member's name.
 */
import type { Game } from '@shared/types.ts';
import { acct } from '@shared/market.ts';
import { storageView } from '@shared/storage-view.ts';
import { t } from '../i18n';
import { nameOf } from '../ui/panels/text';
import { canAsk, pickAskItem } from './ask-pick';

interface Net { room: unknown; playerId: string | null; askBring(to: string, item: string): void }

const HINT = 'tf-ask-hint';

function candidates(g: Game, pid: string): string[] {
  const out = new Set<string>();
  for (const r of acct(g.state, pid)?.inventory ?? []) out.add(r.id);
  const v = storageView(g.state, pid);
  for (const l of v.saddlebag?.items ?? []) out.add(l.item);
  for (const r of v.villages) for (const l of r.waiting) out.add(l.item);
  return [...out];
}

export function mountAskBring(net: Net, getGame: () => Game, doc: Document = document): void {
  const st = doc.createElement('style');
  st.textContent = `[data-ms-who] .ms-it{cursor:pointer}
[data-ms-who].tf-can-ask .ms-it{border-bottom:1px dashed rgba(243,210,122,.6)}
.${HINT}{margin:2px 0 6px;font:600 13px Outfit,system-ui,sans-serif;color:#f3d27a}`;
  doc.head.appendChild(st);

  doc.addEventListener('click', (e) => {
    const chip = (e.target as HTMLElement | null)?.closest?.<HTMLElement>('[data-ms-who] .ms-it');
    const box = chip?.closest<HTMLElement>('[data-ms-who]');
    const pid = box?.dataset.msWho ?? '';
    if (!chip || !canAsk(net.room, net.playerId, pid)) return;
    const item = pickAskItem(chip.title, candidates(getGame(), pid), nameOf);
    if (item) net.askBring(pid, item);
  });

  // the hint line, only where asking works (online, another member's list)
  const mark = () => {
    doc.querySelectorAll<HTMLElement>('[data-ms-who]').forEach((box) => {
      const on = canAsk(net.room, net.playerId, box.dataset.msWho ?? '');
      box.classList.toggle('tf-can-ask', on);
      const have = box.querySelector(`.${HINT}`);
      if (on && !have) {
        const h = doc.createElement('div');
        h.className = HINT;
        h.textContent = '🙏 ' + t('liveops.ask_hint');
        box.querySelector('.ms-head')?.after(h);
      } else if (!on && have) have.remove();
    });
  };
  // the hud rewrites text every frame: look at most every 250 ms, and only when something changed
  let queued = false;
  const kick = () => {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; mark(); }, 250);
  };
  new MutationObserver(kick).observe(doc.body, { childList: true, subtree: true });
}

/** LIVEOPS S-5951608: wires adults-only.ts to the game's net client (toast + leave). */
import type { NetEvent } from './tf-client';
import { t } from '../i18n';
import { adultsOnlyArtToast as localToast } from '../render/gfx/adults-only-art';
import { adultsOnlyAction, ADULTS_ONLY, LEAVE_AFTER_MS } from './adults-only';

export const HOLD_KEY = 'tf_e2e_hold_leave';

export interface AdultsOnlyHooks {
  inNetWorld: () => boolean;
  panel: () => string | null;
  store: Pick<Storage, 'removeItem'>;
  noticeKey: string;
  leave: () => void;
}

export function watchAdultsOnly(net: { on(fn: (e: NetEvent) => void): unknown }, h: AdultsOnlyHooks): void {
  let leaving = false;
  net.on((e) => {
    const a = adultsOnlyAction(e as { k: string; code?: string }, { inNetWorld: h.inNetWorld(), panel: h.panel() });
    if (a === 'none' || leaving) return;
    const text = t('toast.mp_hardcore_adults_only.kid'); // only non-adult profiles are ever refused: child wording
    localToast(text, a === 'leave' ? LEAVE_AFTER_MS + 2000 : 5000);
    if (a !== 'leave') return;
    leaving = true;
    h.store.removeItem('tf_room');
    try { sessionStorage.setItem(h.noticeKey, ADULTS_ONLY); } catch { /* private mode */ }
    // e2e only: a test holds the reload with this session flag to photograph the plate (software GPU screenshots take seconds)
    const go = () => { try { if (navigator.webdriver && sessionStorage.getItem(HOLD_KEY)) { localToast(text, 2000); return void setTimeout(go, 300); } } catch { /* none */ } h.leave(); };
    setTimeout(go, LEAVE_AFTER_MS);
  });
}

/** LIVEOPS S-fdae4b7: installs broken-worn-css.ts and keeps the tag's word in the current language. */
import { t } from '../i18n';
import { BROKEN_FAMILY_VAR, BROKEN_VAR, BROKEN_WORN_CSS_ID, brokenWornCss, cssWord } from './broken-worn-css';
import { activeToolBroken, brokenHotbarSlots, FIRE_BUTTONS, fireRefusedSlot, FLASH_MS, HOTBAR_FLASH_CSS, hotbarBrokenCss, IN_HAND_BUTTONS, repairKeyOnTap, WORN_SLOT, wornRepairKey } from './hotbar-broken';
import { CHAT_FOLD_CSS_ID, CHAT_ROWS, chatFoldCss, hasMore } from './chat-fold-css';

function setWord(root: HTMLElement) {
  root.style.setProperty(BROKEN_VAR, cssWord(t('items.broken')));
  root.style.setProperty(BROKEN_FAMILY_VAR, cssWord(t('liveops.broken_family'))); // S-01c8feb, used under #hud.family
}

/** Installs the style once and keeps the tag's word in the current language. Safe to call twice. */
export function installBrokenWorn(doc: Document = document): void {
  if (doc.getElementById(BROKEN_WORN_CSS_ID)) return;
  const st = doc.createElement('style');
  st.id = BROKEN_WORN_CSS_ID;
  st.textContent = brokenWornCss();
  doc.head.appendChild(st);
  const root = doc.documentElement;
  setWord(root);
  new MutationObserver(() => setWord(root)).observe(root, { attributes: true, attributeFilter: ['lang'] });
  watchWornRepairTap(doc); // S-d5c927f
}

/** LIVEOPS S-d5c927f: in Family a tap on a worn slot with a broken piece opens Repair on it (capture phase: the hud's
 *  own handler, which would take the piece off, never sees that click). Other modes are unchanged. */
export function watchWornRepairTap(doc: Document = document): void {
  doc.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement | null)?.closest?.<HTMLElement>(WORN_SLOT);
    if (!el) return;
    const family = !!doc.getElementById('hud')?.classList.contains('family');
    const key = wornRepairKey({ gear: el.dataset.gear, slot: el.dataset.slot, broken: !!el.querySelector('.it-ico.broken') }, family);
    if (key === null) return;
    e.stopPropagation();
    e.preventDefault();
    const host = el.parentElement ?? doc.body;
    setTimeout(() => {
      const opener = doc.createElement('button');
      opener.hidden = true;
      opener.dataset.itemsRepair = key;
      host.appendChild(opener);
      opener.click();
      opener.remove();
    }, 0);
  }, true);
}

/** LIVEOPS S-700cfb2: marks play-mode hotbar buttons (`#hotbar .hb[data-h]`) whose tool is broken; the hud re-renders the
 *  hotbar only when its items change, so the marks are re-applied on every re-render and every 400 ms (wear changes). */
export function watchHotbarBroken(getState: () => Parameters<typeof brokenHotbarSlots>[0] | null | undefined, doc: Document = document): void {
  const st = doc.createElement('style');
  st.id = 'tf-hotbar-broken-css';
  if (doc.getElementById(st.id)) return;
  st.textContent = hotbarBrokenCss(BROKEN_VAR) + HOTBAR_FLASH_CSS;
  doc.head.appendChild(st);
  const mark = (b: HTMLElement, on: boolean) => {
    if (on !== b.hasAttribute('data-broken')) b.toggleAttribute('data-broken', on);
    const lbl = on ? t('items.broken') : null;
    if (on && b.getAttribute('aria-description') !== lbl) b.setAttribute('aria-description', lbl!);
    else if (!on && b.hasAttribute('aria-description')) b.removeAttribute('aria-description');
  };
  const apply = () => {
    const bar = doc.getElementById('hotbar');
    const s = getState();
    if (!bar || !s) return;
    const inHand = activeToolBroken(s as Parameters<typeof activeToolBroken>[0]); // S-a9b3ec7: Aim / Fire too
    doc.querySelectorAll<HTMLElement>(IN_HAND_BUTTONS).forEach((b) => mark(b, inHand));
    const bad = new Set(brokenHotbarSlots(s));
    const fl = flash && (performance.now() < flash.until || holdFlash()) ? flash.slot : -1;
    bar.querySelectorAll<HTMLElement>('.hb[data-h]').forEach((b) => {
      mark(b, bad.has(Number(b.dataset.h)));
      const on = Number(b.dataset.h) === fl;
      if (on !== b.hasAttribute('data-flash')) b.toggleAttribute('data-flash', on);
    });
  };
  // S-278aeb0: Fire with a broken sling / lasso (refused, COMBAT says «нажми на неё внизу ещё раз») flashes that slot red.
  let flash: { slot: number; until: number } | null = null;
  const holdFlash = () => !!doc.defaultView?.navigator.webdriver && doc.defaultView.localStorage.getItem('tf_e2e_hold_flash') === '1'; // e2e shot only
  doc.addEventListener('pointerdown', (e) => {
    if (!(e.target as HTMLElement | null)?.closest?.(FIRE_BUTTONS)) return;
    const s = getState() as Parameters<typeof fireRefusedSlot>[0] | null | undefined;
    const slot = s ? fireRefusedSlot(s) : null;
    if (slot === null) return;
    const bar = doc.getElementById('hotbar');
    bar?.querySelector(`.hb[data-h="${slot}"]`)?.removeAttribute('data-flash'); // a new tap restarts the pulses
    void bar?.offsetWidth;
    flash = { slot, until: performance.now() + FLASH_MS };
    apply();
    setTimeout(apply, FLASH_MS + 30);
  }, true);
  setInterval(apply, 400);
  const hook = () => {
    const bar = doc.getElementById('hotbar');
    if (!bar) return void setTimeout(hook, 500);
    new MutationObserver(apply).observe(bar, { childList: true });
    // S-d911d1c: a second tap on the active broken slot opens the repair overlay (items-ui listens for [data-items-repair]).
    // Capture phase: pointerdown runs before the hud's own handler picks the slot, so "was it already active" is still
    // true there; the window opens on that tap's click (opening at pointerdown let the trailing click hit the backdrop).
    let pending: string | null = null;
    bar.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('.hb[data-h]');
      const s = getState() as (Parameters<typeof repairKeyOnTap>[0] & { hotbarIndex?: number }) | null | undefined;
      pending = b && s ? repairKeyOnTap(s, Number(b.dataset.h), s.hotbarIndex === Number(b.dataset.h)) : null;
    }, true);
    bar.addEventListener('click', () => {
      const key = pending;
      pending = null;
      if (key === null) return;
      setTimeout(() => {
        const opener = doc.createElement('button');
        opener.hidden = true;
        opener.dataset.itemsRepair = key;
        (bar.parentElement ?? doc.body).appendChild(opener);
        opener.click();
        opener.remove();
      }, 0);
    }, true);
    apply();
  };
  hook();
}

/** LIVEOPS S-31860ac: phrase + emoji rows above the chat log (chat-fold-css.ts). Safe to call twice. */
export function installChatFold(doc: Document = document): void {
  if (doc.getElementById(CHAT_FOLD_CSS_ID)) return;
  const st = doc.createElement('style');
  st.id = CHAT_FOLD_CSS_ID;
  st.textContent = chatFoldCss();
  doc.head.appendChild(st);
  // S-6526541: mark the rows that have more to the right (on render, on scroll, on resize).
  const mark = () => doc.querySelectorAll<HTMLElement>(CHAT_ROWS).forEach((el) => el.toggleAttribute('data-more', hasMore(el)));
  doc.addEventListener('scroll', (e) => { if ((e.target as Element | null)?.matches?.(CHAT_ROWS)) mark(); }, true);
  doc.defaultView?.addEventListener('resize', mark);
  const hook = () => {
    const panel = doc.getElementById('panel');
    if (!panel) return void setTimeout(hook, 500);
    new MutationObserver(() => requestAnimationFrame(mark)).observe(panel, { childList: true, subtree: true });
  };
  hook();
}

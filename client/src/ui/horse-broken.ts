/**
 * WORLD S-5488549 (LIVEOPS idea): a broken piece of horse gear must be as obvious in the Stable as a broken tool on the hotbar.
 * Before: a worn stirrup or horseshoe at 0 condition only had a 3 px red sliver at the bottom of its slot — a child could not
 * tell why the horse got slower. Now the slot gets the same red frame and red «Сломано» / "Broken" tag as the Worn tab
 * (LIVEOPS broken-worn-css.ts): the word comes from the same CSS variable, so it follows the language switch.
 * Pure (no DOM / i18n at import) so root tests can load it; stable-ui.ts calls `markBrokenHorseSlots` after each render.
 * Nothing changes rules: broken gear stays on the horse and is always repairable (CLAUDE.md).
 */
import { BROKEN_VAR } from './broken-worn-css';

export const HORSE_BROKEN_CSS_ID = 'tf-horse-broken-css';

/** One worn horse-gear row as `horseSheet(h).worn[slot]` gives it. */
export interface WornGear {
  cond?: number;
  max?: number;
}

/** Broken = it has a known condition and that condition is 0 (tack with no recorded wear counts as whole). */
export function horseGearBroken(w: WornGear | null | undefined): boolean {
  return !!w && typeof w.cond === 'number' && w.cond <= 0 && (w.max ?? 1) > 0;
}

/** The slots (by `data-slot`) whose worn piece is broken. */
export function brokenHorseSlots(worn: Partial<Record<string, WornGear | null | undefined>>): string[] {
  return Object.keys(worn).filter((k) => horseGearBroken(worn[k]));
}

export function horseBrokenCss(): string {
  const on = '#tf-horse-stable .st-slot[data-broken]';
  return `
${on} { border-color: #e0453a !important; box-shadow: 0 0 0 1px #e0453a, 0 0 8px rgba(224,69,58,.45); }
${on} .st-ico { filter: grayscale(.6); opacity: .8; }
${on}::after { content: var(${BROKEN_VAR}, "!"); position: absolute; top: -7px; left: 50%; transform: translateX(-50%); z-index: 2; pointer-events: none;
  padding: 1px 5px; border-radius: 6px; background: #e0453a; color: #fff; font: 700 9px/1.25 Outfit, sans-serif;
  letter-spacing: .2px; max-width: calc(100% - 40px); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
`;
}

/** Marks the rendered slots (`.st-slot[data-slot]`) under `root`: `data-broken` on, plus the word for screen readers. */
export function markBrokenHorseSlots(root: ParentNode, worn: Partial<Record<string, WornGear | null | undefined>>, word: string): void {
  const bad = new Set(brokenHorseSlots(worn));
  root.querySelectorAll<HTMLElement>('.st-slot[data-slot]').forEach((b) => {
    const on = bad.has(b.dataset.slot ?? '');
    b.toggleAttribute('data-broken', on);
    if (on) b.setAttribute('aria-description', word);
    else b.removeAttribute('aria-description');
  });
}

/* ---- S-020bc54: the mount bar tells you a piece just broke (the Stable is one tap deeper, behind a folded chip) ---- */

export const HORSE_ALERT_CSS_ID = 'tf-horse-gear-alert-css';

/** A broken piece's identity: slot + uid (or item id), so a repaired-then-broken-again piece alerts again. */
export function brokenGearKeys(worn: Partial<Record<string, (WornGear & { id?: string; uid?: string }) | null | undefined>>): string[] {
  return brokenHorseSlots(worn).map((s) => `${s}:${worn[s]?.uid ?? worn[s]?.id ?? ''}`);
}

/**
 * Seen-set bookkeeping (pure, mutates `seen`): opening the Stable marks every broken piece as seen; a piece that is whole again
 * leaves the set (it alerts again when it breaks again). Returns true while some broken piece has not been seen in the Stable.
 */
export function gearAlert(seen: Set<string>, brokenKeys: readonly string[], stableOpen: boolean): boolean {
  const now = new Set(brokenKeys);
  for (const k of [...seen]) if (!now.has(k)) seen.delete(k);
  if (stableOpen) for (const k of now) seen.add(k);
  return brokenKeys.some((k) => !seen.has(k));
}

export function horseAlertCss(): string {
  const on = '.tf-horse-aa button[data-gear-broken]';
  return `
${on} { border-color: #e0453a !important; color: #fff; background: rgba(150, 40, 32, .6); animation: tf-horse-gear-pulse 1.1s ease-in-out infinite; }
@keyframes tf-horse-gear-pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(224, 69, 58, 0); } 50% { box-shadow: 0 0 0 4px rgba(224, 69, 58, .55); } }
@media (prefers-reduced-motion: reduce) { ${on} { animation: none; } }
.tf-horse-aa button[data-gear-count] { position: relative; }
.tf-horse-aa button[data-gear-count]::after { content: attr(data-gear-count); position: absolute; top: -6px; right: -6px; min-width: 16px; height: 16px;
  padding: 0 3px; box-sizing: border-box; border-radius: 8px; background: #e0453a; color: #fff; font: 700 10px/16px Outfit, sans-serif; text-align: center; pointer-events: none; }
`;
}

/** S-422c7db: the badge text for n broken pieces — nothing for 0 or 1 (the red frame already says one), «2»…«8» otherwise. */
export function gearCountBadge(n: number): string {
  return n >= 2 ? String(Math.min(n, 8)) : '';
}

const seenByHorse = new Map<string, Set<string>>();

/**
 * Called from the mount bar every update: the folded «🐴 Конь» chip and the 🐎 Stable button pulse red while a horse-gear piece is
 * broken and not yet looked at in the Stable. `word` is the screen-reader text («Сломано» / "Broken").
 */
export function markHorseGearAlert(bar: HTMLElement, horseId: string, worn: Parameters<typeof brokenGearKeys>[0], stableOpen: boolean, word: string): boolean {
  const doc = bar.ownerDocument;
  if (!doc.getElementById(HORSE_ALERT_CSS_ID)) {
    const st = doc.createElement('style');
    st.id = HORSE_ALERT_CSS_ID;
    st.textContent = horseAlertCss();
    doc.head.appendChild(st);
  }
  let seen = seenByHorse.get(horseId);
  if (!seen) seenByHorse.set(horseId, (seen = new Set()));
  const keys = brokenGearKeys(worn);
  const on = gearAlert(seen, keys, stableOpen);
  // S-422c7db: «2» on the 🐎 button when two or more pieces are broken (stays after the Stable was opened: it is a count, not a call)
  const st = bar.querySelector<HTMLElement>('[data-ha="stable"]');
  const n = gearCountBadge(keys.length);
  if (st && (st.getAttribute('data-gear-count') ?? '') !== n) { if (n) st.setAttribute('data-gear-count', n); else st.removeAttribute('data-gear-count'); }
  for (const sel of ['[data-ha="toggle"]', '[data-ha="stable"]']) {
    const b = bar.querySelector<HTMLElement>(sel);
    if (!b || b.hasAttribute('data-gear-broken') === on) continue;
    b.toggleAttribute('data-gear-broken', on);
    if (on) b.setAttribute('aria-description', word);
    else b.removeAttribute('aria-description');
  }
  // S-f888053: the Stable just opened while something is broken → select the first broken slot (its «put on» list shows)
  const was = openBefore.get(bar) ?? false;
  openBefore.set(bar, stableOpen);
  if (stableOpen && !was && keys.length) {
    const slot = bar.ownerDocument.querySelector<HTMLElement>('#tf-horse-stable [data-slot][data-broken]');
    if (slot && !slot.classList.contains('sel')) slot.click();
  }
  return on;
}

const openBefore = new WeakMap<HTMLElement, boolean>();

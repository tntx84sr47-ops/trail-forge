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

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
  uid?: string;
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
${on}::after { content: var(${FAMILY_WORD_VAR}, var(${BROKEN_VAR}, "!")); position: absolute; top: -7px; left: 50%; transform: translateX(-50%); z-index: 2; pointer-events: none;
  padding: 1px 5px; border-radius: 6px; background: #e0453a; color: #fff; font: 700 9px/1.25 Outfit, sans-serif;
  letter-spacing: .2px; max-width: calc(100% - 40px); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#tf-horse-stable .st-slot .st-fix { margin-left: auto; flex: none; padding: 5px 8px; min-height: 28px; display: inline-flex; align-items: center;
  border-radius: 8px; background: #e0453a; color: #fff; font: 700 11px/1 Outfit, sans-serif; white-space: nowrap; cursor: pointer; }
#tf-horse-stable .st-slot .st-fix-hint { position: relative; box-shadow: 0 0 0 2px #ffd36a; }
#tf-horse-stable .st-slot .st-fix-hint::before { content: "👇"; position: absolute; left: 50%; bottom: 100%; transform: translateX(-50%); font-size: 18px; line-height: 1;
  pointer-events: none; animation: tf-fix-hint 1.2s ease-in-out infinite; }
@keyframes tf-fix-hint { 0%, 100% { transform: translate(-50%, 0); } 50% { transform: translate(-50%, -5px); } }
@media (prefers-reduced-motion: reduce) { #tf-horse-stable .st-slot .st-fix-hint::before { animation: none; } }
`;
}

/** Marks the rendered slots (`.st-slot[data-slot]`) under `root`: `data-broken` on, plus the word for screen readers. */
export function markBrokenHorseSlots(root: ParentNode, worn: Partial<Record<string, WornGear | null | undefined>>, word: string): void {
  const bad = new Set(brokenHorseSlots(worn));
  const chipWord = word;
  // S-8e8a72d: Family mode says «Нужен ремонт» / "Needs repair" on the tag (and to screen readers) instead of «Сломано»
  const doc = (root as Node).ownerDocument ?? (root as Document);
  const soft = slotTagWord(!!doc?.querySelector?.('#hud.family'), localeOfWord(word));
  const host = root as HTMLElement;
  if (host.style) {
    if (soft) host.style.setProperty(FAMILY_WORD_VAR, JSON.stringify(soft));
    else host.style.removeProperty(FAMILY_WORD_VAR);
  }
  if (soft) word = soft;
  root.querySelectorAll<HTMLElement>('.st-slot[data-slot]').forEach((b) => {
    const on = bad.has(b.dataset.slot ?? '');
    b.toggleAttribute('data-broken', on);
    if (on) b.setAttribute('aria-description', word);
    else b.removeAttribute('aria-description');
    markFixChip(b, on ? worn[b.dataset.slot ?? '']?.uid : undefined, chipWord);
  });
  installFixClick(root);
}

/* ---- S-8e8a72d: the softer Family word on the Stable's slot tag ---- */

export const FAMILY_WORD_VAR = '--tf-horse-broken-family';

/** Pure: Family → «Нужен ремонт» / "Needs repair"; any other mode → null (the shared «Сломано» / "Broken" stays). */
export function slotTagWord(family: boolean, locale: 'ru' | 'en'): string | null {
  if (!family) return null;
  return locale === 'en' ? 'Needs repair' : 'Нужен ремонт';
}

/** S-184f542, pure: the screen-reader word of the mount-bar alert — the soft Family word, else the word the bar passed in. */
export function alertWord(family: boolean, word: string): string {
  return slotTagWord(family, localeOfWord(word)) ?? word;
}

/* ---- S-751d910: a «🔧 Починить» chip on the broken slot — off the horse (same uid, into the bag) and straight into repair ---- */

/** The chip's words (RU/EN). Pure. */
export function fixChipText(locale: string): string {
  return locale === 'en' ? '🔧 Repair' : '🔧 Починить';
}

/** The repair-window key for a piece once it is back in the bag, or null when it has no uid (old saves: no chip). Pure. */
export function fixRepairKey(uid: string | undefined): string | null {
  return uid ? 'u:' + uid : null;
}

/** The Stable passes t('items.broken') in the current language; Cyrillic there means RU (keeps this file free of i18n imports). Pure. */
export function localeOfWord(word: string): 'ru' | 'en' {
  return /[а-яё]/i.test(word) ? 'ru' : 'en';
}

/** One chip per broken slot that the player may take off (LEAD renders `[data-off]` only for those). */
function markFixChip(slot: HTMLElement, uid: string | undefined, word: string): void {
  let chip = slot.querySelector<HTMLElement>('.st-fix');
  const show = !!uid && !!slot.querySelector('[data-off]');
  if (!show) { chip?.remove(); return; }
  if (!chip) {
    chip = slot.ownerDocument.createElement('span');
    chip.className = 'st-fix';
    chip.setAttribute('role', 'button');
    slot.appendChild(chip);
  }
  chip.dataset.hbfix = uid!;
  chip.textContent = fixChipText(localeOfWord(word));
  const doc = slot.ownerDocument;
  chip.classList.toggle('st-fix-hint', showFixHint(!!doc.querySelector('#hud.family'), readFlag(doc, FIX_HINT_KEY)));
}

/* ---- S-2832a01: Family mode — a gentle bouncing 👇 over the chip until the first tap on it (device-local flag) ---- */

export const FIX_HINT_KEY = 'tf.horseFixHintDone';

/** Pure: the hint shows only in Family mode and only until the chip has been tapped once on this device. */
export function showFixHint(family: boolean, done: boolean): boolean {
  return family && !done;
}

function readFlag(doc: Document, key: string): boolean {
  try { return doc.defaultView?.localStorage.getItem(key) === '1'; } catch { return false; }
}

function writeFlag(doc: Document, key: string): void {
  try { doc.defaultView?.localStorage.setItem(key, '1'); } catch { /* private mode: the hint simply shows again next time */ }
}

const fixWired = new WeakSet<object>();

/** Capture-phase so the Stable's own click (select slot) does not run first; it opens repair the way the hotbar does. */
function installFixClick(root: ParentNode): void {
  if (fixWired.has(root) || !(root as Element).addEventListener) return;
  fixWired.add(root);
  const el = root as HTMLElement;
  el.addEventListener('click', (e) => {
    const chip = (e.target as HTMLElement).closest<HTMLElement>('.st-fix[data-hbfix]');
    if (!chip || !el.contains(chip)) return;
    e.stopPropagation();
    e.preventDefault();
    const uid = chip.dataset.hbfix!;
    const key = fixRepairKey(uid);
    writeFlag(el.ownerDocument, FIX_HINT_KEY);
    chip.closest('.st-slot')?.querySelector<HTMLElement>('[data-off]')?.click();
    // Taking it off failed (the game says why): the same piece is still on the horse — do not open repair on nothing.
    if (!key || el.querySelector(`.st-fix[data-hbfix="${CSS.escape(uid)}"]`)) return;
    el.querySelector<HTMLElement>('[data-stx]')?.click();
    const doc = el.ownerDocument;
    setTimeout(() => {
      const opener = doc.createElement('button');
      opener.hidden = true;
      opener.dataset.itemsRepair = key;
      (doc.getElementById('hotbar')?.parentElement ?? doc.body).appendChild(opener);
      opener.click();
      opener.remove();
    }, 0);
  }, true);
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
export function gearAlert(seen: Set<string>, brokenKeys: readonly string[], stableOpen: boolean, occupied?: ReadonlySet<string>): boolean {
  const now = new Set(brokenKeys);
  // S-3bed061: with `occupied`, only a slot that holds a piece again (repaired / swapped) forgets — an empty slot (gear not loaded
  // yet after a reload, or the piece is in the bag for repair) keeps what was seen.
  for (const k of [...seen]) if (!now.has(k) && (!occupied || occupied.has(k.split(':')[0]!))) seen.delete(k);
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

/* ---- S-3bed061: the seen set survives a reload (device-local, per horse; a cosmetic flag, so it stays out of the save file) ---- */

export const HORSE_SEEN_PREFIX = 'tf.horseGearSeen.';

/** The stored list → a clean key list (bad JSON or junk → empty; at most 16 keys: a horse has 8 slots). Pure. */
export function parseSeen(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string' && k.length < 120).slice(0, 16) : [];
  } catch {
    return [];
  }
}

function storeOf(doc: Document): Storage | null {
  try { return doc.defaultView?.localStorage ?? null; } catch { return null; }
}

function loadSeen(doc: Document, horseId: string): Set<string> {
  try { return new Set(parseSeen(storeOf(doc)?.getItem(HORSE_SEEN_PREFIX + horseId))); } catch { return new Set(); }
}

function saveSeen(doc: Document, horseId: string, seen: Set<string>): void {
  try {
    const st = storeOf(doc);
    if (!st) return;
    if (seen.size) st.setItem(HORSE_SEEN_PREFIX + horseId, JSON.stringify([...seen]));
    else st.removeItem(HORSE_SEEN_PREFIX + horseId);
  } catch { /* private mode / full storage: the alert just comes back after a reload */ }
}

/**
 * Called from the mount bar every update: the folded «🐴 Конь» chip and the 🐎 Stable button pulse red while a horse-gear piece is
 * broken and not yet looked at in the Stable. `word` is the screen-reader text («Сломано» / "Broken").
 */
export function markHorseGearAlert(bar: HTMLElement, horseId: string, worn: Parameters<typeof brokenGearKeys>[0], stableOpen: boolean, word: string): boolean {
  const doc = bar.ownerDocument;
  // S-184f542: Family mode says «Нужен ремонт» / "Needs repair" to screen readers too (same as the Stable and Worn tags)
  word = alertWord(!!doc.querySelector('#hud.family'), word);
  if (!doc.getElementById(HORSE_ALERT_CSS_ID)) {
    const st = doc.createElement('style');
    st.id = HORSE_ALERT_CSS_ID;
    st.textContent = horseAlertCss();
    doc.head.appendChild(st);
  }
  let seen = seenByHorse.get(horseId);
  if (!seen) seenByHorse.set(horseId, (seen = loadSeen(doc, horseId)));
  const keys = brokenGearKeys(worn);
  const before = [...seen].join('\n');
  const occupied = new Set(Object.keys(worn).filter((k) => !!worn[k]));
  const on = gearAlert(seen, keys, stableOpen, occupied);
  if ([...seen].join('\n') !== before) saveSeen(doc, horseId, seen);
  // S-422c7db: «2» on the 🐎 button when two or more pieces are broken (stays after the Stable was opened: it is a count, not a call)
  const st = bar.querySelector<HTMLElement>('[data-ha="stable"]');
  const n = gearCountBadge(keys.length);
  if (st && (st.getAttribute('data-gear-count') ?? '') !== n) { if (n) st.setAttribute('data-gear-count', n); else st.removeAttribute('data-gear-count'); }
  for (const sel of ['[data-ha="toggle"]', '[data-ha="stable"]']) {
    const b = bar.querySelector<HTMLElement>(sel);
    if (!b) continue;
    if (b.hasAttribute('data-gear-broken') !== on) b.toggleAttribute('data-gear-broken', on);
    if (!on) { if (b.hasAttribute('aria-description')) b.removeAttribute('aria-description'); }
    else if (b.getAttribute('aria-description') !== word) b.setAttribute('aria-description', word); // the word changes with mode / language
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

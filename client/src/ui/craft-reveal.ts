/** LEAD CRAFT-2 stage 3a (owner 2026-12-07: "crafting must feel important"): a crafted graded item gets its moment.
 *  A card rises in the middle-top of the screen: the item, its name, the grade in words and colour, a light sweep and
 *  rays for Epic / Legendary. Batches show one card "×N". 1.8 s (2.6 s for Legendary), a tap closes it, never blocks play.
 *  Listens to the existing `toast.crafted_grade` event (ITEMS) — no game rule changes. */
import { t } from '../i18n/index.ts';
import { itemIcon, GRADE_COLORS, gradeName, ensureItemsCss } from './panels/items-art.ts';

type Ev = { type: string; key?: string; args?: Record<string, unknown> };
const itemName = (id: string): string => { const k = 'item.' + id; const v = t(k); return v !== k ? v : id; };
let card: HTMLDivElement | null = null;
let hideT = 0;
let last = { item: '', g: -1, n: 0, at: 0 };

const CSS = `
#tf-craft-reveal { position: fixed; left: 50%; top: 24%; transform: translate(-50%, 0); z-index: 9000; display: none;
  pointer-events: auto; min-width: 220px; padding: 12px 18px 12px 12px; gap: 12px; align-items: center; border-radius: 14px;
  background: linear-gradient(90deg, var(--gb), #0d130e 70%); border: 1px solid var(--gc); box-shadow: 0 0 22px var(--gs);
  overflow: hidden; font-family: inherit; color: #f3ead2; }
#tf-craft-reveal.on { display: flex; animation: tfcr-pop .35s cubic-bezier(.2,1.4,.4,1); }
#tf-craft-reveal .cr-sweep { position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(105deg, transparent 35%, rgba(255,255,255,.28) 50%, transparent 65%); transform: translateX(-120%); animation: tfcr-sweep 1s .15s ease-out forwards; }
#tf-craft-reveal .cr-rays { position: absolute; left: 36px; top: 50%; width: 160px; height: 160px; margin: -80px 0 0 -80px; pointer-events: none; opacity: .7;
  background: repeating-conic-gradient(var(--gs) 0 8deg, transparent 8deg 22deg); animation: tfcr-spin 6s linear infinite; }
#tf-craft-reveal .cr-tx { position: relative; display: grid; gap: 2px; }
#tf-craft-reveal .cr-made { font-size: 12px; opacity: .8; }
#tf-craft-reveal .cr-nm { font-size: 17px; font-weight: 700; }
#tf-craft-reveal .cr-g { font-size: 13px; color: var(--gc); font-weight: 700; letter-spacing: .02em; }
#tf-craft-reveal .it-ico { position: relative; }
@keyframes tfcr-pop { from { transform: translate(-50%, 10px) scale(.92); } to { transform: translate(-50%, 0) scale(1); } }
@keyframes tfcr-sweep { to { transform: translateX(120%); } }
@keyframes tfcr-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { #tf-craft-reveal.on, #tf-craft-reveal .cr-sweep, #tf-craft-reveal .cr-rays { animation: none; } }
`;

function ensure(): HTMLDivElement {
  if (card) return card;
  ensureItemsCss();
  ensureItemsCss('tf-craft-reveal-css', CSS);
  card = document.createElement('div');
  card.id = 'tf-craft-reveal';
  card.setAttribute('role', 'status');
  card.addEventListener('pointerdown', (e) => { e.stopPropagation(); hide(); });
  document.body.appendChild(card);
  return card;
}

function hide(): void {
  if (!card) return;
  card.classList.remove('on');
  window.clearTimeout(hideT);
}

/** Feed every game event; only the graded-craft toast shows a card. */
export function craftReveal(ev: Ev): void {
  if (ev.type !== 'toast' || !ev.key?.startsWith('toast.crafted_grade')) return;
  const item = String(ev.args?.item ?? '');
  const g = Math.max(0, Math.min(4, Math.floor(Number(ev.args?.grade ?? 0)))) as 0 | 1 | 2 | 3 | 4;
  if (!item) return;
  const now = performance.now();
  const same = last.item === item && last.g === g && now - last.at < 2500;
  last = { item, g, n: same ? last.n + 1 : 1, at: now };
  const el = ensure();
  el.className = `g${g}`;
  const c = GRADE_COLORS[g];
  el.style.setProperty('--gc', c);
  el.style.setProperty('--gb', c + '4d'); // ~30 % tint
  el.style.setProperty('--gs', c + '73'); // ~45 % glow
  el.innerHTML = `${g >= 3 ? '<span class="cr-rays"></span>' : ''}<span class="cr-sweep"></span>${itemIcon({ id: item, qty: 1, g } as never, 48)}<span class="cr-tx"><span class="cr-made">${t('craft.reveal.made')}${last.n > 1 ? ` ×${last.n}` : ''}</span><span class="cr-nm">${itemName(item)}</span><span class="cr-g">${'★'.repeat(g + 1)} ${gradeName(g)}</span></span>`;
  void el.offsetWidth; // restart the entrance
  el.classList.add('on');
  window.clearTimeout(hideT);
  if (!(window as unknown as { __tfRevealHold?: boolean }).__tfRevealHold) hideT = window.setTimeout(hide, g >= 4 ? 2600 : 1800); // tests may hold it for a screenshot
}

/**
 * CRAFT-2 stage 6 (LEAD, T-46): the focus ring. While a graded piece is being made, three small pips show the three marks (filled =
 * hit); when a mark is open a big round "Focus" button pulses — tap it. Nothing is required: ignore it and the craft is unchanged.
 * Child profile: the game focuses by itself, so only a calm sparkle row shows. The server judges the tap (shared/craft-focus.ts).
 */
import type { Game } from '@shared/types.ts';
import { RECIPES } from '@shared/data.ts';
import { focusEligible, focusOpen, FOCUS_MARKS } from '@shared/craft-focus.ts';
import { getLocale } from '../i18n/index.ts';

const CSS = `
#tf-focus { position: fixed; left: 50%; bottom: 36%; transform: translateX(-50%); z-index: 70; display: none; flex-direction: column; align-items: center; gap: 6px; pointer-events: none; }
#tf-focus.on { display: flex; }
#tf-focus .pips { display: flex; gap: 6px; padding: 3px 8px; border-radius: 10px; background: rgba(12,16,12,.6); }
#tf-focus .pips i { width: 10px; height: 10px; border-radius: 50%; border: 1px solid #c4a15a; background: transparent; }
#tf-focus .pips i.hit { background: #e6c46e; box-shadow: 0 0 6px #e6c46e; }
#tf-focus button { pointer-events: auto; display: none; width: 76px; height: 76px; border-radius: 50%; border: 2px solid #e6c46e; background: rgba(90,58,24,.88); color: #fff4dc; font: 700 13px inherit; touch-action: manipulation; animation: tffo .5s ease-in-out infinite alternate; }
#tf-focus.open button { display: block; }
@keyframes tffo { from { transform: scale(1); } to { transform: scale(1.12); } }
@media (prefers-reduced-motion: reduce) { #tf-focus button { animation: none; } }
`;
let root: HTMLDivElement | null = null;
let btn: HTMLButtonElement | null = null;
let pips: HTMLElement | null = null;
let sig = '';

function ensure(game: () => Game): void {
  if (root) return;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  root = document.createElement('div'); root.id = 'tf-focus';
  root.innerHTML = '<div class="pips"></div><button type="button"></button>';
  document.body.appendChild(root);
  pips = root.querySelector('.pips'); btn = root.querySelector('button');
  btn!.addEventListener('click', (e) => { e.stopPropagation(); game().command({ type: 'craftFocus' }); });
}

/** Call every frame. */
export function craftFocusUi(game: Game, getGame: () => Game = () => game): void {
  ensure(getGame);
  const job = game.state.craftQueue[0];
  const out = job ? RECIPES.find((r) => r.id === job.recipeId)?.output : undefined;
  const show = !!job && !!out && focusEligible(out, job) && !game.state.panel;
  const kid = !!game.state.childMode;
  const open = show && !kid && focusOpen(job!);
  const next = [show ? 1 : 0, kid ? 1 : 0, open ? 1 : 0, job?.fHit ?? 0, getLocale()].join('|');
  if (next === sig) return;
  sig = next;
  root!.classList.toggle('on', show);
  root!.classList.toggle('open', open);
  if (!show) return;
  const hits = job!.fHit ?? 0;
  pips!.innerHTML = FOCUS_MARKS.map((_, i) => `<i class="${i < hits ? 'hit' : ''}"></i>`).join('');
  btn!.textContent = getLocale() === 'ru' ? 'Фокус' : 'Focus';
  btn!.setAttribute('aria-label', btn!.textContent);
}

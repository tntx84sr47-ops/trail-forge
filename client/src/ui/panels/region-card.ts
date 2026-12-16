/**
 * T-33 T33f — the region card. Walk into a region (v2 Moontrail) the family has never been to: its map name and the
 * pack's identity line fade in at the top of the screen with the finds count, and the world remembers the arrival
 * (host command 'regionFind' with no find at hand → `region:<id>`). Crossing into a known region shows only a small name
 * chip. A region counts once you have stayed inside its polygon for STABLE_MS (no flicker along a border). Display only
 * (pointer-events none); hidden while a window is open. Debug: `window.__tfRegionCard`.
 */
import type { Game } from '@shared/types.ts';
import { findAt, findsByRegion } from '@shared/world/region-packs.ts';
import { regionCard, regionHere, regionKey } from '@shared/world/region-arrival.ts';
import { roadsideCtx } from '../../render/world2/roadside-mesh.ts';
import { windowOpen } from './boat-ui.ts';
import { loc } from './text.ts';
import { markV1WoodKnown, v1WoodCard, v1WoodHere, v1WoodKnown } from '../../render/world2/v1-woodland.ts'; // W127: the family (v1) world's named woods

export const REGION_CARD = {
  /** Stay inside a region this long before it counts (ms). */
  stableMs: 1200,
  /** First-arrival card on screen (ms). */
  cardMs: 6500,
  /** Known-region name chip on screen (ms). */
  chipMs: 2600,
  /** No card in the first moments after load (the intro and the tutorial own the screen). */
  startMs: 4000,
} as const;

export interface RegionCardStats {
  region: string | null;
  shown: '' | 'card' | 'chip';
  cards: number;
  chips: number;
  text: string;
}

export function mountRegionCard(root: HTMLElement, getGame: () => Game): { update(game: Game): void } {
  const style = document.createElement('style');
  style.textContent = `
    .tf-region-card { position: fixed; left: 50%; top: 24%; transform: translate(-50%, -6px); z-index: 17; pointer-events: none;
      max-width: min(62vw, 560px); padding: 10px 22px 12px; border-radius: 14px; text-align: center;
      background: linear-gradient(180deg, rgba(38,28,16,.86), rgba(24,18,10,.8)); border: 1px solid rgba(230,196,140,.55);
      box-shadow: 0 8px 28px rgba(0,0,0,.45); color: #f6ead2; opacity: 0; transition: opacity .7s ease, transform .7s ease; }
    .tf-region-card.on { opacity: 1; transform: translate(-50%, 0); }
    .tf-region-card .t { font: 700 clamp(18px, 3.2vw, 26px)/1.15 "Source Serif 4", Georgia, serif; letter-spacing: .02em; color: #ffe2a8; }
    .tf-region-card .i { margin-top: 4px; font: italic 500 clamp(12px, 1.8vw, 15px)/1.3 "Source Serif 4", Georgia, serif; color: #efe0c4; }
    .tf-region-card .f { margin-top: 6px; font: 700 12px Outfit, system-ui, sans-serif; color: #e8a65e; letter-spacing: .04em; }
    .tf-region-card.chip { top: 19%; padding: 4px 16px 5px; border-radius: 18px; }
    /* W133: on a landscape phone the right action column (Call horse at x ≥ ~663 of 956) covered a two-line card's end; centre it a little left and narrower */
    @media (orientation: landscape) and (max-height: 500px) { .tf-region-card { left: 42%; max-width: min(52vw, 500px); } }
    .tf-region-card.chip .i, .tf-region-card.chip .f { display: none; }
    .tf-region-card.chip .t { font-size: 16px; }
  `;
  const card = document.createElement('div');
  card.id = 'tf-region-card';
  card.className = 'tf-region-card';
  card.setAttribute('aria-live', 'polite');
  const title = document.createElement('div');
  title.className = 't';
  const line = document.createElement('div');
  line.className = 'i';
  const finds = document.createElement('div');
  finds.className = 'f';
  card.append(title, line, finds);
  root.append(style, card);
  const stats: RegionCardStats = { region: null, shown: '', cards: 0, chips: 0, text: '' };
  (window as unknown as { __tfRegionCard: RegionCardStats }).__tfRegionCard = stats;

  const t0 = performance.now();
  let cand: string | null = null;
  let candSince = 0;
  let stable: string | null | undefined; // undefined = not decided yet
  let hideAt = 0;
  let tick = 0;
  const show = (game: Game, id: string, kind: 'card' | 'chip') => {
    const c = id.startsWith('wood:') ? v1WoodCard(game.state, id) : regionCard(id); // W127
    if (!c) return;
    const ru = loc() === 'ru';
    title.textContent = ru ? c.name.ru : c.name.en;
    line.textContent = ru ? c.ru : c.en;
    const ctx = roadsideCtx(game);
    const n = ctx ? findsByRegion(game.state, ctx)[id] : undefined;
    finds.textContent = n ? (ru ? `Находки ${n.found} / ${n.total}` : `Finds ${n.found} / ${n.total}`) : '';
    card.classList.toggle('chip', kind === 'chip');
    card.classList.add('on');
    hideAt = performance.now() + (kind === 'card' ? REGION_CARD.cardMs : REGION_CARD.chipMs);
    stats.shown = kind;
    stats.text = `${title.textContent} — ${kind === 'card' ? line.textContent : ''}`;
    if (kind === 'card') stats.cards++;
    else stats.chips++;
  };
  return {
    update(game) {
      const now = performance.now();
      if (stats.shown && (now > hideAt || windowOpen(game))) {
        card.classList.remove('on');
        stats.shown = '';
      }
      if (++tick % 10 !== 0 || now - t0 < REGION_CARD.startMs) return;
      const st = game.state;
      const p = st.player.position;
      const here = st.worldV === 2 ? regionHere(st, p.x, p.z) : (v1WoodHere(st, p.x, p.z)?.id ?? null); // W127: on v1 the named woods are the regions
      if (here !== cand) {
        cand = here;
        candSince = now;
      }
      if (now - candSince < REGION_CARD.stableMs || here === stable) return;
      if (windowOpen(game)) return; // decide once the window is closed
      const prev = stable;
      stable = here;
      stats.region = here;
      if (!here) return;
      if (here.startsWith('wood:')) {
        // W127: a v1 wood — first arrival on this device shows the card, later visits the chip (no save change)
        if (!v1WoodKnown(st.seed, here)) {
          markV1WoodKnown(st.seed, here);
          show(game, here, 'card');
        } else if (prev !== undefined) show(game, here, 'chip');
        return;
      }
      if (!(st.discovered ?? []).includes(regionKey(here))) {
        const ctx = roadsideCtx(game);
        // the arrival rides on 'regionFind': never send it while a find is at hand (that tap belongs to the find chip)
        if (ctx && findAt(st, ctx, p.x, p.z)) {
          stable = prev;
          return;
        }
        getGame().command({ type: 'regionFind' });
        show(game, here, 'card');
      } else if (prev !== undefined) {
        show(game, here, 'chip');
      }
    },
  };
}

/**
 * WQ4 A2 — at a roadside sight (shared/world/roadside.ts) two chips join the left near-action column: the waymarker
 * ("🪧 Meadow 340 m · Lakeside 210 m", nearest village each way along the roads) and the action ("💧 Drink" at a spring,
 * "🪑 Sit down" on a bench).
 */
import type { Game } from '@shared/types.ts';
import { specFor } from '@shared/economy.ts';
import { roadsideAt } from '@shared/world/roadside.ts';
import { roadsideCtx } from '../../render/world2/roadside-mesh.ts';
import { L, esc, loc } from './text.ts';
import { createHeightContext, type HeightContext } from '@shared/terrain.ts';

/** W108: the v1 height context (cached per seed + map) for the wayside sights; null on v2 or with ?wayside=0. */
let v1c: { key: string; c: HeightContext } | null = null;
function v1Ctx(game: Game): HeightContext | null {
  const st = game.state;
  if (st.worldV === 2 || /[?&]wayside=0/.test(location.search)) return null;
  const key = `${st.seed}|${st.mapId}`;
  if (v1c?.key !== key) v1c = { key, c: createHeightContext(st.seed, st.mapId, 1) };
  return v1c.c;
}

export function mountRoadsideUi(root: HTMLElement, getGame: () => Game): { update(game: Game): void } {
  const style = document.createElement('style');
  style.textContent = `
    .tf-rs-chip[hidden] { display: none !important; }
    .tf-rs-chip { pointer-events: auto; min-height: 40px; padding: 4px 12px; border-radius: 999px; border: 1px solid #c9a46a; background: #4a3a24; color: #fff4e2;
      font: 700 14px Outfit, system-ui, sans-serif; box-shadow: 0 4px 16px rgba(0,0,0,.5); touch-action: manipulation; position: fixed; left: max(8px, env(safe-area-inset-left)); bottom: calc(max(10px, env(safe-area-inset-bottom)) + 240px); z-index: 18; }
    .tf-rs-chip.tf-rs-sign { background: #2f2a20; font-weight: 600; }
  `;
  const sign = document.createElement('button');
  sign.type = 'button';
  sign.id = 'tf-rs-sign';
  sign.className = 'tf-rs-chip tf-rs-sign';
  sign.hidden = true;
  const act = document.createElement('button');
  act.type = 'button';
  act.id = 'tf-rs-act';
  act.className = 'tf-rs-chip';
  act.hidden = true;
  root.append(style, sign, act);
  act.addEventListener('click', () => {
    getGame().command({ type: 'roadsideUse' });
  });
  let sig = '';
  let tick = 0;
  return {
    update(game) {
      if (++tick % 6 !== 0 && sig) return;
      const dock = document.getElementById('tf-near-dock');
      for (const el of [sign, act]) if (dock && el.parentElement !== dock) {
        dock.appendChild(el);
        el.classList.add('tf-near-dock-chip');
      }
      const c = roadsideCtx(game) ?? v1Ctx(game); // W108: the v1 wayside sights too
      const p = game.state.player.position;
      const s = c && !game.state.player.mounted ? roadsideAt(c, p.x, p.z, game.state) : null;
      const next = `${s?.id ?? ''}|${loc()}`;
      if (next === sig) return;
      sig = next;
      sign.hidden = act.hidden = !s;
      if (!s) return;
      const name = (id: string) => (id === 'camp' ? L('Лагерь', 'Camp') : id === 'lake' ? L('Озеро', 'Lake') : esc(game.state.villages.find((v) => v.id === id)?.name[loc()] ?? specFor(id)?.name[loc()] ?? id)); // W108: v1 path ends
      // the same village both ways (a road near it): name it once, the nearer way
      const ways = s.ways
        .filter((w): w is { village: string; m: number } => !!w)
        .sort((a, b) => a.m - b.m)
        .filter((w, i, all) => all.findIndex((o) => o.village === w.village) === i);
      sign.textContent = '';
      sign.innerHTML = `🪧 ${ways.map((w) => `${name(w.village)} ${w.m} ${L('м', 'm')}`).join(' · ')}`;
      act.textContent = s.kind === 'spring' ? `💧 ${L('Попить', 'Drink')}` : `🪑 ${L('Присесть', 'Sit down')}`;
    },
  };
}

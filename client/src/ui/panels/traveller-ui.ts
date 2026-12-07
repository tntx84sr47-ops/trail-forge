/**
 * WQ4 A4 — talk with a road traveller (shared/world/travellers.ts). Within TALK_R m of one a "💬 Talk" chip joins the
 * left near-action column; the tap shows their line for a few seconds: where they are going and how far it still is,
 * where they came from, and the last spring / bench they stopped at. A standing traveller turns to you; a walking one
 * keeps walking (their day is a function of the clock and never jumps) and only looks round.
 */
import type { Game } from '@shared/types.ts';
import { specFor } from '@shared/economy.ts';
import { travellerAt, travellerPlans, travellerTalk } from '@shared/world/travellers.ts';
import { roadsideCtx } from '../../render/world2/roadside-mesh.ts';
import { travellerFace } from '../../render/world2/travellers-mesh.ts';
import { L, loc } from './text.ts';

export const TALK_R = 4.5;
const SAY_MS = 7000;

export function mountTravellerUi(root: HTMLElement, getGame: () => Game): { update(game: Game): void } {
  const style = document.createElement('style');
  style.textContent = `
    .tf-tv-chip[hidden] { display: none !important; }
    .tf-tv-chip { pointer-events: auto; min-height: 40px; padding: 4px 12px; border-radius: 999px; border: 1px solid #c9a46a; background: #4a3a24; color: #fff4e2;
      font: 700 14px Outfit, system-ui, sans-serif; box-shadow: 0 4px 16px rgba(0,0,0,.5); touch-action: manipulation; position: fixed; left: max(8px, env(safe-area-inset-left)); bottom: calc(max(10px, env(safe-area-inset-bottom)) + 290px); z-index: 18; }
    .tf-tv-say[hidden] { display: none !important; }
    .tf-tv-say { position: fixed; left: 50%; transform: translateX(-50%); top: 96px; max-width: min(560px, 70vw); padding: 8px 14px; border-radius: 12px; z-index: 19;
      background: rgba(28,24,18,.92); border: 1px solid #c9a46a; color: #fff4e2; font: 600 14px/1.35 Outfit, system-ui, sans-serif; pointer-events: none; box-shadow: 0 4px 16px rgba(0,0,0,.5); }
  `;
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.id = 'tf-tv-talk';
  chip.className = 'tf-tv-chip';
  chip.hidden = true;
  const say = document.createElement('div');
  say.id = 'tf-tv-say';
  say.className = 'tf-tv-say';
  say.hidden = true;
  root.append(style, chip, say);
  let near: string | null = null;
  let until = 0;
  const name = (game: Game, id: string): string => game.state.villages.find((v) => v.id === id)?.name[loc()] ?? specFor(id)?.name[loc()] ?? id;
  chip.addEventListener('click', () => {
    const game = getGame();
    const c = roadsideCtx(game);
    const plan = c && near ? travellerPlans(c).find((q) => q.id === near) : undefined;
    if (!c || !plan) return;
    const p = game.state.player.position;
    const tk = travellerTalk(c, plan, game.state.simTime ?? 0, p.x, p.z);
    const to = name(game, tk.going), from = name(game, tk.from);
    const head = tk.m > 0
      ? L(`Иду в «${to}», ещё ${tk.m} м. Сам я из «${from}».`, `On my way to ${to}, ${tk.m} m to go. I come from ${from}.`)
      : L(`Отдыхаю в «${to}», потом обратно в «${from}».`, `Resting in ${to}, then back to ${from}.`);
    const tail = !tk.passed
      ? ''
      : tk.passed.m < 6
        ? tk.passed.kind === 'spring' ? L(' Вода тут чистая — попей.', ' The water here is clean — have a drink.') : L(' Присядь, ноги отдохнут.', ' Sit down, rest your legs.')
        : tk.passed.kind === 'spring'
          ? L(` Родник позади, в ${tk.passed.m} м — вода чистая.`, ` There is a spring back there, ${tk.passed.m} m — clean water.`)
          : L(` Скамейка позади, в ${tk.passed.m} м, — хорошо отдохнуть.`, ` There is a bench back there, ${tk.passed.m} m — a good rest.`);
    say.textContent = `💬 ${head}${tail}`;
    say.hidden = false;
    until = performance.now() + SAY_MS;
    travellerFace.id = plan.id;
    travellerFace.until = until;
  });
  let tick = 0;
  return {
    update(game) {
      if (!say.hidden && performance.now() > until) say.hidden = true;
      if (++tick % 6 !== 0) return;
      const dock = document.getElementById('tf-near-dock');
      if (dock && chip.parentElement !== dock) {
        dock.appendChild(chip);
        chip.classList.add('tf-near-dock-chip');
      }
      const c = roadsideCtx(game);
      const p = game.state.player.position;
      let best: string | null = null, bd = TALK_R;
      if (c) for (const q of travellerPlans(c)) {
        const pose = travellerAt(q, game.state.simTime ?? 0);
        const d = Math.hypot(pose.x - p.x, pose.z - p.z);
        if (d <= bd) [best, bd] = [q.id, d];
      }
      near = best;
      chip.hidden = !best;
      if (best) chip.textContent = `💬 ${L('Поговорить с путником', 'Talk to the traveller')}`;
      else if (!say.hidden && performance.now() > until - SAY_MS + 1500) say.hidden = true;
    },
  };
}

/**
 * WQ3 B1 — boat chips: at a lake shore with planks "Build a boat · 8 planks"; next to a boat "Row" (yours) or "Sit in";
 * in a boat "Get out". Rowing itself uses the normal move stick (shared/world/boats.ts). The build chip only checks the
 * lake here (the client has no river model); the server decides and explains with a toast when there is no water.
 */
import type { Game } from '@shared/types.ts';
import { plainTotal } from '@shared/inventory.ts';
import { BOAT, boardable, boatOf } from '@shared/world/boats.ts';
import { L } from './text.ts';

function nearLake(game: Game): boolean {
  const p = game.state.player.position;
  if (game.heightAt(p.x, p.z) < game.waterLevel - 0.3) return false; // you are in the water already
  for (let r = 2; r <= 8; r += 2) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      if (game.heightAt(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r) < game.waterLevel - BOAT.buildDepth) return true;
    }
  }
  return false;
}

export function mountBoatUi(root: HTMLElement, getGame: () => Game): { update(game: Game): void } {
  const style = document.createElement('style');
  style.textContent = `
    #tf-boat-chips[hidden] { display: none !important; }
    #tf-boat-chips { position: fixed; z-index: 23; right: max(10px, env(safe-area-inset-right)); bottom: calc(max(10px, env(safe-area-inset-bottom)) + 166px); display: flex; flex-direction: row-reverse; gap: 6px; pointer-events: none; } /* right edge, outside story dialogs (same spot as the rope chips, which hide in a boat) */
    #tf-boat-chips button { pointer-events: auto; min-height: 44px; padding: 4px 14px; border-radius: 999px; border: 1px solid #9cc7d9; background: #2f5a6b; color: #eef8fb;
      font: 700 15px Outfit, system-ui, sans-serif; box-shadow: 0 4px 16px rgba(0,0,0,.5); touch-action: manipulation; }
    @media (max-width: 420px) { #tf-boat-chips button { min-height: 40px; font-size: 13px; padding: 4px 10px; } }
  `;
  const box = document.createElement('div');
  box.id = 'tf-boat-chips';
  box.hidden = true;
  root.append(style, box);
  box.addEventListener('click', (ev) => {
    const el = (ev.target as HTMLElement).closest('[data-boat]') as HTMLElement | null;
    if (!el) return;
    const g = getGame();
    const a = el.dataset.boat;
    if (a === 'build') g.command({ type: 'boatBuild' });
    if (a === 'board') g.command({ type: 'boatBoard', boat: el.dataset.id });
    if (a === 'leave') g.command({ type: 'boatLeave' });
    sig = '';
  });
  let sig = '';
  let tick = 0;
  return {
    update(game) {
      if (++tick % 6 !== 0 && sig) return; // ~10 Hz is plenty for chips
      const st = game.state;
      const inBoat = boatOf(st);
      const b = inBoat ? null : boardable(st);
      const build = !inBoat && !b && !st.player.mounted && plainTotal(st.inventory, 'plank') >= BOAT.planks && nearLake(game);
      const next = `${inBoat?.id ?? ''}|${inBoat?.rower === st.activeId}|${b?.id ?? ''}|${build}`;
      if (next === sig) return;
      sig = next;
      box.hidden = !inBoat && !b && !build;
      box.innerHTML = inBoat
        ? `<button type="button" data-boat="leave">${L('Выйти из лодки', 'Get out')}</button>`
        : b
          ? `<button type="button" data-boat="board" data-id="${b.id}">🚣 ${b.owner === st.activeId ? L('Сесть на вёсла', 'Row') : L('Сесть в лодку', 'Sit in')}</button>`
          : build
            ? `<button type="button" data-boat="build">🛶 ${L('Построить лодку', 'Build a boat')} · ${BOAT.planks} ${L('досок', 'planks')}</button>`
            : '';
    },
  };
}

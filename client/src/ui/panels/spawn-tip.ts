/**
 * G153: tip when standing on a bed/tent — claim sleeping-bag respawn (Rust bag).
 */
import type { Game } from '@shared/types.ts';
import { isSpawnBag } from '@shared/spawn-bed.ts';
import { L } from './text.ts';

export interface SpawnTipUi {
  update(game: Game): void;
}

export function mountSpawnTip(root: HTMLElement, getGame: () => Game): SpawnTipUi {
  const el = document.createElement('button');
  el.type = 'button';
  el.id = 'tf-spawn-tip';
  el.className = 'tf-spawn-tip';
  el.hidden = true;
  root.appendChild(el);
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    getGame().command({ type: 'claimSpawn' });
  });
  let sig = '';
  return {
    update(g) {
      if (g.state.panel || g.state.dialog || g.state.quests?.scenes?.length) {
        el.hidden = true;
        return;
      }
      const p = g.state.player.position;
      let near = false;
      let isBag = false;
      for (const b of g.state.builds) {
        if (!isSpawnBag(b.id)) continue;
        if (Math.hypot(b.x - p.x, b.z - p.z) < 3.2) {
          near = true;
          const cur = g.state.spawnBed;
          isBag = !!(cur && cur.uid === b.uid);
          break;
        }
      }
      if (!near) {
        el.hidden = true;
        return;
      }
      el.hidden = false;
      const next = `${isBag ? 1 : 0}|${g.state.spawnBed?.uid ?? ''}`;
      if (next === sig) return;
      sig = next;
      el.textContent = isBag
        ? L('✓ Коврик — точка возрождения', '✓ Mat — respawn point')
        : L('Задать возрождение', 'Set respawn here');
      el.classList.toggle('on', isBag);
    },
  };
}

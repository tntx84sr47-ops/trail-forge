/**
 * WQ3 H2a — near a wild horse a small card shows its name, temper and trust, with the next calm step ("crouch and
 * wait", "offer hay"). Read-only: trust itself moves in shared/world/horse-trust.ts.
 */
import type { Game, HorseState } from '@shared/types.ts';
import { horseIdentity, horseName, type HorseTemper } from '@shared/world/horse-life.ts';
import { TRUST, horseTrust } from '@shared/world/horse-trust.ts';
import { L, esc, loc } from './text.ts';

const TEMPER: Record<HorseTemper, [string, string]> = {
  calm: ['спокойная', 'calm'],
  curious: ['любопытная', 'curious'],
  bold: ['смелая', 'bold'],
  shy: ['пугливая', 'shy'],
};

export function nearestWild(game: Game): HorseState | null {
  const p = game.state.player.position;
  let best: HorseState | null = null;
  let bd: number = TRUST.nearM;
  for (const h of game.state.horses ?? []) {
    if (h.tamed) continue;
    const d = Math.hypot(h.x - p.x, h.z - p.z);
    if (d <= bd) {
      bd = d;
      best = h;
    }
  }
  return best;
}

export function mountHorseTrustUi(root: HTMLElement): { update(game: Game): void } {
  const style = document.createElement('style');
  style.textContent = `
    #tf-horse-trust[hidden] { display: none !important; }
    #tf-horse-trust { pointer-events: none; position: fixed; left: 50%; top: calc(max(8px, env(safe-area-inset-top)) + 54px); transform: translateX(-50%); z-index: 7;
      min-width: 220px; max-width: min(360px, 70vw); padding: 6px 12px; border-radius: 12px; background: rgba(20,16,10,.82); border: 1px solid #e0b87a;
      color: #fff4e2; font: 600 14px Outfit, system-ui, sans-serif; text-align: center; box-shadow: 0 4px 14px rgba(0,0,0,.45); }
    #tf-horse-trust small { display: block; font-weight: 500; opacity: .85; }
    #tf-horse-trust .tr { margin: 4px 0 2px; height: 10px; border-radius: 6px; background: rgba(255,255,255,.15); overflow: hidden; }
    #tf-horse-trust .tr i { display: block; height: 100%; background: linear-gradient(90deg, #d1b04f, #7fb35a); }
  `;
  const card = document.createElement('div');
  card.id = 'tf-horse-trust';
  card.hidden = true;
  card.setAttribute('role', 'status');
  root.append(style, card);
  let sig = '';
  return {
    update(game) {
      const h = game.state.dialog ? null : nearestWild(game);
      if (!h) {
        if (!card.hidden) card.hidden = true;
        sig = '';
        return;
      }
      const id = horseIdentity(game.state, h);
      const v = Math.floor(horseTrust(game.state, h));
      const p = game.state.player;
      const hasTreat = TRUST.treatItems.some((it) => game.state.inventory.some((r) => r.id === it && r.qty > 0));
      const tip = p.mounted
        ? L('Спешься — всадник её пугает', 'Get down — a rider scares it')
        : p.crouching
          ? hasTreat
            ? L('Хорошо. Подойди ближе и угости сеном (действие)', 'Good. Come closer and offer hay (action)')
            : L('Хорошо. Жди тихо рядом', 'Good. Wait quietly nearby')
          : L('Присядь и жди рядом — она привыкнет', 'Crouch and wait nearby — it will get used to you');
      const next = `${h.id}|${v}|${tip}|${loc()}`;
      if (next === sig) return;
      sig = next;
      const t = TEMPER[id.temper];
      card.innerHTML = `🐎 ${esc(horseName(id, loc()))} · ${L(t[0], t[1])} · ${L('доверие', 'trust')} ${v}%
        <div class="tr"><i style="width:${v}%"></i></div><small>${esc(tip)}</small>`;
      card.hidden = false;
    },
  };
}

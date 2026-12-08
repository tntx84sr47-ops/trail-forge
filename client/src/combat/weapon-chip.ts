/**
 * LEAD P0-3 — weapon identity on the HUD and the first-fight controls hint (DOM only; numbers from
 * shared/combat/weapon-info.ts, RU / EN only).
 * - Chip (top-left, under the coins): the held weapon's name, calm / damage per hit, reach, speed, draw, reload — shown
 *   while a ranged tool that can shoot here is in hand, or in Hardcore while a foe is within 12 m (melee).
 * - First fight: the first time a creature or boss comes within 15 m on this phone, the banner explains the controls
 *   (Family / Classic: aim, red ring, Fire calms; Hardcore: Strike, Fire, step out of the ground circle). Once per phone;
 *   it waits while the banner shows another line (a boss name card, a dungeon room), never replacing it.
 */
import type { GameState } from '../../../shared/types.ts';
import { gentle } from '../../../shared/combat/rules.ts';
import { firstFightHint, weaponInfo, weaponLine } from '../../../shared/combat/weapon-info.ts';
import { heldGradeMul } from '../../../shared/combat/gear-grade.ts';
import { isBow } from '../../../shared/combat/bow-draw.ts';
import { crossbowLive } from '../../../shared/combat/crossbow.ts';
import { getLocale, t } from '../i18n';
import { SlingWhere } from './sling-where';
import { hintEpoch } from './hint-reset';

const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());
export const FOE_NEAR_R = 12;
export const FIRST_FIGHT_R = 15;
const HINT_KEY = 'tf.b1.firstFightHint';

/** For tests / e2e (`__tfB1.weapon`). */
export const weaponChipStats = { line: '', hints: 0 };


const nearestFoe = (state: GameState): number => {
  const p = state.player.position;
  let d = Infinity;
  for (const m of state.combat?.mobs ?? []) if (m.mode !== 'calmed' && m.mode !== 'dissolve') d = Math.min(d, Math.hypot(m.x - p.x, m.z - p.z));
  for (const b of state.combat?.bosses ?? []) if (b.mode !== 'calmed' && b.mode !== 'defeated') d = Math.min(d, Math.hypot(b.x - p.x, b.z - p.z));
  return d;
};

export class WeaponChip {
  private el: HTMLDivElement | null = null;
  private hinted: boolean;
  private epoch = hintEpoch.n;
  private readonly slingWhere = new SlingWhere(); // S-f599e7d
  private hintAt = -Infinity; // when the first-fight hint was said (the sling line waits for it to end)

  constructor() {
    let seen = false;
    try {
      seen = typeof localStorage !== 'undefined' && localStorage.getItem(HINT_KEY) === '1';
    } catch {
      /* private mode: show the hint once per session */
    }
    this.hinted = seen;
  }

  update(state: GameState, say: (text: string, sec: number) => void, bannerBusy = false): void {
    if (typeof document === 'undefined') return;
    const ru = getLocale() === 'ru';
    const isGentle = gentle(state);
    const foe = nearestFoe(state);
    if (this.epoch !== hintEpoch.n) { this.epoch = hintEpoch.n; this.hinted = false; this.hintAt = -Infinity; } // S-bec0ae1 parent reset
    if (!this.hinted && foe <= FIRST_FIGHT_R && !state.panel && !bannerBusy) {
      this.hinted = true;
      weaponChipStats.hints++;
      this.hintAt = now();
      say(firstFightHint(ru, isGentle), 7);
      try {
        localStorage.setItem(HINT_KEY, '1');
      } catch {
        /* ignore */
      }
    }
    // S-f599e7d: after the first-fight hint, once per device: where the sling comes from (no sling yet)
    if (this.hinted && foe <= FIRST_FIGHT_R && !state.panel && !bannerBusy && now() - this.hintAt > 7500) this.slingWhere.maybe(state, ru, t, say);
    const tool = state.hotbar[state.hotbarIndex] ?? null;
    const canShoot = tool === 'dart_rifle' || tool === 'net_gun' || tool === 'lasso' || tool === 'sling' || isBow(tool) || crossbowLive(state, tool); // RANGED-1: sling + bow in every mode; K8c crossbow Hardcore
    const info = weaponInfo(tool, !isGentle, heldGradeMul(state, tool)); // CQ3: grade-scaled hit
    const show = !!info && !state.panel && (info.kind === 'ranged' ? canShoot : foe <= FOE_NEAR_R);
    let line = '';
    if (show && info) {
      const key = tool ? `item.${tool}` : '';
      const nm = tool ? t(key) : '';
      const name = !tool ? (ru ? 'Руки' : 'Bare hands') : nm !== key ? nm : tool;
      line = weaponLine(name, info, ru, !isGentle);
    }
    if (!this.el) {
      this.el = document.createElement('div');
      this.el.id = 'b1WeaponChip';
      Object.assign(this.el.style, {
        position: 'fixed', left: 'calc(12px + env(safe-area-inset-left))', top: '88px', zIndex: '60', pointerEvents: 'none',
        padding: '3px 10px', borderRadius: '12px', background: 'rgba(40,30,20,.7)', color: '#ffe9b8',
        font: '600 calc(12px * var(--text-scale, 1)) system-ui, sans-serif', maxWidth: '46vw', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', // K18 text scale
      });
      document.body.appendChild(this.el);
    }
    if (line === weaponChipStats.line && this.el.hidden === !line) return;
    weaponChipStats.line = line;
    this.el.textContent = line;
    this.el.hidden = !line;
  }

  dispose(): void {
    this.el?.remove();
    this.el = null;
  }
}

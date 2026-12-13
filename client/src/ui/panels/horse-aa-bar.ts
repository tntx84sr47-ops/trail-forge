/**
 * G150/G162: ArcheAge-style mount bar — Summon, Mount, Follow/Stay, Dash, Bag, HP.
 */
import { mountStable } from '../stable-ui.ts'; // LEAD HORSE-2
import type { Game } from '@shared/types.ts';
import { AA_HORSE, HORSE_FEED_IDS, canHorseDash, ensureHorseAa, tamedHorse } from '@shared/horse-aa.ts';
import { armedKit } from './build-ext.ts'; // LEAD
import { dashButtonLabel, stamWarnForDash } from '@shared/horse-dash-hud.ts';
import {
  hungerWarn,
  livingSlowWarn,
  livingStamWarn,
  livingWarnChipText,
} from '@shared/horse-living-hud.ts';
import { packBurdenChipText, packBurdenHud } from '@shared/horse-pack-split.ts';
import { packChipPhoneWidth, packDestChipText, packDestGuide } from '@shared/pack-dest-guide.ts';
import { itemQty } from '@shared/inventory.ts';
import { getLocale, t } from '../../i18n';
import { L, esc } from './text.ts';
import { mountHorseBagSheet } from './horse-bag-sheet.ts';
import { markHorseGearAlert } from '../horse-broken.ts'; // ==== WORLD ==== S-020bc54
import { wornOf } from '@shared/horse-gear-play.ts'; // ==== WORLD ==== S-020bc54
import { mountHorseMoves } from './horse-moves.ts'; // ==== LEAD ==== HORSE-2 4b bond moves
import { bigDismountUsed } from '../ride-seen.ts'; // ==== GROK ====

export interface HorseAaBarUi {
  update(game: Game): void;
}

export function mountHorseAaBar(root: HTMLElement, getGame: () => Game): HorseAaBarUi {
  const bagSheet = mountHorseBagSheet(root, getGame);
  const moves = mountHorseMoves(root, getGame); // ==== LEAD ==== HORSE-2 4b
  const stable = mountStable(getGame); // LEAD HORSE-2: Stable sheet (8 gear slots)
  const bar = document.createElement('div');
  bar.id = 'tf-horse-aa';
  bar.className = 'tf-horse-aa';
  bar.hidden = true;
  bar.innerHTML = `
    <button type="button" data-ha="toggle" class="tf-horse-aa-toggle"></button>
    <div class="tf-horse-aa-vitals" data-ha="vitals" hidden>
      <span data-ha="hp-label"></span>
      <div class="tf-horse-aa-hp"><i data-ha="hp-fill"></i></div>
      <span data-ha="stam-label"></span>
      <div class="tf-horse-aa-hp stam"><i data-ha="stam-fill"></i></div>
      <span data-ha="hunger-label"></span>
      <div class="tf-horse-aa-hp hunger"><i data-ha="hunger-fill"></i></div>
      <span data-ha="bag-label"></span>
      <span class="tf-horse-aa-pack" data-ha="pack" hidden></span>
      <span class="tf-horse-aa-live" data-ha="live" hidden></span>
    </div>
    <button type="button" data-ha="summon"></button>
    <button type="button" data-ha="ride"></button>
    <button type="button" data-ha="mode"></button>
    <button type="button" data-ha="dash"></button>
    <button type="button" data-ha="feed"></button>
    <button type="button" data-ha="bag"></button>
    <button type="button" data-ha="stable" title="stable">🐎</button>
    <button type="button" data-ha="dismiss" title="x">🏠</button>`;
  root.appendChild(bar);
  const bSum = bar.querySelector('[data-ha="summon"]') as HTMLButtonElement;
  const bRide = bar.querySelector('[data-ha="ride"]') as HTMLButtonElement;
  const bMode = bar.querySelector('[data-ha="mode"]') as HTMLButtonElement;
  const bDash = bar.querySelector('[data-ha="dash"]') as HTMLButtonElement;
  const bFeed = bar.querySelector('[data-ha="feed"]') as HTMLButtonElement;
  const bBag = bar.querySelector('[data-ha="bag"]') as HTMLButtonElement;
  const vitals = bar.querySelector('[data-ha="vitals"]') as HTMLElement;
  const hpFill = bar.querySelector('[data-ha="hp-fill"]') as HTMLElement;
  const hpLabel = bar.querySelector('[data-ha="hp-label"]') as HTMLElement;
  const stamFill = bar.querySelector('[data-ha="stam-fill"]') as HTMLElement;
  const stamLabel = bar.querySelector('[data-ha="stam-label"]') as HTMLElement;
  const hungerFill = bar.querySelector('[data-ha="hunger-fill"]') as HTMLElement;
  const hungerLabel = bar.querySelector('[data-ha="hunger-label"]') as HTMLElement;
  const bagLabel = bar.querySelector('[data-ha="bag-label"]') as HTMLElement;
  const packChip = bar.querySelector('[data-ha="pack"]') as HTMLElement;
  const liveChip = bar.querySelector('[data-ha="live"]') as HTMLElement;
  const pickFeed = (g: Game) => HORSE_FEED_IDS.find((id) => itemQty(g.state.inventory, id) > 0);

  bar.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('[data-ha]') as HTMLElement | null;
    if (!btn) return;
    e.stopPropagation();
    const g = getGame();
    const act = btn.dataset.ha;
    if (act === 'toggle') { expanded = !expanded; sig = ''; return; }
    if (act === 'stable') { stable.toggle(); return; } // LEAD HORSE-2 // LEAD (owner: cluttered screen): the bar folds to one chip
    if (act === 'summon') g.command({ type: 'callHorse' });
    else if (act === 'ride') {
      if (g.state.player.mounted) g.command({ type: 'dismount' });
      else g.command({ type: 'mount' });
    } else if (act === 'mode') {
      const h = tamedHorse(g.state);
      if (!h) return;
      ensureHorseAa(h);
      g.command({ type: 'horseMode', mode: h.follow === 'stay' ? 'follow' : 'stay' });
    }     else if (act === 'dash') g.command({ type: 'horseDash' });
    else if (act === 'feed') {
      const food = pickFeed(g);
      if (food) g.command({ type: 'horseFeed', item: food });
    } else if (act === 'bag') bagSheet.setOpen(!bagSheet.open);
    else if (act === 'dismiss') {
      bagSheet.setOpen(false);
      g.command({ type: 'horseDismiss' });
    }
  });

  let sig = '';
  let expanded = false; // LEAD: on foot the mount bar is one small chip until tapped; riding opens it
  const bToggle = bar.querySelector('[data-ha="toggle"]') as HTMLButtonElement;
  const bHome = bar.querySelector('[data-ha="dismiss"]') as HTMLButtonElement;
  return {
    update(g) {
      moves.update(g); // ==== LEAD ==== HORSE-2 4b: brake / drift / rear / piaffe, only the known ones, hides itself
      if (g.state.panel || g.state.dialog) {
        bar.hidden = true;
        bagSheet.setOpen(false);
        return;
      }
      // LEAD (g38 audit): while a piece or a kit is being placed, the build bars (z 30) sit under this bar (z 60) in the same spot and
      // its Feed / Follow buttons took the taps meant for Place / Rotate — the horse bar steps aside until the placing ends
      if (g.state.build.selected || armedKit()) {
        bar.hidden = true;
        bagSheet.setOpen(false);
        return;
      }
      // G153: never cover quest choice cards / toasts while a story scene is up
      if (g.state.quests?.scenes?.length) {
        bar.hidden = true;
        bagSheet.setOpen(false);
        return;
      }
      const h = tamedHorse(g.state);
      if (!h) {
        bar.hidden = true;
        bagSheet.setOpen(false);
        return;
      }
      ensureHorseAa(h);
      const mounted = !!g.state.player.mounted;
      const p = g.state.player.position;
      const d = Math.hypot(h.x - p.x, h.z - p.z);
      // Only when mounted or next to a summoned horse (COMBAT: was covering toasts/choices)
      if (!mounted && (!h.summoned || d > 14)) {
        bar.hidden = true;
        bagSheet.setOpen(false);
        return;
      }
      bar.hidden = false;
      { // ==== LEAD ==== fold on foot; label the "send home" button (the old ✕ read as "close the bar" and sent the horse away)
        const folded = !mounted && !expanded;
        bar.classList.toggle('folded', folded);
        bar.classList.toggle('riding', mounted); // ==== LEAD ==== riding: fewer buttons, the bar was 170 px tall at 956x440
        bar.classList.toggle('big-off', mounted && bigDismountUsed()); // ==== GROK ==== small Dismount hides after the big one is used
        bToggle.textContent = folded ? L('🐴 Конь', '🐴 Horse') : '▾';
        bToggle.setAttribute('aria-label', folded ? L('Показать управление конём', 'Show horse controls') : L('Свернуть', 'Fold'));
        bHome.title = L('Отправить коня домой', 'Send the horse home');
        bHome.setAttribute('aria-label', bHome.title);
        const bSt = bar.querySelector('[data-ha="stable"]') as HTMLButtonElement; bSt.title = L('Конюшня: снаряжение коня', 'Stable: horse gear'); bSt.setAttribute('aria-label', bSt.title);
        if (folded) bagSheet.setOpen(false);
      }
      bagSheet.update(g);
      stable.update(); // LEAD HORSE-2
      markHorseGearAlert(bar, h.id, wornOf(h), stable.open, t('items.broken')); // ==== WORLD ==== S-020bc54 broken gear → chip + 🐎 pulse red
      const dash = canHorseDash(g.state);
      const hp = Math.max(0, h.hp ?? AA_HORSE.maxHp);
      const maxHp = h.maxHp ?? AA_HORSE.maxHp;
      const stam = Math.max(0, h.stamina ?? AA_HORSE.maxStamina);
      const hunger = Math.max(0, h.hunger ?? AA_HORSE.maxHunger);
      const food = pickFeed(g);
      const bagW = Math.round((h.bagWeight ?? 0) * 10);
      const packHud = packBurdenHud(g.state);
      const destGuide = packDestGuide(g.state);
      const hungLow = hungerWarn(hunger, h.maxHunger ?? AA_HORSE.maxHunger);
      const stamLow = livingStamWarn(stam, h.maxStamina ?? AA_HORSE.maxStamina);
      const slow = livingSlowWarn(h);
      const loc = getLocale() === 'ru' ? 'ru' : 'en';
      const liveTxt = livingWarnChipText({ hungerLow: hungLow, slow }, loc);
      const phone =
        typeof window !== 'undefined' && packChipPhoneWidth(window.innerWidth);
      const next = [
        getLocale(),
        mounted ? 1 : 0,
        h.follow,
        h.summoned ? 1 : 0,
        Math.round(h.dashCd ?? 0),
        Math.round(h.dashT ?? 0),
        dash.ok ? 1 : 0,
        dash.reason ?? '',
        d < AA_HORSE.mountRange ? 1 : 0,
        Math.round(hp),
        Math.round(stam),
        Math.round(hunger),
        food ?? '',
        bagW,
        bagSheet.open ? 1 : 0,
        packHud?.sig ?? '',
        destGuide?.sig ?? '',
        phone ? 1 : 0,
        hungLow ? 1 : 0,
        stamLow ? 1 : 0,
        liveTxt ?? '',
      ].join('|');
      if (next === sig) return;
      sig = next;

      vitals.hidden = false;
      const pct = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
      hpFill.style.width = `${Math.round(pct * 100)}%`;
      hpLabel.textContent = L(`HP ${Math.round(hp)}`, `HP ${Math.round(hp)}`);
      stamFill.style.width = `${Math.round((stam / AA_HORSE.maxStamina) * 100)}%`;
      const stamWarn = stamWarnForDash(stam) || stamLow;
      stamLabel.textContent = stamWarnForDash(stam)
        ? L(`Вын −${AA_HORSE.staminaDashCost}`, `Sta −${AA_HORSE.staminaDashCost}`)
        : stamLow
          ? L('Вын низк.', 'Sta low')
          : L('Вын', 'Sta');
      stamFill.parentElement?.classList.toggle('warn', stamWarn);
      hungerFill.style.width = `${Math.round((hunger / AA_HORSE.maxHunger) * 100)}%`;
      hungerLabel.textContent = hungLow ? L('Голодна', 'Hungry') : L('Голод', 'Food');
      hungerFill.parentElement?.classList.toggle('warn', hungLow);
      bagLabel.textContent = L(
        `${(h.bagWeight ?? 0).toFixed(0)}/${AA_HORSE.bagWeightMax} кг`,
        `${(h.bagWeight ?? 0).toFixed(0)}/${AA_HORSE.bagWeightMax} kg`,
      );
      // G195/G198/G200: haul chip — dest + compass; phone drops village id
      if (packHud) {
        packChip.hidden = false;
        packChip.textContent = destGuide
          ? packDestChipText(destGuide, loc, { phone })
          : packBurdenChipText(packHud, loc);
        // G203: near / ready styling on the haul chip
        packChip.classList.toggle('near', destGuide?.phase === 'near');
        packChip.classList.toggle('ready', destGuide?.phase === 'ready');
      } else {
        packChip.hidden = true;
        packChip.textContent = '';
        packChip.classList.remove('near', 'ready');
      }
      // G197: living-mount chip when hungry / slowed (travel fantasy)
      if (liveTxt) {
        liveChip.hidden = false;
        liveChip.textContent = liveTxt;
      } else {
        liveChip.hidden = true;
        liveChip.textContent = '';
      }

      bSum.textContent = h.summoned ? L('Позвать', 'Summon') : L('Призвать', 'Summon');
      bSum.disabled = !!h.summoned && d <= AA_HORSE.mountRange + 0.5 && !mounted;
      bRide.textContent = mounted ? L('Спешиться', 'Dismount') : L('Сесть', 'Mount');
      bRide.disabled = !mounted && (!h.summoned || d > AA_HORSE.mountRange);
      bMode.textContent = h.follow === 'stay' ? L('Ждать', 'Stay') : L('За мной', 'Follow');
      bMode.disabled = mounted || !h.summoned;
      bMode.classList.toggle('on', h.follow === 'follow');
      const cd = Math.ceil(h.dashCd ?? 0);
      // G191: Dash label names the block reason (stamina / pack / hurt)
      bDash.textContent = dashButtonLabel(
        { dashT: h.dashT ?? 0, cdSec: cd, ok: dash.ok, reason: dash.reason },
        loc,
      );
      bDash.disabled = !dash.ok;
      bDash.classList.toggle('hot', (h.dashT ?? 0) > 0);
      bDash.classList.toggle('warn', !dash.ok && dash.reason === 'stamina');
      // G224: hungry Feed reads as the action cue (paired with pulse CSS)
      bFeed.textContent = hungLow && food ? L('Корми!', 'Feed!') : L('Корм', 'Feed');
      bFeed.disabled = !food;
      bFeed.classList.toggle('warn', hungLow && !!food);
      bBag.textContent = L('Седло', 'Saddle'); // G185: saddlebag ≠ trade pack
      bBag.classList.toggle('on', bagSheet.open);
      void esc;
      void t;
    },
  };
}

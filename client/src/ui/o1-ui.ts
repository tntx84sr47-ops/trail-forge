/** O1 UI: story card, action prompt with Il's rhythm, control-profile cards, family museum, Little Explorer games. */
import type { Game } from '@shared/types.ts';
import { storyTargetNear, ilClip, drives, CARD_WATCH_R, MUSEUM_SLOTS, MINI_GAMES, type StoryState } from '@shared/story.ts';
import { PROFILE_IDS, type ProfileId } from '@shared/profiles.ts';
import { t, getLocale } from '../i18n';
import { canonWho, canonSpeakerName } from '../i18n/canon.ts';
import { holdGate } from './input-hold.ts'; // LEAD (G1)
import { currentStoryMode, recapPush, skipLoop, readSpeed } from './story-skip.ts'; // LEAD QUEST-UX-1 Q-A
import { SubsClock, asSubtitle, ensureSubsCss, subsHtml } from './story-subs.ts'; // ==== LEAD ==== STORY-SUBS

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const SPEAKER_ICON: Record<string, string> = {
  narrator: '🏮',
  iva_page: '📜',
  hero: '🧔',
  jacqueline: '👧',
  adam: '👶',
  marta: '🧶',
  fisher: '🎣',
  fisher_wife: '🧣',
  ferryman: '⛵',
};

/** Who speaks a card line: the canon speaker of that line, or the card's own speaker for the few narrator lines. */
function lineWho(c: { speaker: string; lines: string[]; idx: number }): { icon: string; name: string } {
  const who = canonWho(c.lines[c.idx]!) ?? c.speaker;
  return { icon: SPEAKER_ICON[who] ?? '✨', name: canonSpeakerName(who, getLocale()) ?? t('story.speaker_' + who) };
}

export interface StoryUi {
  update(game: Game): void;
}

export function mountStoryUi(root: HTMLElement, getGame: () => Game): StoryUi {
  const card = document.createElement('div');
  card.id = 'storyCard';
  card.className = 'story-card';
  card.hidden = true;
  const prompt = document.createElement('button');
  prompt.id = 'storyPrompt';
  prompt.type = 'button';
  prompt.className = 'story-prompt';
  prompt.hidden = true;
  root.append(card, prompt);
  // ==== LEAD ==== STORY-SUBS begin
  const subs = document.createElement('div');
  subs.id = 'storySubs';
  subs.className = 'story-subs';
  subs.hidden = true;
  root.append(subs);
  const subsClock = new SubsClock();
  // ==== LEAD ==== STORY-SUBS end

  let cardSig = '';
  let promptSig = '';
  const hold = holdGate(); // LEAD (G1)

  const cmd = (c: Parameters<Game['command']>[0]): void => {
    getGame().command(c);
  };
  /** Keep the card in the Recap (once) so skipping never loses the story. */
  const recapCard = (c: { speaker: string; lines: string[]; idx: number }): void => {
    const w = lineWho(c);
    recapPush(`o1:${c.lines[0]}`, c.lines.map((k) => ({ who: w.name, text: t(k) })));
  };
  /** Skip all: skip this card and every one chained behind it; stops at a card with choices (never skipped). */
  const skipAll = (game: Game): number =>
    skipLoop(() => {
      const c = game.state.story.card;
      if (!c || !drives(game.state, c) || c.choices.length) return null;
      recapCard(c);
      const key = `${c.speaker}|${c.lines[0]}|${c.idx}`;
      game.command({ type: 'storySkip' });
      return key;
    });
  card.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-story="skipall"]')) {
      skipAll(getGame());
      return;
    }
    const skip = (e.target as HTMLElement).closest('[data-story="skip"]');
    if (skip) {
      cmd({ type: 'storySkip' });
      return;
    }
    const b = (e.target as HTMLElement).closest('[data-choice]') as HTMLElement | null;
    if (b) {
      cmd({ type: 'storyChoice', id: b.dataset.choice! });
      return;
    }
    const gs = getGame().state;
    const c = gs.story.card;
    if (c && drives(gs, c) && !(c.choices.length && c.idx >= c.lines.length - 1)) cmd({ type: 'storyAdvance' });
  });
  prompt.addEventListener('click', () => cmd({ type: 'action' }));
  subs.addEventListener('click', () => { if (!subs.classList.contains('watch')) cmd({ type: 'storyAdvance' }); }); // ==== LEAD ==== STORY-SUBS: a tap moves on

  return {
    update(game) {
      const st: StoryState | undefined = game.state.story;
      if (!st) return;
      const me = game.state.player.position;
      const c = st.card && (drives(game.state, st.card) || Math.hypot(st.card.at.x - me.x, st.card.at.z - me.z) < CARD_WATCH_R) ? st.card : null;
      if (c && drives(game.state, c) && !c.choices.length && currentStoryMode() === 'skip' && skipAll(game) > 0) { // LEAD QUEST-UX-1: Story mode "skip"
        if (!card.hidden) card.hidden = true;
        cardSig = '';
        return;
      }
      if (c && drives(game.state, c)) recapCard(c); // shown cards are kept in the Recap too (deduplicated)
      // ==== LEAD ==== STORY-SUBS begin: mode «subs» shows a card line as a subtitle that moves on by itself
      if (c && hold.mayOpen(card.hidden, game.state) && asSubtitle(currentStoryMode(), c)) {
        ensureSubsCss();
        const mine = drives(game.state, c);
        const text = t(c.lines[c.idx]!);
        const w = lineWho(c);
        const more = c.idx < c.lines.length - 1;
        const html = subsHtml(w.name, w.icon, text, mine, more);
        if (subs.innerHTML !== html) subs.innerHTML = html;
        subs.classList.toggle('watch', !mine);
        subs.hidden = false;
        if (!card.hidden) card.hidden = true;
        cardSig = '';
        if (mine && subsClock.tick(`${c.lines[0]}|${c.idx}|${getLocale()}`, text, readSpeed(), performance.now())) cmd({ type: 'storyAdvance' });
        root.classList.remove('story-near'); // a card is up: no action prompt under it (as the window does)
        if (!prompt.hidden) prompt.hidden = true;
        promptSig = '';
        return;
      }
      if (!subs.hidden) subs.hidden = true;
      subsClock.reset();
      // ==== LEAD ==== STORY-SUBS end
      if (!c || !hold.mayOpen(card.hidden, game.state)) { // LEAD (G1): never pops up under a held Fire / aim
        if (!card.hidden) card.hidden = true;
        cardSig = '';
      } else {
        const mine = drives(game.state, c);
        const sig = `${c.speaker}|${getLocale()}|${c.idx}|${c.lines.length}|${c.lines[c.idx]}|${mine}|${t('story.continue')}`;
        if (sig !== cardSig) {
          cardSig = sig;
          const last = c.idx >= c.lines.length - 1;
          const choices = mine && last && c.choices.length ? `<div class="sc-choices">${c.choices.map((x) => `<button type="button" data-choice="${x.id}">${esc(t(x.key))}</button>`).join('')}</div>` : '';
          const canSkip = mine && !(c.choices.length && last);
          const next = !mine
            ? `<span class="sc-next sc-watch">${esc(t('story.watching'))}</span>`
            : choices
              ? ''
              : `<span class="sc-next">${last ? '✓' : t('story.continue')} ▸</span>`;
          const skipBtn = canSkip
            ? `<button type="button" class="sc-skip" data-story="skip">${esc(t('story.skip'))}</button>${c.choices.length ? '' : `<button type="button" class="sc-skip sc-skipall" data-story="skipall">${esc(t('story.skip_all'))}</button>`}`
            : '';
          card.innerHTML = `<div class="sc-who"><span class="sc-ico">${lineWho(c).icon}</span><b>${esc(lineWho(c).name)}</b><i>${c.idx + 1}/${c.lines.length}</i></div><p class="sc-text">${esc(t(c.lines[c.idx]!))}</p><div class="sc-foot">${choices}${next}${skipBtn}</div>`;
          card.classList.toggle('watch', !mine);
        }
        card.hidden = false;
      }

      const near = st.card ? null : storyTargetNear(game.state);
      root.classList.toggle('story-near', !!near);
      if (!near) {
        if (!prompt.hidden) prompt.hidden = true;
        promptSig = '';
        return;
      }
      const stn = near.id === 'boat' || near.id === 'net' ? st.il[near.id] : null;
      const working = !!stn && !!(stn.owner || stn.helper);
      let phase = '';
      let pct = 0;
      if (working) {
        const clip = ilClip(game.state.simTime, st.il.t0).clip;
        phase = t(clip === 'telegraph' ? 'story.il_telegraph' : clip === 'attack' ? 'story.il_attack' : 'story.il_open');
        pct = Math.round(stn!.progress * 100);
      }
      const sig = `${near.id}|${near.prompt}|${working}|${phase}|${pct}`;
      if (sig !== promptSig) {
        promptSig = sig;
        const ico = near.id === 'boat' ? '🛶' : near.id === 'net' ? '🕸️' : near.id === 'lantern' ? '🏮' : near.id === 'bridge' ? '🌉' : near.id === 'cast_off' ? '🩹' : near.id.startsWith('cast_') ? '🖊️' : '💬';
        prompt.innerHTML = `<span class="sp-ico">${ico}</span><span class="sp-text">${esc(t(near.prompt))}</span>${working ? `<span class="sp-phase">${esc(phase)}</span><span class="sp-bar"><i style="width:${pct}%"></i></span>` : ''}`;
        prompt.dataset.working = working ? '1' : '';
      }
      prompt.hidden = false;
    },
  };
}

export function profilePickerHtml(game: Game): string {
  const cur = game.state.controlProfile;
  return `<div class="profile-picker"><h4>${esc(t('profile.title'))}</h4>${PROFILE_IDS.map(
    (id) =>
      `<button type="button" class="profile-card${id === cur ? ' on' : ''}" data-profile="${id}"><b>${esc(t('profile.' + id))}</b><small>${esc(t('profile.' + id + '_d'))}</small>${id === cur ? `<em>${esc(t('profile.on'))}</em>` : ''}</button>`,
  ).join('')}</div>`;
}

export function bindProfilePicker(panel: HTMLElement, game: Game, after: () => void): void {
  panel.querySelectorAll<HTMLElement>('[data-profile]').forEach((b) =>
    b.addEventListener('click', () => {
      game.command({ type: 'setControlProfile', profile: b.dataset.profile as ProfileId });
      after();
    }),
  );
}

export function museumHtml(game: Game): string {
  const st = game.state.story;
  const filled = MUSEUM_SLOTS.filter((s) => st.museum[s.id]).length;
  const who = (by: string): string => (by === game.state.activeId ? game.state.nickname : by);
  const cells = MUSEUM_SLOTS.map((s) => {
    const m = st.museum[s.id];
    return m
      ? `<div class="mu-slot on" data-slot="${s.id}"><span>${s.icon}</span><b>${esc(t('story.slot_' + s.id))}</b><small>${esc(t('museum.by').replace('{name}', who(m.by)))}</small></div>`
      : `<div class="mu-slot" data-slot="${s.id}"><span>?</span><small>${esc(t('museum.empty'))}</small></div>`;
  }).join('');
  return `<section class="museum"><h4>${esc(t('museum.title'))}</h4><p class="muted">${esc(t('museum.sub').replace('{n}', String(filled)).replace('{m}', String(MUSEUM_SLOTS.length)))}</p><div class="mu-grid">${cells}</div></section>`;
}

/** Adam's sun: nine dots on a ring (eight rays and the middle); tap them in order, the next one glows. */
const SUN_DOTS: [number, number][] = [
  [50, 50],
  [50, 14],
  [75, 25],
  [86, 50],
  [75, 75],
  [50, 86],
  [25, 75],
  [14, 50],
  [25, 25],
];

const FIREFLY_SPOTS: [number, number][] = [
  [12, 22],
  [70, 12],
  [38, 52],
  [82, 60],
  [22, 78],
];

export function renderMiniGames(panel: HTMLElement, game: Game): void {
  const st = game.state.story;
  panel.innerHTML = `<h3>${esc(t('mini.title'))}</h3><div class="mini-list">${MINI_GAMES.map(
    (id) => `<button type="button" class="mini-card" data-mini="${id}"><span>${id === 'fireflies' ? '✨' : id === 'garden' ? '🌱' : id === 'draw' ? '🖍️' : game.state.pet.id === 'luna' ? '🐶' : '🐱'}</span><b>${esc(t('mini.' + id))}</b><small>${esc(t('mini.' + id + '_d'))}</small><em>×${st.mini[id] ?? 0}</em></button>`,
  ).join('')}</div><div id="miniArena" class="mini-arena" hidden></div><button type="button" data-x="1">✕</button>`;
  const arena = panel.querySelector('#miniArena') as HTMLElement;
  const done = (id: string): void => {
    game.command({ type: 'storyMini', id });
    arena.innerHTML = `<div class="mini-done"><b>${esc(t('mini.done'))}</b><button type="button" data-again="${id}">${esc(t('mini.again'))}</button></div>`;
    arena.querySelector('[data-again]')!.addEventListener('click', () => start(id));
    rerenderList();
  };
  const rerenderList = (): void => {
    panel.querySelectorAll<HTMLElement>('[data-mini]').forEach((b) => {
      const em = b.querySelector('em');
      if (em) em.textContent = `×${game.state.story.mini[b.dataset.mini!] ?? 0}`;
    });
  };
  const start = (id: string): void => {
    arena.hidden = false;
    arena.dataset.game = id;
    if (id === 'fireflies') {
      let left = FIREFLY_SPOTS.length;
      arena.innerHTML = FIREFLY_SPOTS.map(([x, y], i) => `<button type="button" class="firefly" data-f="${i}" style="left:${x}%;top:${y}%" aria-label="${esc(t('mini.fireflies'))}">✨</button>`).join('');
      arena.querySelectorAll<HTMLElement>('.firefly').forEach((b) =>
        b.addEventListener('click', () => {
          b.remove();
          if (--left === 0) done(id);
        }),
      );
    } else if (id === 'garden') {
      const grow = ['🟫', '🌱', '🌿', '🌻'];
      const lv = [0, 0, 0];
      arena.innerHTML = lv.map((_, i) => `<button type="button" class="plot" data-p="${i}">${grow[0]}</button>`).join('');
      arena.querySelectorAll<HTMLElement>('.plot').forEach((b) =>
        b.addEventListener('click', () => {
          const i = Number(b.dataset.p);
          if (lv[i]! < 3) lv[i]!++;
          b.textContent = grow[lv[i]!]!;
          if (lv.every((x) => x >= 3)) done(id);
        }),
      );
    } else if (id === 'draw') {
      let next = 0;
      arena.innerHTML = SUN_DOTS.map(([x, y], i) => `<button type="button" class="sun-dot${i === 0 ? ' next' : ''}" data-d="${i}" style="left:${x}%;top:${y}%" aria-label="${i + 1}">${i + 1}</button>`).join('');
      arena.querySelectorAll<HTMLElement>('.sun-dot').forEach((b) =>
        b.addEventListener('click', () => {
          if (Number(b.dataset.d) !== next) return;
          b.classList.remove('next');
          b.classList.add('lit');
          b.textContent = '☀️';
          next++;
          const n = arena.querySelector<HTMLElement>(`[data-d="${next}"]`);
          if (n) n.classList.add('next');
          else done(id);
        }),
      );
    } else {
      let pets = 0;
      const ico = game.state.pet.id === 'luna' ? '🐶' : '🐱';
      arena.innerHTML = `<button type="button" class="pet-btn">${ico}</button><div class="pet-hearts"></div>`;
      const hearts = arena.querySelector('.pet-hearts') as HTMLElement;
      arena.querySelector('.pet-btn')!.addEventListener('click', () => {
        pets++;
        hearts.textContent = '❤️'.repeat(pets);
        if (pets >= 3) done(id);
      });
    }
  };
  panel.querySelectorAll<HTMLElement>('[data-mini]').forEach((b) => b.addEventListener('click', () => start(b.dataset.mini!)));
}

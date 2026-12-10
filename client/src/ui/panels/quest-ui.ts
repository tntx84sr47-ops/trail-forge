/**
 * T-22 Q1 client: scene card, main-quest pin, chapter banner, gold ring on the active step's site.
 * Reads `state.quests` only; every action is a command (`questScene`, `questSignal`). Never blocks play:
 * the card is a bottom sheet, the co-op partner sees a small "reading…" chip.
 */
import type { Game } from '@shared/types.ts';
import { readMs } from '@shared/subtitle.ts'; // ==== LEAD ==== D-1
import { SPEED_FACTOR } from '../story-subs.ts'; // ==== LEAD ==== STORY-SUBS reader speed
import { speakerSpot } from '@shared/speaker-spot.ts'; // ==== LEAD ==== D-2
import { setQuestSpeaker, setQuestWho } from '../../actors/npc-speaker'; // ==== LEAD ==== D-2b
import { ensureQuests, mainQuest, QUESTS } from '@shared/quests.ts';
import {
  CHOICE_SIGNAL,
  isMandatoryChoice,
  skipAction,
  SPEAKER_ICON,
  mainTarget,
  pendingScene,
  sceneById,
  sceneDriver,
  speakerName,
  stepText,
  titleOf,
  virtualKey,
  type ObjectiveCtx,
} from './q1-data.ts';
import { L, esc, loc, nameOf } from './text.ts';
import { holdGate } from '../input-hold.ts'; // LEAD (G1)
import { currentStoryMode, recapPush, skipLoop, readSpeed } from '../story-skip.ts'; // LEAD QUEST-UX-1 Q-A
import { wantQuestsTab } from './chapters.ts'; // LEAD QUEST-UX-1 Q-C

export type Projector = (x: number, y: number, z: number) => { sx: number; sy: number; behind: boolean };

export interface QuestUiDeps {
  root: HTMLElement;
  getGame: () => Game;
  getProjector: () => Projector | null;
}

export interface QuestUi {
  update(game: Game): void;
}

const SENT_HOLD_MS = 2500;

/** Scenes with no choice and no mandatory choice are subtitles; a decision keeps the card. */
const isSubtitle = (id: string, sc: { choices?: unknown[] }): boolean => !(sc.choices?.length ?? 0) && !isMandatoryChoice(id);

export function mountQuestUi({ root, getGame, getProjector }: QuestUiDeps): QuestUi {
  const layer = document.createElement('div');
  layer.id = 'q1-layer';
  layer.innerHTML = `
    <div id="q1-pin" class="q1-pin" hidden aria-hidden="true"><span class="q1-pin-arrow">▲</span><span class="q1-pin-text"></span><span class="q1-pin-dist"></span></div>
    <div id="q1-banner" class="q1-banner" hidden aria-live="polite"></div>
    <div id="q1-ring" class="q1-ring" hidden><i class="q1-ring-ico">✨</i></div>
    <div id="q1-reading" class="q1-reading" hidden></div>
    <div id="q1-talk" class="q1-talk" hidden aria-hidden="true">💬</div>
    <div id="q1-scene" class="q1-scene" hidden role="dialog"></div>`;
  root.appendChild(layer);
  const pin = layer.querySelector('#q1-pin') as HTMLElement;
  const pinArrow = pin.querySelector('.q1-pin-arrow') as HTMLElement;
  const pinText = pin.querySelector('.q1-pin-text') as HTMLElement;
  const pinDist = pin.querySelector('.q1-pin-dist') as HTMLElement;
  // LEAD Q-C: tap the tracker → the Quest log (one tracker, one place to read the whole quest)
  pin.addEventListener('click', () => { wantQuestsTab(); getGame()?.command({ type: 'openPanel', panel: 'journal' }); });
  const banner = layer.querySelector('#q1-banner') as HTMLElement;
  const ring = layer.querySelector('#q1-ring') as HTMLElement;
  const ringIco = ring.querySelector('.q1-ring-ico') as HTMLElement;
  const reading = layer.querySelector('#q1-reading') as HTMLElement;
  const card = layer.querySelector('#q1-scene') as HTMLElement;
  const talk = layer.querySelector('#q1-talk') as HTMLElement; // ==== LEAD ==== D-2 speech marker over the speaker in the world

  let cur: { id: string; idx: number; virtual: boolean } | null = null;
  let holdNpc = '';
  let holdLine = '';
  let holdKey = ''; // ==== STORY-SUBS L2 ==== the line that already asked its speaker to stand still
  const seenVirtual = new Set<string>();
  const sent = new Map<string, number>();
  const hold = holdGate(); // LEAD (G1)
  const closed = new Set<string>();
  let drainAt = 0;
  let cardSig = '';
  // ==== LEAD ==== D-1 (owner idea 18): a scene without choices is a SUBTITLE — it advances by reading time, nothing to tap
  let lineKey = '';
  let lineAt = 0;
  let pinSig = '';
  let known: { active: Set<string>; done: Set<string> } | null = null;
  let bannerUntil = 0;
  let bannerTimer = 0;

  const ctx = (game: Game): ObjectiveCtx => ({
    loc: loc(),
    nameOf,
    villageName: (id) => {
      const v = game.state.villages.find((x) => x.id === id);
      return v ? v.name[loc()] : id;
    },
  });

  function closeScene(game: Game, signal?: string): void {
    if (!cur) return;
    const id = cur.id;
    recapScene(game, id);
    if (cur.virtual) seenVirtual.add(virtualKey(game.state, id));
    sent.set(id, Date.now());
    closed.add(id);
    if (signal) game.command({ type: 'questSignal', key: signal });
    game.command({ type: 'questScene', id });
    cur = null;
    cardSig = '';
    card.hidden = true;
  }

  /** Record a scene in the Recap (once) so skipping never loses the story. */
  function recapScene(game: Game, id: string): void {
    const sc = sceneById(id);
    if (!sc) return;
    const l = loc();
    const hero = game.state.nickname;
    recapPush(`q1:${id}`, sc.lines.map((ln) => ({ who: speakerName(ln.who, l, hero), text: ln[l].replace(/\{hero\}/g, hero) })));
  }

  /** Skip all: close the scene on screen and every queued one, but stop at a scene that has choices. Returns how many closed. */
  function skipAll(game: Game): number {
    return skipLoop(() => {
      const pend = pendingScene(game.state, seenVirtual);
      if (!pend) return null;
      const sc = sceneById(pend.id);
      if (!sc || sc.choices?.length || isMandatoryChoice(pend.id)) return null; // the choice window is never skipped
      recapScene(game, pend.id);
      if (pend.virtual) seenVirtual.add(virtualKey(game.state, pend.id));
      sent.set(pend.id, Date.now());
      closed.add(pend.id);
      game.command({ type: 'questScene', id: pend.id });
      return `${pend.id}|${pend.virtual}`;
    });
  }

  function advance(game: Game): void {
    if (!cur) return;
    const sc = sceneById(cur.id);
    if (!sc) return closeScene(game);
    if (cur.idx < sc.lines.length - 1) {
      cur.idx += 1;
      return;
    }
    if (sc.choices?.length) return; // the choice buttons close it
    closeScene(game);
  }

  card.addEventListener('click', (e) => {
    const game = getGame();
    const el = e.target as HTMLElement;
    if (el.closest('[data-q1="skipall"]')) {
      skipAll(game);
      cur = null;
      cardSig = '';
      card.hidden = true;
      return;
    }
    const skip = el.closest('[data-q1="skip"]');
    if (skip) {
      const sc = cur ? sceneById(cur.id) : undefined;
      if (!cur || !sc) return closeScene(game);
      const act = skipAction(cur.id, sc.lines.length, cur.idx);
      if (act.kind === 'jump') {
        cur.idx = act.idx;
        cardSig = '';
        renderCard(game);
      } else if (act.kind === 'close') closeScene(game);
      return;
    }
    const ch = el.closest('[data-q1-choice]') as HTMLElement | null;
    if (ch && cur) {
      const sig = CHOICE_SIGNAL[cur.id]?.[ch.dataset.q1Choice!];
      return closeScene(game, sig);
    }
    advance(game);
  });

  function showBanner(text: string, sub: string): void {
    banner.innerHTML = `<b>${esc(text)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`;
    banner.hidden = false;
    banner.classList.remove('q1-banner-in');
    void banner.offsetWidth;
    banner.classList.add('q1-banner-in');
    window.clearTimeout(bannerTimer);
    bannerTimer = window.setTimeout(() => {
      banner.hidden = true;
    }, 1500);
    bannerUntil = Date.now() + 1500;
  }

  function trackChapters(game: Game): void {
    const q = ensureQuests(game.state);
    const active = new Set(Object.keys(q.active));
    const done = new Set(Object.keys(q.done));
    if (known) {
      for (const d of QUESTS) {
        if (d.mirror || d.side) continue;
        const title = titleOf(d.id, loc());
        const head = L(`Глава ${d.chapter}`, `Chapter ${d.chapter}`);
        if (done.has(d.id) && !known.done.has(d.id)) showBanner(`${head} · ${title}`, L('глава пройдена', 'chapter complete'));
        else if (active.has(d.id) && !known.active.has(d.id) && !done.has(d.id)) showBanner(`${head} · ${title}`, L('новая глава', 'new chapter'));
      }
    }
    known = { active, done };
  }

  function renderCard(game: Game): void {
    if (!cur) return;
    const sc = sceneById(cur.id);
    if (!sc) return closeScene(game);
    const line = sc.lines[Math.min(cur.idx, sc.lines.length - 1)]!;
    const last = cur.idx >= sc.lines.length - 1;
    const l = loc();
    const hero = game.state.nickname;
    const name = speakerName(line.who, l, hero);
    const text = line[l].replace(/\{hero\}/g, hero);
    const choices = last && sc.choices?.length ? sc.choices : [];
    const sub = isSubtitle(cur.id, sc);
    card.classList.toggle('q1-sub', sub); // ==== LEAD ==== D-1
    const sig = `${cur.id}|${cur.idx}|${l}|${name}|${text}|${choices.length}`;
    if (sig === cardSig) return;
    cardSig = sig;
    card.innerHTML = `
      <div class="q1-who"><span class="q1-ico">${SPEAKER_ICON[line.who] ?? '💬'}</span><b>${esc(name)}</b><i>${cur.idx + 1}/${sc.lines.length}</i></div>
      <p class="q1-text">${esc(text)}</p>
      <div class="q1-foot">
        ${choices.map((c) => `<button type="button" class="q1-choice" data-q1-choice="${esc(c.id)}">${esc(c[l])}</button>`).join('')}
        ${choices.length ? '' : sub ? `<span class="q1-next q1-n">${cur.idx + 1}/${sc.lines.length}</span>` : `<span class="q1-next">${last ? '✓' : L('Дальше', 'Next')} ▸</span>`}
        ${skipAction(cur.id, sc.lines.length, cur.idx).kind === 'none' ? '' : `<button type="button" class="q1-skip" data-q1="skip">${L('Пропустить', 'Skip')}</button>`}
        ${choices.length || (sc.choices?.length ?? 0) || isMandatoryChoice(cur.id) ? '' : `<button type="button" class="q1-skip q1-skipall" data-q1="skipall">${L('Пропустить всё ⏭', 'Skip all ⏭')}</button>`}
      </div>`;
  }

  /** D-2: a speech marker floats over whoever is speaking the line on screen, so the world says it, not a window. */
  function placeTalk(game: Game): void {
    const sc = cur ? sceneById(cur.id) : undefined;
    const pr = getProjector();
    const line = sc?.lines[Math.min(cur?.idx ?? 0, (sc?.lines.length ?? 1) - 1)];
    const spot = line && pr ? speakerSpot(game.state, line.who, cur && holdLine === `${cur.id}|${cur.idx}` ? holdNpc : undefined) : null; // ==== STORY-SUBS L2 ==== sticky speaker
    setQuestSpeaker(spot?.kind === 'villager' && cur && sc && !sc.choices?.length ? spot.npcId : null); // ==== LEAD ==== D-2b
    setQuestWho(line && cur && sc && !sc.choices?.length ? (spot?.kind === 'villager' ? spot.npcId : line.who) : null); // ==== LEAD ==== the speaker nods (Poser persona layer)
    // ==== STORY-SUBS L2 begin ==== D-2: the speaker walks up (~3 m) and stands still for the line, one npcHold per line
    if (spot?.kind === 'villager' && spot.npcId && cur && sc && !sc.choices?.length && line) {
      const k = `${cur.id}|${cur.idx}|${spot.npcId}`;
      if (k !== holdKey) {
        if (holdNpc && holdNpc !== spot.npcId) game.command({ type: 'npcHold', id: holdNpc, seconds: 0 });
        holdKey = k;
        holdNpc = spot.npcId;
        holdLine = `${cur.id}|${cur.idx}`;
        const p = game.state.player.position;
        const walkS = Math.max(0, Math.hypot(spot.x - p.x, spot.z - p.z) - 3) / 1.2;
        const readS = (readMs(line[loc()].length) * SPEED_FACTOR[readSpeed()]) / 1000;
        game.command({ type: 'npcHold', id: spot.npcId, seconds: walkS + readS + 1.5 });
      }
    } else {
      if (holdNpc) game.command({ type: 'npcHold', id: holdNpc, seconds: 0 }); // the line is over: back to work
      holdKey = '';
      holdNpc = '';
      holdLine = '';
    }
    // ==== STORY-SUBS L2 end ====
    if (!spot || !pr || !cur || !(sc && !sc.choices?.length)) {
      talk.hidden = true;
      return;
    }
    const gy = game.heightAt(spot.x, spot.z);
    const pt = pr(spot.x, gy + spot.up, spot.z);
    const W = window.innerWidth;
    const H = window.innerHeight;
    if (pt.behind || pt.sx < 12 || pt.sx > W - 12 || pt.sy < 12 || pt.sy > H - 12) {
      talk.hidden = true;
      return;
    }
    talk.hidden = false;
    talk.dataset.who = line!.who;
    talk.style.left = `${pt.sx}px`;
    talk.style.top = `${pt.sy}px`;
  }

  // ==== STORY-SUBS L2 begin ==== the tracker rides above the subtitle bar (they overlapped at 956x440 and the pin was untappable)
  function liftPin(): void {
    if (!card.hidden && card.classList.contains('q1-sub')) pin.style.bottom = `${Math.max(0, Math.round(window.innerHeight - card.getBoundingClientRect().top + 6))}px`;
    else if (pin.style.bottom) pin.style.bottom = '';
  }
  // ==== STORY-SUBS L2 end ====

  function renderPin(game: Game): void {
    const st = game.state;
    const mq = mainQuest(st);
    const mt = mainTarget(st);
    if (!mq || !mt || st.panel) {
      pin.hidden = true;
      ring.hidden = true;
      return;
    }
    const l = loc();
    const title = titleOf(mt.def.id, l);
    const what = stepText(mt.step, ctx(game));
    const prog = mt.def.steps.findIndex((x) => x.id === mt.step.id) + 1;
    const text = `${L('Гл.', 'Ch.')} ${mt.def.chapter} · ${title} ${prog}/${mt.def.steps.length} — ${what}`;
    const sig = `${text}`;
    if (sig !== pinSig) {
      pinSig = sig;
      pinText.textContent = text;
    }
    pin.hidden = false;
    liftPin(); // ==== STORY-SUBS L2 ====
    const pr = getProjector();
    const tg = mt.target;
    if (!tg) {
      pinArrow.style.visibility = 'hidden';
      pinDist.textContent = '';
      ring.hidden = true;
      return;
    }
    const p = st.player.position;
    const dist = Math.hypot(tg.x - p.x, tg.z - p.z);
    pinDist.textContent = `${Math.round(dist)} ${L('м', 'm')}`;
    if (!pr) {
      pinArrow.style.visibility = 'hidden';
      ring.hidden = true;
      return;
    }
    const gy = game.heightAt(tg.x, tg.z);
    const W = window.innerWidth;
    const H = window.innerHeight;
    const s0 = pr(tg.x, gy + 0.2, tg.z);
    let dx = s0.sx - W / 2;
    let dy = s0.sy - H / 2;
    if (s0.behind) {
      dx = -dx;
      dy = -dy;
      if (Math.abs(dx) < 1) dx = 1;
    }
    const inside = !s0.behind && s0.sx > 20 && s0.sx < W - 20 && s0.sy > 22 && s0.sy < H - 24;
    pinArrow.style.visibility = 'visible';
    pinArrow.style.transform = `rotate(${(Math.atan2(dy, dx) * 180) / Math.PI + 90}deg)`;
    if (!inside || dist < 2) {
      ring.hidden = true;
      return;
    }
    const rr = tg.radius ?? 8;
    const ex = pr(tg.x + rr, gy + 0.2, tg.z);
    const ez = pr(tg.x, gy + 0.2, tg.z + rr);
    const rpx = Math.max(18, Math.min(150, Math.max(Math.hypot(ex.sx - s0.sx, ex.sy - s0.sy), Math.hypot(ez.sx - s0.sx, ez.sy - s0.sy))));
    ring.hidden = false;
    ringIco.textContent = tg.icon;
    ring.style.left = `${s0.sx}px`;
    ring.style.top = `${s0.sy}px`;
    ring.style.width = `${rpx * 2}px`;
    ring.style.height = `${rpx * 0.8}px`;
  }

  return {
    update(game) {
      const st = game.state;
      if (!st.quests) return;
      trackChapters(game);
      renderPin(game);
      if (bannerUntil && Date.now() > bannerUntil) {
        banner.hidden = true;
        bannerUntil = 0;
      }

      if (card.hidden) talk.hidden = true; // ==== LEAD ==== D-2 (placeTalk shows it again below while a line is on screen)
      const blocked = !!st.panel || !!st.story?.card;
      let pend = pendingScene(st, seenVirtual);
      if (pend && !pend.virtual && closed.has(pend.id)) {
        // The engine re-queues the scene of a step it just finished; this player has read it already.
        if (sceneDriver(st) === st.activeId && Date.now() - drainAt > 800) {
          drainAt = Date.now();
          game.command({ type: 'questScene', id: pend.id });
        }
        pend = null;
      }
      const recentlySent = pend ? Date.now() - (sent.get(pend.id) ?? 0) < SENT_HOLD_MS : false;
      if (!pend || recentlySent) {
        if (cur) {
          cur = null;
          cardSig = '';
        }
        card.hidden = true;
        reading.hidden = true;
        return;
      }
      if (sceneDriver(st) !== st.activeId) {
        cur = null;
        cardSig = '';
        card.hidden = true;
        reading.textContent = L('📖 Читает историю…', '📖 Reading the story…');
        reading.hidden = false;
        return;
      }
      reading.hidden = true;
      // LEAD QUEST-UX-1: Story mode "skip" closes every non-choice scene by itself (and keeps it in the Recap)
      if (currentStoryMode() === 'skip' && !blocked) {
        const sc0 = sceneById(pend.id);
        if (sc0 && !sc0.choices?.length && !isMandatoryChoice(pend.id) && skipAll(game) > 0) {
          cur = null;
          cardSig = '';
          card.hidden = true;
          return;
        }
      }
      // LEAD (G1): a card never OPENS under the thumb while aiming or holding Fire (it ate the Fire tap and skipped the
      // story at once); it opens a moment after release. A card already on screen stays.
      if (blocked || !hold.mayOpen(card.hidden, st)) {
        card.hidden = true;
        lineKey = ''; // the subtitle clock stops while the line is not on screen
        return;
      }
      if (!cur || cur.id !== pend.id) {
        cur = { id: pend.id, idx: 0, virtual: pend.virtual };
        cardSig = '';
      }
      card.hidden = false;
      renderCard(game);
      placeTalk(game); // ==== LEAD ==== D-2
      // ==== LEAD ==== D-1 subtitle: the line leaves by itself after its reading time (the clock runs only while it is on screen)
      const scNow = sceneById(cur.id);
      if (scNow && isSubtitle(cur.id, scNow)) {
        const k = `${cur.id}|${cur.idx}|${loc()}`;
        if (k !== lineKey) {
          lineKey = k;
          lineAt = Date.now();
        } else if (Date.now() - lineAt >= readMs(scNow.lines[Math.min(cur.idx, scNow.lines.length - 1)]![loc()].length) * SPEED_FACTOR[readSpeed()]) {
          lineKey = '';
          advance(game);
        }
      } else lineKey = '';
    },
  };
}

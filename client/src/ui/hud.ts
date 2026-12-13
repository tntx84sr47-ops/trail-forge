import { caravanInfo } from '@shared/caravan.ts'; // ==== LEAD ==== G-8a
import { safePlate, type SafePlate } from '@shared/safe-plate.ts'; // ==== LEAD ==== P0 S-af6846e
import { kidCoinsHtml, ensureKidCoinsCss } from './panels/items-kid-coins.ts'; // ==== ITEMS ==== LR-1
import { scheduleClearHud } from './hud-clear.ts'; // ==== LEAD ====
import { planChain, chainCraftable, chainOutputs } from '../../../shared/craft-chain.ts'; // ==== LEAD ====
import { companionFeatureOn } from '../../../shared/companion-feature.ts'; // ==== LEAD ====
import { installScrollFade, updateScrollFade } from './scroll-fade.ts'; // ==== LEAD ====
import { installDockOffset } from './dock-offset.ts'; // ==== LEAD ====
import { repairKeyFor, toolBroken } from '../../../shared/tool-broken.ts'; // ==== LEAD ==== S-98c591f
import { getGfxMode, setGfxMode, type GfxMode } from '../render/quality';
import { installTouchRescue } from './touch-rescue.ts';
import { feelDrag } from '../input/camera-feel.ts'; // ==== GROK ====
import { promptActOn } from './play-flags.ts'; // ==== GROK ====
import { noteCam } from '../camera/gestures.ts'; // ==== GROK ====
import { liftPrompt, seenBoom } from '@shared/camera-play.ts'; // ==== GROK ====
import { showPinchHint } from './pinch-hint.ts'; // ==== GROK ====
import { mountPlaySettings } from './play-settings.ts'; // ==== GROK ====
import { installQaTester } from './qa-tester.ts';
import { exchangeOf } from '@shared/market.ts';
import { judgePerf } from '@shared/perf-budget.ts'; // ==== LEAD G3 ====
import { deviceTier } from '../combat/device-tier.ts'; // ==== LEAD G3 ====
import {
  clampToMinimapEdge,
  packDestGuide,
  packDestMapPoint,
  packMinimapHaulStyle,
} from '@shared/pack-dest-guide.ts';
import { marketHtml, bindMarket, exchangeHtml, bindExchange, e1Signature, marketHint } from './e1-ui';
import { mountPanels } from './panels';
import { tradeBodyHtml } from './panels/barter-ui';
import { mountStoryUi, profilePickerHtml, bindProfilePicker, museumHtml, renderMiniGames } from './o1-ui';
import { PROFILES } from '@shared/profiles.ts';
import { t, has, getLocale, setLocale, type Locale } from '../i18n';
import ivaJournal from '../../../data/story/journal.json';
import { ITEMS } from '../data/items';
import { gi, ico, esc, itemIco, iconizeText } from './gicon';
import { hotbarIconHtml, orbIconHtml, panelShell } from './icon-atlas'; // G169
import { filterChatLog, chatTabLabel } from './panels/chat-tabs'; // G172
import { RECIPES } from '../data/recipes';
import { BUILDABLES } from '../data/buildables';
import { buildablePic, recipePic, recipePicId, recipeWipPic } from './building-art';
import { ALBUM_CARDS, GEAR } from '@shared/data.ts';
import { saveFilePayload, codeFromSaveText } from '@shared/save.ts';
import { nearestSignpost, signposts } from '@shared/travel.ts';
import { phraseKey } from '@shared/chat.ts';
import { CART_CAPACITY, CART_REACH, cargoCount, traderWish } from '@shared/trade-route.ts';
import { traderPriceMul, traderSat, TRADER_RECOVER_SEC } from '@shared/economy.ts'; // ==== GROK:traderMeter ====
import { DAY_SEC } from '@shared/building.ts';
import { hpOf, maxHp, isPlayerBuilt, LOCKABLE, OPENABLE } from '@shared/building.ts';
import { inspectBlock, quoteBlockUpgrade, BUILD_UPGRADE_REACH } from '@shared/block-upgrade.ts';
import { plainTotal } from '@shared/inventory.ts';
import { roomLink, type TfClient, type NetMember } from '../net/tf-client.ts';
import { SKILL_BRANCHES, SKILL_MAX_RANK, skillEffects, skillPointsFree, ranksOf } from '@shared/skills.ts';
import { levelStats } from '@shared/balance.ts';
import { mountItemsWeight } from './panels/items-weight.ts'; // ==== ITEMS ==== B3
import { mountItemsUi, itemsCard, itemIcon, bagStackMarks } from './panels/items-ui.ts'; // ==== ITEMS ==== B4 + Grok bag sg
import { craftQualityRow } from './panels/items-ui.ts'; // ==== ITEMS ==== I-E3
import { craftProgressView } from '../render/gfx/craft-progression-art.ts'; // ==== LEAD ==== ChatGPT craft progression view
import { professionsHtml } from './panels/items-skills.ts'; // ==== ITEMS ==== I8
import { craftJournalHtml } from './craft-journal-ui.ts'; // ==== LEAD ==== CRAFT-2 §6.2
import { wireHoldMake, holdMakeHint } from './hold-make.ts'; // ==== LEAD ==== CRAFT-2 hold-Make
import { craftQueueCap, queueSlotsHtml, queueUpHtml, wireQueueUp, growsHtml, growsSig } from './panels/items-craft-queue.ts'; // ==== ITEMS ==== IQ1
import { gearTotal } from '@shared/tool-sheet.ts'; // ==== ITEMS ==== I-B2d
import { itemTip } from '@shared/item-tip.ts'; // ==== ITEMS ==== I-C5
import { recipeShown } from '@shared/craft.ts'; // ==== ITEMS ==== RANGED-1 Hardcore-only recipes
import { benchMentored } from '@shared/bench-mentor.ts'; // ==== LEAD ==== CRAFT-2 mentor chip
import { mountPanelI18n } from './panels/panel-i18n.ts'; // ==== WORLD ==== L-i18n
import { markGatherRing } from './gather-ring-broken.ts'; // ==== WORLD ==== S-8d5ca8e
import { applyUiScale, loadUiScale } from '../input/ui-scale.ts';
import { mountKeysPanel } from '../input/keys-panel.ts'; // ==== LEAD ====
import { dollExtrasHtml, dollToolbarHtml, compareHtml, betterIdx, onlyBetter, cellBadge, wearBadge, wearUpClass, bindLoadout, bagTab, bagTabsHtml } from './loadout-ui.ts'; // ==== LEAD ==== loadout / GEAR-UX-1
import { currentStoryMode, setStoryMode, readSpeed, setReadSpeed } from './story-skip.ts'; // ==== LEAD ==== QUEST-UX-1
import { chainCardHtml, ensureChainCss } from './item-chain-card.ts'; // ==== LEAD ==== G-2 chain viewer
import { installKeyBadges, onInputModeChange, pcTutorialProgress, pcTutorialReset, pcTutorialText } from '../input/key-badges.ts'; // ==== LEAD ====
import { villageWagesHtml } from './panels/village-wages.ts'; // ==== GROK:vWages ====
import { calmEffectsOn, setCalmEffects } from './panels/calm-toggle.ts'; // ==== GROK:calmFx ====
import { bindFullscreenButton } from './fullscreen.ts'; // ==== GROK:fullscreen ====
import { aimBuildAt, isBuildAiming, setBuildGroundHit } from './panels/build-aim.ts'; // ==== GROK:buildAim ====
import { nearStation, GOAL_META } from '@shared/hints.ts';
import {
  CRAFT_CATS,
  CRAFT_QUEUE_MAX,
  craftMaxQty,
  recipeCat,
  recipeIcon,
  recipeLocked,
  recipeOutputId,
  recipeSingle,
  recipeTime,
  type CraftCat,
} from '@shared/craft.ts';
import {
  SKIN_TONES,
  HAIR_COLORS,
  CLOTH_COLORS,
  SHOE_COLORS,
  HAIR_STYLES,
  BEARD_STYLES,
  TOP_STYLES,
  BOTTOM_STYLES,
  SHOE_STYLES,
} from '@shared/hero-look.ts';
import {
  listPhrases,
  listEmoji,
  listNicknames,
  localizeNickname,
  hintsFor,
  LOCAL_PLAYER_ID,
  pickLine,
  relationOf,
  stanceOf,
  isElder,
  hireCostFor,
  villageInfoText,
  VILLAGE_SPECS,
  jacquelinePresenceKind,
  goalMarkers,
  type Game,
} from '@shared/index.ts';
import changelog from '../../../data/changelog.json';
import scienceJson from '../../../data/science.json';
import {
  buildReportCode,
  captureCanvasShot,
  copyText,
  downloadBlob,
  getErrorLogText,
  installConsoleCapture,
} from '../bug-report';
import { addPhoto, listPhotos, PHOTO_FRAMES, PHOTO_STICKERS } from '../save/photo-album';
import { crossbowLive, offeredHere } from '@shared/combat/crossbow.ts'; // ==== COMBAT ==== K8c crossbow Aim / Fire (Hardcore only); K15 lists
import { markCalming } from '../combat/aim-calm'; // ==== COMBAT ==== S-833d825 amber reticle over a calming creature
import { resetCombatHints } from '../combat/hint-reset'; // ==== COMBAT ==== S-bec0ae1 parent reset of one-time hints
import { drawMinimapHorse } from './minimap-horse.ts'; // ==== WORLD ==== W54 S-6ac8d5e

declare const __TF_BUILD_SHA__: string;
declare const __TF_VERSION__: string;

/**
 * Control scheme inspired by current top open-world mobile games
 * (Genshin / Zelda-like): left stick, right look drag, 1–2 big action orbs,
 * jump, contextual skill (aim when ranged). Everything else lives in Menu/Bag.
 */
export interface HudControls {
  jump: boolean;
  crouch: boolean;
  sprint: boolean;
  autoRun: boolean;
  action: boolean;
  actionHold: boolean;
  /** LEAD: a Fire button (either side) is held; COMBAT's charge tools read it. */
  fireHeld: boolean;
  toggleView: boolean;
  swapChar: boolean;
  aim: boolean;
  mount: boolean;
  stickX: number;
  stickZ: number;
  lookDx: number;
  lookDy: number;
}

export interface HudHandles {
  root: HTMLElement;
  controls: HudControls;
  setFps(n: number): void;
  setTutorialStep(n: number): void;
  setPerf(stats: {
    fps: number;
    drawCalls: number;
    triangles: number;
    geometries: number;
    textures: number;
    quality: string;
  } | null): void;
  setPos(x: number, z: number): void;
  setMode(mode: 'third' | 'first'): void;
  setCharacter(id: string): void;
  setProjector(fn: (x: number, y: number, z: number) => { sx: number; sy: number; behind: boolean }): void;
  setGroundTap(fn: (sx: number, sy: number) => void): void;
  /** G148: camera→ground probe for Rust-like build ghost drag. */
  setGroundHit(fn: ((sx: number, sy: number) => { x: number; z: number } | null) | null): void;
  setNet(net: TfClient): void;
  /** Speech bubble of a remote member (4 s). */
  remoteSay(id: string, text: string): void;
  setScore(n: number): void;
  render(game: Game): void;
  toast(key: string, args?: Record<string, string | number>): void;
  showErrorReportToast(): void;
  applyA11y(game: Game): void;
  refreshText(): void;
}

function legendHtml(): string {
  const rows: [string, string][] = [
    ['<i class="presence-tri jac online lg"></i>', 'legend.player_on'],
    ['<i class="presence-tri jac offline lg"></i>', 'legend.player_off'],
    ['<span class="edge-tag ai lg">← Name 24</span>', 'legend.edge'],
    ['<span class="goal-marker lg"><span class="gm-l">📜</span><span class="gm-d">120</span><span class="gm-a">▼</span></span>', 'legend.goal'],
    ['<span class="hint-craft lg">🪓✓</span>', 'legend.can'],
  ];
  return `<div class="legend"><h4>${t('legend.title')}</h4>${rows
    .map(([icon, key]) => `<div class="lg-row"><span class="lg-i">${icon}</span><span class="lg-t">${t(key)}</span></div>`)
    .join('')}</div>`;
}

/** Human name for an item / placeable id ("plank" → "Доски"); falls back to the id. */
function itemName(id: string): string {
  const k = 'item.' + id;
  const v = t(k);
  return v !== k ? v : id;
}

function fmt(key: string, args?: Record<string, string | number>, rich = false) {
  let s = rich ? esc(t(key)) : t(key);
  if (args)
    for (const [k, v] of Object.entries(args)) {
      // ids in toast args are shown as names with their icon, never as raw ids
      let shown = String(v);
      if (k === 'item' || k === 'id') {
        shown = rich
          ? `${itemIco(shown)} ${esc(itemName(shown))}`.trim()
          : `${ITEMS[shown as keyof typeof ITEMS]?.icon ?? ''} ${itemName(shown)}`.trim();
      } else if (k === 'station') shown = rich ? esc(t('station.' + shown)) : t('station.' + shown);
      else if (k === 'type' && has('vbt.' + shown)) shown = rich ? esc(t('vbt.' + shown)) : t('vbt.' + shown); // ==== WORLD ==== village building names in toasts
      else if (k === 'tier' && has('vtier.' + shown)) shown = rich ? esc(t('vtier.' + shown)) : t('vtier.' + shown); // ==== LEAD ==== village tier names (was the raw key "hamlet")
      else if (k === 'prof' && has('prof.' + shown)) shown = rich ? esc(t('prof.' + shown)) : t('prof.' + shown); // ==== LEAD ==== G-7b trade names in toasts
      else if (rich) shown = k === 'icon' ? ico(shown) : esc(shown);
      s = s.replace(`{${k}}`, shown);
    }
  return rich ? iconizeText(s) : s;
}

/** Real camera projection for HUD overlays (set by main.ts each frame). Claude fix: overlays used a
 *  hand-made fake projection with a mirrored rotation, so markers, the aim path and the reticle were off. */
type HudProjector = (x: number, y: number, z: number) => { left: number; top: number; inFront: boolean };
let hudProjector: HudProjector | null = null;
/** Diary lines are i18n keys, except Keeper Iva's pages (Q1 hands out `iva_NN`; texts live in data/story/journal.json). */
function journalLine(k: string): string {
  const page = ivaJournal.pages.find((p) => p.id === k);
  if (!page) return t(k);
  const l = getLocale() === 'ru' ? page.ru : page.en;
  return `<b>${l.title}</b><br>${l.text}`;
}

export function setHudProjector(fn: HudProjector) {
  hudProjector = fn;
}

export function mountHud(parent: HTMLElement, game: Game): HudHandles {
  installDockOffset(); // ==== LEAD ==== near-action chips start below the vitals strip, whatever its height
  const root = document.createElement('div');
  root.id = 'hud';
  root.innerHTML = `
    <div id="rotateGate" class="rotate-gate" hidden>
      <div class="rotate-card">
        <div class="rotate-phone" aria-hidden="true"></div>
        <p data-i18n="orient.landscape"></p>
      </div>
    </div>
    <header class="topbar slim">
      <div class="brand-block">
        <div class="brand" data-i18n="app.title"></div>
        <div class="vitals" id="vitals">
          <div class="lvl-row"><span data-i18n="hud.level"></span> <b id="lvl">1</b> · <span data-i18n="hud.score"></span> <i id="score">0</i></div>
          <div class="bar hp" title="HP"><span class="bar-label" role="img" aria-label="${t('hud.hp')}">${gi('heart')}</span><i id="hpFill"></i><em id="hpText">100/100</em></div>
          <div class="bar sta" title="Stamina"><span class="bar-label" role="img" aria-label="${t('hud.stamina')}">${gi('stamina')}</span><i id="staFill"></i><em id="staText">100/100</em></div>
          <div class="bar air" id="airBar" title="Air" hidden><span class="bar-label" role="img" aria-label="${t('hud.breath')}">${gi('air')}</span><i id="airFill"></i><em id="airText">20</em></div>
          <div class="bar thi" title="Thirst"><span class="bar-label" role="img" aria-label="${t('hud.thirst')}">${gi('water')}</span><i id="thiFill"></i><em id="thiText">100</em></div>
          <div class="bar xp" title="XP"><span class="bar-label" role="img" aria-label="${t('hud.xp')}">${gi('xp')}</span><i id="xpFill"></i><em id="xpText">0/40</em></div>
          <div class="bar labor" title="Labor"><span class="bar-label" role="img" aria-label="${t('hud.labor')}">${gi('labor')}</span><i id="labFill"></i><em id="labText">100</em></div>
        </div>
      </div>
      <div class="top-actions">
        <span class="fps-chip"><i id="fps">0</i> FPS</span>
        <div id="perfHud" class="perf-hud" hidden></div>
        <button type="button" class="icon-btn" data-act="craft" title="craft">${gi('hammer')}</button>
        <button type="button" class="icon-btn" data-act="bag" title="bag">${gi('bag')}</button>
        <button type="button" class="icon-btn" data-act="menu" title="menu">☰</button>
        <button type="button" class="chip tiny" data-act="fs" data-i18n-aria="ui.fullscreen" title="fullscreen" aria-pressed="false">⛶</button>
        <button type="button" class="chip tiny" data-act="lang">EN</button>
      </div>
    </header>
    <div class="minimap-wrap" id="minimapWrap">
      <canvas id="minimap" width="168" height="168" aria-label="minimap"></canvas>
      <div class="minimap-tag" data-i18n="hud.minimap"></div>
    </div>
    <div id="toast" class="toast" hidden></div>
    <button type="button" id="errorToast" class="toast error-toast" hidden></button>
    <div id="childHint" class="child-hint" hidden></div>
    <div id="tutorial" class="tutorial" hidden aria-live="polite">
      <span class="tut-arrow" id="tutArrow" aria-hidden="true">↙</span>
      <span class="tut-text" data-i18n="tutorial.1"></span>
      <button type="button" id="tutSkip" class="tut-skip" data-i18n="tutorial.skip">Skip</button>
    </div>
    <div id="toastStack" class="toast-stack" aria-live="polite"></div>
    <div id="fpsBig" class="fps-big" hidden aria-hidden="true"></div>
    <div id="levelBanner" class="level-banner" hidden></div>
    <div id="worldPrompt" class="world-prompt" hidden></div>
    <div id="centerDot" class="center-dot" hidden></div>
    <div id="reticle" class="reticle" hidden></div>
    <svg id="aimPath" class="aim-path" hidden></svg>
    <div id="nativeBar" class="native-bar" hidden></div>
    <div id="gatherBar" class="gather-bar" hidden></div>
    <div id="thoughtLayer" class="thought-layer" aria-live="polite"></div>
    <div id="speechLayer" class="speech-layer" aria-live="polite"></div>
    <div id="presenceLayer" class="presence-layer"></div>
    <div id="netBanner" class="net-banner" hidden></div>
    <div id="iconTip" class="icon-tip" hidden></div>

    <div class="stick-zone" id="stickZone" aria-hidden="true">
      <div class="stick" id="stick" hidden>
        <div class="stick-ring"></div>
        <div class="knob" id="knob"></div>
      </div>
    </div>
    <div class="look-pad" id="lookPad"></div>
      <button type="button" class="orb fire fire2 fire2-left" data-btn="fire2" hidden data-i18n="btn.fire">Fire</button> <!-- ==== LEAD ==== second Fire on the left: the right thumb stays on the look pad while the left hand runs and fires -->

    <div class="combat" id="combat">
      <button type="button" class="orb crouch" data-btn="crouch" data-i18n="btn.crouch">Crouch</button>
      <button type="button" class="orb jump" data-btn="jump" data-i18n="btn.jump"></button>
      <button type="button" class="orb skill hold" data-btn="aim" data-i18n="btn.aim" hidden></button>
      <button type="button" class="orb fire" data-btn="fire" hidden data-i18n="btn.fire">Fire</button>
      <button type="button" class="orb attack" data-btn="action" data-i18n-aria="btn.action" aria-label="Action">
        <span class="orb-ico" id="actionIco">${orbIconHtml('action')}</span>
        <span class="orb-cap" id="actionCap" hidden></span>
        <svg class="orb-ring" viewBox="0 0 84 84" aria-hidden="true"><circle id="actionRing" cx="42" cy="42" r="36" /></svg>
      </button>
      <button type="button" class="orb party" data-btn="party" data-i18n="btn.party">Team</button>
      <div id="partyMenu" class="party-menu" hidden>
        <!-- ==== GROK:party begin ==== -->
        <button type="button" data-party="adam" data-i18n="btn.carry">Adam</button>
        <button type="button" data-party="jac-toggle" data-i18n="btn.jac_toggle_on">Companion</button> <!-- ==== LEAD ==== J1 -->
        <button type="button" data-party="jac-order" data-i18n="btn.jac_come">Come</button>
        <button type="button" data-party="jac-guard" data-i18n="btn.jac_guard">Guard</button>
        <!-- ==== GROK:party end ==== -->
      </div>
    </div>

    <div class="hotbar" id="hotbar"></div>
    <div id="panel" class="panel" hidden></div>
    <div id="menu" class="menu" hidden></div>
  `;
  parent.appendChild(root);

  const controls: HudControls = {
    jump: false,
    crouch: false,
    sprint: false,
    autoRun: false,
    action: false,
    actionHold: false,
    fireHeld: false, // ==== LEAD ====
    toggleView: false,
    swapChar: false,
    aim: false,
    mount: false,
    stickX: 0,
    stickZ: 0,
    lookDx: 0,
    lookDy: 0,
  };

  const fpsEl = root.querySelector('#fps') as HTMLElement;
  const scoreEl = root.querySelector('#score') as HTMLElement;
  const lvlEl = root.querySelector('#lvl') as HTMLElement;
  const hpFill = root.querySelector('#hpFill') as HTMLElement;
  const staFill = root.querySelector('#staFill') as HTMLElement;
  const airBar = root.querySelector('#airBar') as HTMLElement;
  const airFill = root.querySelector('#airFill') as HTMLElement;
  const airText = root.querySelector('#airText') as HTMLElement;
  const thiFill = root.querySelector('#thiFill') as HTMLElement;
  const labFill = root.querySelector('#labFill') as HTMLElement;
  const xpFill = root.querySelector('#xpFill') as HTMLElement;
  const hpText = root.querySelector('#hpText') as HTMLElement;
  const staText = root.querySelector('#staText') as HTMLElement;
  const thiText = root.querySelector('#thiText') as HTMLElement;
  const labText = root.querySelector('#labText') as HTMLElement;
  const xpText = root.querySelector('#xpText') as HTMLElement;
  const rotateGate = root.querySelector('#rotateGate') as HTMLElement;
  const toastEl = root.querySelector('#toast') as HTMLElement;
  const errorToastEl = root.querySelector('#errorToast') as HTMLButtonElement;
  const childHintEl = root.querySelector('#childHint') as HTMLElement;
  const panelEl = root.querySelector('#panel') as HTMLElement;
  // ==== WORLD begin ==== L-i18n (G81/G83/G97): controls / parental / photo bodies get RU text after hud draws them
  mountPanelI18n(panelEl, () => game.state);
  // ==== WORLD end ====
  const storyUi = mountStoryUi(root, () => game);
  // ==== GROK:q1w1 begin ====
  const q1w1 = mountPanels({ root, panelEl, getGame: () => game, getProjector: () => projector });
  // ==== GROK:q1w1 end ====
  const itemsHud = mountItemsWeight(root); // ==== ITEMS ==== B3 weight bar + weak-spot chip
  const itemsUi = mountItemsUi(root, () => game); // ==== ITEMS ==== B4 repair / compare / odds overlays
  const storyCardEl = root.querySelector('#storyCard') as HTMLElement;
  const storyPromptEl = root.querySelector('#storyPrompt') as HTMLElement;
  installConsoleCapture();
  let lastReportCode = '';
  let photoFrame: (typeof PHOTO_FRAMES)[number] = 'oak';
  let photoStickers: string[] = [];

  errorToastEl.onclick = () => {
    errorToastEl.hidden = true;
    game.command({ type: 'openPanel', panel: 'report' });
  };
  const tutorialEl = root.querySelector('#tutorial') as HTMLElement;
  const tutArrowEl = root.querySelector('#tutArrow') as HTMLElement;
  const tutSteps = [
    { key: 'tutorial.1', arrow: '↙', place: 'stick' },
    { key: 'tutorial.2', arrow: '↗', place: 'look' },
    { key: 'tutorial.3', arrow: '↘', place: 'action' },
    { key: 'tutorial.4', arrow: '↗', place: 'bag' },
  ] as const;
  let tutIdx = 0;
  let tutDismissed = false;
  let tutVisible = false;
  let tutLookAcc = 0;
  const tutSpan = tutorialEl.querySelector('.tut-text') as HTMLElement;
  const tutSkip = root.querySelector('#tutSkip') as HTMLButtonElement;
  function dismissTutorial() {
    tutDismissed = true;
    tutVisible = false;
    tutorialEl.hidden = true;
    window.dispatchEvent(new Event('tf:tutorial-done')); // ==== GROK ==== controls card once
  }
  function applyTutStep() {
    const step = tutSteps[Math.min(tutIdx, tutSteps.length - 1)]!;
    const key = game.state.childMode ? step.key.replace('tutorial.', 'tutorial.c') : step.key;
    tutSpan.setAttribute('data-i18n', key);
    tutSpan.textContent = (!game.state.childMode && pcTutorialText(tutIdx)) || t(key); // ==== LEAD ==== PC wording (keys, mouse)
    pcTutorialReset();
    tutArrowEl.textContent = step.arrow;
    tutorialEl.dataset.place = step.place;
  }
  function advanceTutorial(from: number) {
    if (tutDismissed || tutIdx !== from) return;
    tutIdx++;
    if (tutIdx >= tutSteps.length) dismissTutorial();
    else applyTutStep();
  }
  tutSkip.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    dismissTutorial();
  });
  tutSkip.addEventListener('click', dismissTutorial);
  applyTutStep();
  onInputModeChange(applyTutStep); // ==== LEAD ====
  const toastStack = root.querySelector('#toastStack') as HTMLElement;
  const worldPrompt = root.querySelector('#worldPrompt') as HTMLElement;
  if (promptActOn()) { // ==== GROK ==== the pill is the Action button
    worldPrompt.classList.add('act');
    worldPrompt.setAttribute('role', 'button');
    worldPrompt.tabIndex = 0;
    worldPrompt.addEventListener('pointerup', (e) => {
      if (worldPrompt.hidden) return;
      e.preventDefault();
      e.stopPropagation();
      controls.action = true;
    });
  }
  const levelBanner = root.querySelector('#levelBanner') as HTMLElement;
  let levelBannerTimer = 0;
  const toastQueue: { el: HTMLElement; until: number }[] = [];
  function pushToast(text: string, ms = 3000, html = false) {
    while (toastQueue.length >= 2) {
      const old = toastQueue.shift();
      old?.el.remove();
    }
    const el = document.createElement('div');
    el.className = 'toast-item';
    if (html) el.innerHTML = text;
    else el.textContent = text;
    toastStack.appendChild(el);
    const until = performance.now() + ms;
    toastQueue.push({ el, until });
    window.setTimeout(() => {
      const i = toastQueue.findIndex((x) => x.el === el);
      if (i >= 0) toastQueue.splice(i, 1);
      el.remove();
    }, ms);
  }
  const minimapWrap = root.querySelector('#minimapWrap') as HTMLElement;
  minimapWrap.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    // Tap opens nearest village panel if close; else collapse
    const v = game.state.villages.find((x) => x.id === game.state.selectedVillageId);
    if (v && Math.hypot(v.center.x - game.state.player.position.x, v.center.z - game.state.player.position.z) < 40) {
      game.command({ type: 'villageSelect', id: v.id });
      return;
    }
    minimapWrap.classList.toggle('collapsed');
  });
  const menuEl = root.querySelector('#menu') as HTMLElement;
  const hotbarEl = root.querySelector('#hotbar') as HTMLElement;
  const reticle = root.querySelector('#reticle') as HTMLElement;
  const centerDot = root.querySelector('#centerDot') as HTMLElement;
  const aimPathEl = root.querySelector('#aimPath') as SVGElement;
  const nativeBar = root.querySelector('#nativeBar') as HTMLElement;
  const gatherBar = root.querySelector('#gatherBar') as HTMLElement;
  const thoughtLayer = root.querySelector('#thoughtLayer') as HTMLElement;
  const speechLayer = root.querySelector('#speechLayer') as HTMLElement;
  const presenceLayer = root.querySelector('#presenceLayer') as HTMLElement;
  let focusRecipeId: string | null = null;
  /** Craft menu: tab, selected recipe, batch size, last render signature, list scroll. */
  let craftTab: 'all' | 'can' | CraftCat = 'all';
  let craftQ = ''; // ==== LEAD ==== S-79d10da: name search (ignores the tab while something is typed)
  let craftFirstOpen = false; // ==== LEAD ==== S-79d10da: the window OPENS on "Can make" (a short list) when something is makeable, else on All
  let craftSel: string | null = null;
  let craftQty = 1;
  let craftSig = '';
  let focusScroll = false;
  let nativePromptKey = '';
  let dialogPanelKey = '';
  let craftMapKey = '';
  let craftMapPan = { x: 0, y: 0, scale: 1 };
  let craftMapFilter = { station: 'all', cat: 'all', q: '' };

  function talkableNative(g: Game) {
    if (g.state.dialog) return null;
    const id = g.state.focusNativeId ?? g.state.nearNativeId;
    if (!id) return null;
    const n = g.state.npcs.find((x) => x.id === id);
    if (!n || n.hostile || n.role === 'child' || n.profession === 'child') return null;
    const d = Math.hypot(n.x - g.state.player.position.x, n.z - g.state.player.position.z);
    if (d > 2.5) return null;
    return n;
  }

  function worldToHud(x: number, y: number, z: number, g: Game) {
    const p = g.state.player;
    const dx = x - p.position.x;
    const dz = z - p.position.z;
    const dist = Math.hypot(dx, dz);
    if (hudProjector) {
      const pr = hudProjector(x, y, z);
      const onScreen =
        pr.inFront && dist < 28 && pr.left > 24 && pr.left < window.innerWidth - 24 && pr.top > 40 && pr.top < window.innerHeight * 0.8;
      return { left: pr.left, top: pr.top, onScreen, dist };
    }
    const c = Math.cos(-p.yaw);
    const s = Math.sin(-p.yaw);
    const rx = dx * c - dz * s;
    const rz = dx * s + dz * c;
    const scale = Math.max(14, 34 - dist * 0.35);
    const left = window.innerWidth * 0.5 + rx * scale;
    const top =
      window.innerHeight * 0.42 - (y - p.position.y) * 22 - Math.max(-50, Math.min(90, rz)) * 0.45;
    const onScreen =
      dist < 28 && left > 24 && left < window.innerWidth - 24 && top > 40 && top < window.innerHeight * 0.72;
    return { left, top, onScreen, dist };
  }

  function bindCraftCloudClicks(g: Game) {
    thoughtLayer.querySelectorAll('[data-craft-recipe]').forEach((el) => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const id = (el as HTMLElement).dataset.craftRecipe!;
        focusRecipeId = id;
        g.command({ type: 'openPanel', panel: 'craft' });
        // Re-render craft panel with focus via panel change
      });
    });
    thoughtLayer.querySelectorAll('[data-cycle-goal]').forEach((el) => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        g.command({ type: 'cycleCraftGoal' });
      });
    });
  }

  /** A1: craft-hint thought cloud over hero; goal icon only over others. */
  function renderThoughts(g: Game) {
    const bits: string[] = [];
    const loc = getLocale() === 'en' ? 'en' : 'ru';
    const local = hintsFor(g.state, LOCAL_PLAYER_ID, loc);

    const craftIcons = local.craftable
      .slice(0, 4)
      .map(
        (c) =>
          `<button type="button" class="hint-craft ${c.ready ? 'ready' : ''}" data-craft-recipe="${c.recipeId}" title="${c.label}">${ico(c.icon)}${c.ready ? '✓' : ''}</button>`,
      )
      .join('');
    const line1 = `<div class="hint-line hint-now"><span class="hint-k">${t('hint.can')}:</span>${craftIcons || '<span class="hint-empty">—</span>'}</div>`;
    const goal = local.goal;
    const haveNeed = goal
      ? `${ico(goal.icon)} ${goal.label}: ${Object.keys(goal.need)
          .map((id) => {
            const have = goal.have[id as keyof typeof goal.have] ?? 0;
            const need = goal.need[id as keyof typeof goal.need] ?? 0;
            const miss = have < need;
            return `<span class="${miss ? 'need-miss' : 'need-ok'}">${ico(ITEMS[id as keyof typeof ITEMS]?.icon ?? id)}${have}/${need}</span>`;
          })
          .join(' ')}`
      : '';
    const line2 = goal
      ? `<div class="hint-line hint-goal" data-cycle-goal="1"><span class="hint-k">${t('hint.goal')}:</span> ${haveNeed}</div>`
      : '';
    const line3 =
      goal && Object.keys(goal.missing).length
        ? `<div class="hint-line hint-miss">${t('hint.still')} ${Object.entries(goal.missing)
            .map(([id, n]) => `<span class="need-miss">${ico(ITEMS[id as keyof typeof ITEMS]?.icon ?? id)}${n}</span>`)
            .join(' ')}</div>`
        : '';
    bits.push(
      `<div class="thought-cloud" data-who="hero" data-a1="craft">${line1}${line2}${line3}</div>`,
    );

    // Hide floating clouds while a panel/dialog is open — they covered the backpack and craft lists (Claude)
    // Owner: the craft hints covered the view while aiming — hide every cloud then.
    thoughtLayer.innerHTML = (g.state.panel && g.state.panel !== 'menu') || g.state.player.aiming || ['dart_rifle', 'net_gun'].includes(String(g.state.hotbar[g.state.hotbarIndex])) ? '' : bits.join('');
    bindCraftCloudClicks(g);

    // Chat speech bubble — different shape, 4s (state.speechBubble)
    const sp = g.state.speechBubble;
    if (sp && Date.now() <= sp.until) {
      const hp = g.state.player.position;
      const pr = projector?.(hp.x, hp.y + 2.15, hp.z);
      const spos = pr && !pr.behind ? { left: pr.sx, top: pr.sy } : worldToHud(hp.x, hp.y + 2.15, hp.z, g);
      speechLayer.innerHTML = `<div class="speech-bubble" data-who="chat" style="left:${spos.left}px;top:${spos.top}px">${sp.text}</div>`;
    } else {
      speechLayer.innerHTML = '';
    }
    if (net?.room && remoteBubbles.size) {
      const now = Date.now();
      let extra = '';
      for (const [id, b] of remoteBubbles) {
        if (now > b.until) {
          remoteBubbles.delete(id);
          continue;
        }
        const pose = net.poseOf(id);
        const pr = pose && projector?.(pose.x, pose.y + 2.15, pose.z);
        if (pr && !pr.behind) {
          extra += `<div class="speech-bubble remote" data-who="${id}" style="left:${pr.sx}px;top:${pr.sy}px">${b.text}</div>`;
        }
      }
      speechLayer.innerHTML += extra;
    }
  }

  type ScreenPoint = { sx: number; sy: number; behind: boolean };
  let projector: ((x: number, y: number, z: number) => ScreenPoint) | null = null;
  let net: TfClient | null = null;
  const remoteBubbles = new Map<string, { text: string; until: number }>();
  let tagsHtml = '';
  let tipTimer = 0;
  const iconTip = root.querySelector('#iconTip') as HTMLElement;

  const ARROWS = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
  const EDGE_MAX_DIST = 400;
  /** Small name plates (name · level · health) over characters: only this close, never tappable. */
  const PLATE_MAX_DIST = 30;
  const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  function plateHtml(x: number, y: number, name: string, level?: number, hp?: number, hpMax?: number, cls = '', safe: SafePlate = 'none'): string {
    const lv = level && safe !== 'big' ? `<i>${t('tag.lv') || 'Lv'} ${level}</i>` : '';
    const bar = hp !== undefined && hpMax ? `<span class="cp-hp"><s style="width:${Math.max(0, Math.min(100, (hp / hpMax) * 100)).toFixed(0)}%"></s></span>` : '';
    return `<div class="cplate ${cls}" style="left:${x}px;top:${y}px"><span class="cp-t"><b>${esc(name)}</b>${lv}${safe !== 'none' ? `<svg class="cp-safe${safe === 'big' ? ' big' : ''}" viewBox="0 0 12 14" aria-label="${esc(t('tag.safe'))}"><path d="M6 1l5 2v4c0 3-2 5-5 6-3-1-5-3-5-6V3z" fill="#7fd6a0"/>${safe === 'big' ? '<path d="M6 4.2c.9-1 2.4-.4 2.4.8 0 1.1-1.5 2-2.4 2.8-.9-.8-2.4-1.7-2.4-2.8 0-1.2 1.5-1.8 2.4-.8z" fill="#fff"/>' : ''}</svg>` : ''}</span>${bar}</div>`; // ==== LEAD ==== G5 safe badge
  }

  interface WorldTag {
    id: string;
    cls: string;
    who: string;
    name: string;
    icon?: string;
    x: number;
    y: number;
    z: number;
    dist: number;
    edgeAlways?: boolean;
    tip: string;
    /** Plate over a character: short name, level, health. */
    plate?: { name: string; level?: number; hp?: number; hpMax?: number; safe?: SafePlate };
  }

  function showIconTip(text: string) {
    iconTip.textContent = text;
    iconTip.hidden = false;
    window.clearTimeout(tipTimer);
    tipTimer = window.setTimeout(() => {
      iconTip.hidden = true;
    }, 4000);
  }

  function collectWorldTags(g: Game): WorldTag[] {
    const tags: WorldTag[] = [];
    const p = g.state.player.position;
    const distTo = (x: number, z: number) => Math.hypot(x - p.x, z - p.z);
    const c = g.state.companion;
    if (!c.carried) {
      const name = t('char.adam');
      const dist = distTo(c.x, c.z);
      tags.push({
        id: 'adam', cls: 'ai', who: 'adam', name: `${name} · ${t('tag.role.toddler')}`,
        x: c.x, y: c.y + 1.3, z: c.z, dist,
        tip: fmt('tip.companion_ai', { name }),
        plate: { name },
      });
    }
    if (net?.room) {
      for (const m of net.room.members) {
        if (m.id === net.playerId) continue;
        const pose = net.poseOf(m.id);
        if (!pose) continue;
        tags.push({
          id: `rp-${m.id}`, cls: `real ${m.online ? 'online' : 'offline'}`, who: m.char === 'jacqueline' ? 'jacqueline' : 'hero',
          name: m.name, x: pose.x, y: pose.y + 1.9, z: pose.z, dist: distTo(pose.x, pose.z),
          tip: `${m.name} · ${t(m.online ? 'tip.player_on' : 'tip.player_off')}`,
          plate: (() => {
            const v = g.state.slices?.[m.id]?.vitals;
            return { name: m.name, level: v?.level, hp: v?.hp, hpMax: v?.maxHp, safe: safePlate(net.room!.mode, m.kind) }; // ==== LEAD ==== G5 + P0 S-af6846e
          })(),
        });
      }
    }
    const jac = g.state.companions.jacqueline;
    if (g.state.player.id !== 'jacqueline' && jac.claimedBy !== 'server' && jac.present !== false) { // ==== LEAD ==== J1
      const kind = jacquelinePresenceKind(jac, g.state.player.id);
      const name = t('char.jacqueline');
      const dist = distTo(jac.x, jac.z);
      if (kind === 'badge') {
        tags.push({
          id: 'jacqueline', cls: 'ai', who: 'jacqueline', name: `${name} · ${t('tag.role.companion')}`,
          x: jac.x, y: jac.y + 1.8, z: jac.z, dist,
          tip: fmt('tip.companion_ai', { name }),
          plate: { name },
        });
      } else if (kind === 'online' || kind === 'offline') {
        tags.push({
          id: 'jacqueline', cls: `real ${kind}`, who: 'jacqueline', name,
          x: jac.x, y: jac.y + 2.0, z: jac.z, dist,
          tip: t(kind === 'online' ? 'tip.player_on' : 'tip.player_off'),
          plate: (() => {
            const pid = (jac as { claimedBy?: string | null }).claimedBy ?? '';
            const v = pid ? g.state.slices?.[pid]?.vitals : undefined;
            return { name, level: v?.level, hp: v?.hp, hpMax: v?.maxHp };
          })(),
        });
      }
    }
    for (const m of goalMarkers(g.state, (x, z) => g.heightAt(x, z))) {
      const dist = distTo(m.x, m.z);
      const loc = getLocale() === 'en' ? 'en' : 'ru';
      const label = m.kind === 'quest' || m.kind === 'story' ? `${m.icon} ${m.label[loc]}` : m.icon;
      tags.push({
        id: m.id, cls: `goal ${m.kind}`, who: m.kind, name: label, icon: m.icon,
        x: m.x, y: m.y + (m.kind === 'quest' ? 6 : m.kind === 'story' ? 3.4 : 2.2), z: m.z, dist, edgeAlways: true,
        tip: fmt(m.kind === 'quest' ? 'tip.goal_quest' : m.kind === 'story' ? 'tip.goal_story' : 'tip.goal_res', {
          name: m.label[loc],
          dist: Math.round(dist),
        }),
      });
    }
    return tags;
  }

  function renderPresence(g: Game) {
    if (!projector) {
      presenceLayer.innerHTML = '';
      return;
    }
    const W = window.innerWidth;
    const H = window.innerHeight;
    const cx = W / 2;
    const cy = H / 2;
    const mx = 10;
    const yMin = 64;
    const yMax = Math.max(yMin + 40, H * 0.6);
    const onTags: string[] = [];
    const edge: { html: (top: number) => string; top: number; left: boolean }[] = [];
    for (const tg of collectWorldTags(g)) {
      const km = Math.round(tg.dist);
      const sp = projector(tg.x, tg.y, tg.z);
      const inside =
        !sp.behind && sp.sx > 28 && sp.sx < W - 28 && sp.sy > yMin - 14 && sp.sy < H - 30;
      const tip = tg.tip.replace(/"/g, '&quot;');
      const goalClamp =
        tg.cls.startsWith('goal') && !sp.behind && sp.sx > 28 && sp.sx < W - 28 && !inside;
      if (goalClamp) {
        const above = sp.sy < yMin;
        const gy = Math.max(yMin + 70, Math.min(yMax, sp.sy));
        onTags.push(
          `<div class="goal-marker" data-kind="${tg.who}" data-goal="${tg.id}" data-tip="${tip}" style="left:${sp.sx}px;top:${gy}px"><span class="gm-l">${tg.name}</span><span class="gm-d">${km} ${t('tag.m')}</span><span class="gm-a">${above ? '▲' : '▼'}</span></div>`,
        );
        continue;
      }
      if (inside) {
        if (tg.cls.startsWith('ai')) {
          // Owner request 2026-12-03: a small plate (name · level · health), not tappable, no 🤝 badge.
          if (tg.plate && tg.dist <= PLATE_MAX_DIST) onTags.push(plateHtml(sp.sx, sp.sy, tg.plate.name, tg.plate.level, tg.plate.hp, tg.plate.hpMax, 'ai'));
          continue;
        } else if (tg.cls.startsWith('real')) {
          const pl = tg.plate && tg.dist <= PLATE_MAX_DIST ? plateHtml(sp.sx, sp.sy - 8, tg.plate.name, tg.plate.level, tg.plate.hp, tg.plate.hpMax, tg.cls.split(' ')[1], tg.plate.safe) : '';
          onTags.push(
            `<div class="presence-tri ${tg.who === 'jacqueline' ? 'jac' : ''} ${tg.cls.split(' ')[1]}" data-who="${tg.who}" style="left:${sp.sx}px;top:${sp.sy}px"></div>${pl}`,
          );
        } else {
          onTags.push(
            `<div class="goal-marker" data-kind="${tg.who}" data-goal="${tg.id}" data-tip="${tip}" style="left:${sp.sx}px;top:${sp.sy}px"><span class="gm-l">${tg.name}</span><span class="gm-d">${km} ${t('tag.m')}</span><span class="gm-a">▼</span></div>`,
          );
        }
        continue;
      }
      if (!tg.edgeAlways && tg.dist > EDGE_MAX_DIST) continue;
      let dx = sp.sx - cx;
      let dy = sp.sy - cy;
      if (sp.behind) {
        dx = -dx;
        dy = -dy;
        if (Math.abs(dx) < 1) dx = 1;
      }
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
      const tx = Math.abs(dx) > 1e-4 ? (cx - mx) / Math.abs(dx) : Infinity;
      const ty = Math.abs(dy) > 1e-4 ? Math.min(cy - yMin, yMax - cy) / Math.abs(dy) : Infinity;
      const k = Math.min(tx, ty);
      const ex = cx + dx * k;
      const ey = Math.max(yMin, Math.min(yMax, cy + dy * k));
      const ang = Math.atan2(dy, dx);
      const arrow = ARROWS[(Math.round(ang / (Math.PI / 4)) + 8) % 8]!;
      const leftSide = dx < 0;
      const label = tg.cls.startsWith('goal') ? tg.name : tg.name.split(' · ')[0]!;
      const text = leftSide ? `${arrow} ${label} ${km} ${t('tag.m')}` : `${label} ${km} ${t('tag.m')} ${arrow}`;
      const edgeLeft = ex < cx;
      edge.push({
        left: edgeLeft,
        top: ey,
        html: (top) =>
          `<div class="edge-tag ${tg.cls.split(' ')[0]}" data-who="${tg.who}" data-id="${tg.id}" data-edge="1" data-tip="${tip}" style="${edgeLeft ? `left:${mx}px` : `right:${mx}px`};top:${top}px">${text}</div>`,
      });
    }
    for (const side of [true, false]) {
      const list = edge.filter((e) => e.left === side).sort((a, b) => a.top - b.top);
      let last = -1e9;
      for (const e of list) {
        const top = Math.max(e.top, last + 30);
        last = top;
        onTags.push(e.html(top));
      }
    }
    const html = onTags.join('');
    if (html !== tagsHtml) {
      tagsHtml = html;
      presenceLayer.innerHTML = html;
    }
    clearTagsFromHints();
  }

  /** Name plates ("Jacqueline · companion") must never sit on the action hint or the gather card: slide them sideways. */
  function clearTagsFromHints() {
    const blockers = [gatherBar, worldPrompt, storyCardEl, storyPromptEl]
      .filter((el) => !el.hidden)
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0);
    // Edge arrows ("Jacqueline 4 m ▶") stack at the screen edge; lift them above whatever they would cover.
    const edges = Array.from(presenceLayer.querySelectorAll<HTMLElement>('.edge-tag'));
    for (const el of edges) {
      if (el.dataset.sy === undefined) el.dataset.sy = String(parseFloat(el.style.top));
      el.style.top = `${el.dataset.sy}px`;
    }
    if (blockers.length) {
      const taken: DOMRect[] = [];
      for (const el of edges.sort((a, b) => Number(a.dataset.sy) - Number(b.dataset.sy))) {
        let r = el.getBoundingClientRect();
        for (let guard = 0; guard < 6; guard++) {
          const hit = [...blockers, ...taken].find((b) => r.left < b.right + 4 && r.right > b.left - 4 && r.top < b.bottom + 4 && r.bottom > b.top - 4);
          if (!hit) break;
          const centre = hit.top - 6 - r.height / 2;
          el.style.top = `${Math.max(64 + r.height / 2, centre)}px`;
          const next = el.getBoundingClientRect();
          if (Math.abs(next.top - r.top) < 1) break;
          r = next;
        }
        taken.push(el.getBoundingClientRect());
      }
    }
    presenceLayer.querySelectorAll<HTMLElement>('.wtag, .presence-name').forEach((el) => {
      if (el.dataset.sx === undefined) el.dataset.sx = String(parseFloat(el.style.left));
      const sx = Number(el.dataset.sx);
      el.style.left = `${sx}px`;
      if (!blockers.length) return;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const top = parseFloat(el.style.top) + (el.classList.contains('presence-name') ? 2 : -h);
      let left = sx - w / 2;
      for (const b of blockers) {
        const hit = left < b.right + 4 && left + w > b.left - 4 && top < b.bottom + 4 && top + h > b.top - 4;
        if (hit) left = b.right + 6;
      }
      el.style.left = `${left + w / 2}px`;
    });
  }
  let lookPadZone: (clientX: number) => boolean = () => false;
  presenceLayer.addEventListener('pointerdown', (e) => {
    const el = (e.target as HTMLElement).closest('[data-tip]') as HTMLElement | null;
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    showIconTip(el.dataset.tip ?? '');
    // A name plate sits above the look pad: a swipe that starts on it must still turn the camera.
    if (e.pointerType === 'touch' && lookId == null && lookPadZone(e.clientX)) {
      lookId = e.pointerId;
      lastLX = e.clientX;
      lastLY = e.clientY;
      }
  });
  const minimap = root.querySelector('#minimap') as HTMLCanvasElement;
  const minimapCtx = minimap.getContext('2d')!;
  const langBtn = root.querySelector('[data-act="lang"]') as HTMLButtonElement;
  const fsBtn = root.querySelector('[data-act="fs"]') as HTMLButtonElement;
  const aimBtn = root.querySelector('[data-btn="aim"]') as HTMLButtonElement;
  // ==== GROK:fullscreen begin ====
  bindFullscreenButton(fsBtn, (key) => pushToast(t(key), 5200));
  // ==== GROK:fullscreen end ====

  function applyI18n() {
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });
    root.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      const key = el.getAttribute('data-i18n-aria');
      if (key) el.setAttribute('aria-label', t(key));
    });
    langBtn.textContent = getLocale().toUpperCase();
  }
  applyI18n();

  let layoutEdit = false;
  let orbLayout: Record<string, { x: number; y: number }> = {};
  function applyOrbLayout() {
    const combat = root.querySelector('#combat') as HTMLElement | null;
    if (!combat) return;
    const rect = combat.getBoundingClientRect();
    for (const [btn, pos] of Object.entries(orbLayout)) {
      const el = combat.querySelector(`[data-btn="${btn}"]`) as HTMLElement | null;
      if (!el) continue;
      const maxX = Math.max(0, rect.width - el.offsetWidth);
      const maxY = Math.max(0, rect.height - el.offsetHeight);
      el.style.left = `${Math.max(0, Math.min(maxX, Number.isFinite(pos.x) ? pos.x : 0))}px`;
      el.style.top = `${Math.max(0, Math.min(maxY, Number.isFinite(pos.y) ? pos.y : 0))}px`;
      el.style.right = 'auto';
      el.style.bottom = 'auto';
    }
  }
  let lastKid = false;
  function applyControlChrome() {
    const c = game.state.controls;
    root.classList.toggle('left-hand', !!c.leftHand);
    const kid = game.state.childMode;
    const scale = c.btnScale * (kid ? 1.1 : 1); // ==== WORLD ==== G41: 1.25 made neighbour orbs overlap (Grok measured 4–7 px)
    root.classList.toggle('child-mode', kid);
    if (kid) ensureKidCoinsCss(); // ==== ITEMS ==== LR-1
    if (kid !== lastKid) {
      lastKid = kid;
      applyTutStep();
    }
    root.style.setProperty('--btn-scale', String(scale));
    const combat = root.querySelector('#combat') as HTMLElement | null;
    if (combat) combat.style.setProperty('--btn-scale', String(scale));
    root.querySelectorAll('.orb, .stick-ring, .hotbar').forEach((el) => {
      (el as HTMLElement).style.opacity = String(c.opacity);
    });
    applyOrbLayout();
  }
  try {
    const raw = localStorage.getItem('tf-controls');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<typeof game.state.controls> & {
        layout?: Record<string, { x: number; y: number }>;
      };
      game.command({
        type: 'setControls',
        lookSense: parsed.lookSense,
        invertY: parsed.invertY,
        btnScale: parsed.btnScale,
        opacity: parsed.opacity,
        leftHand: parsed.leftHand,
        autoCam: parsed.autoCam,
      });
      if (parsed.layout) orbLayout = parsed.layout;
    }
  } catch {
    /* ignore */
  }
  applyControlChrome();

  // Layout editor: drag combat orbs when enabled
  root.querySelectorAll('.orb[data-btn]').forEach((btn) => {
    const el = btn as HTMLElement;
    let dragId: number | null = null;
    let ox = 0;
    let oy = 0;
    el.addEventListener('pointerdown', (e) => {
      if (!layoutEdit) return;
      e.preventDefault();
      e.stopPropagation();
      dragId = e.pointerId;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* CDP / synthetic pointer — capture optional */
      }
      const combat = root.querySelector('#combat') as HTMLElement;
      const cr = combat.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      ox = e.clientX - er.left;
      oy = e.clientY - er.top;
      el.style.left = `${er.left - cr.left}px`;
      el.style.top = `${er.top - cr.top}px`;
      el.style.right = 'auto';
      el.style.bottom = 'auto';
    });
    el.addEventListener('pointermove', (e) => {
      if (!layoutEdit || e.pointerId !== dragId) return;
      const combat = root.querySelector('#combat') as HTMLElement;
      const cr = combat.getBoundingClientRect();
      const x = Math.max(0, Math.min(cr.width - 40, e.clientX - cr.left - ox));
      const y = Math.max(0, Math.min(cr.height - 40, e.clientY - cr.top - oy));
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      const key = el.dataset.btn!;
      orbLayout[key] = { x, y };
    });
    el.addEventListener('pointerup', (e) => {
      if (e.pointerId !== dragId) return;
      dragId = null;
      try {
        localStorage.setItem(
          'tf-controls',
          JSON.stringify({ ...game.state.controls, layout: orbLayout }),
        );
      } catch {
        /* ignore */
      }
    });
  });

  // Owner: tapping the world outside an open window closes it (not only the X). Stateful flows (dialog, trade, travel) keep their own buttons.
  const bldName = (id: string): string => {
    const v = t(`bld.${id}`);
    return v === `bld.${id}` ? id.replace(/_/g, ' ') : v;
  };
  const TAP_OUT_CLOSE = new Set(['craft', 'inventory', 'journal', 'album', 'pause', 'report', 'whatsnew', 'photo', 'science', 'controls', 'skills', 'together', 'build', 'blueprints', 'hero', 'travel', 'village', 'craftmap', 'minigames', 'cart', 'market', 'exchange']);
  document.addEventListener(
    'pointerdown',
    (e) => {
      const pn = game.state.panel;
      if (!pn || !TAP_OUT_CLOSE.has(pn)) return;
      const t = e.target as HTMLElement | null;
      if (!t || panelEl.contains(t) || (t.id !== 'menu' && t.closest('#menu')) || t.closest('#itemsOv,[data-act],[data-btn],#hotbar,button,input,select,textarea,.toast')) return;
      // ==== GROK:panelLock begin ====
      // G142: G129 ignored root + stick/look/combat — those layers cover the world, so T29 tap-outside never closed.
      // Under .panel-open stick/look are pe:none and Fire/Aim are hidden; the ::after catcher receives the tap as #hud (root).
      // A short world tap on root must close. Only swallow if a live combat orb somehow still got the event.
      if (t.closest?.('.combat .orb')) {
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      // ==== GROK:panelLock end ====
      game.command({ type: 'openPanel', panel: null });
      e.stopPropagation();
      e.preventDefault();
    },
    true,
  );
  // Bottom-sheet panels: swipe down to close
  let panelSwipeY0 = 0;
  let panelSwiping = false;
  panelEl.addEventListener('pointerdown', (e) => {
    if (panelEl.hidden || panelEl.dataset.cmap === '1') return;
    panelSwipeY0 = e.clientY;
    panelSwiping = true;
  });
  panelEl.addEventListener('pointermove', (e) => {
    if (!panelSwiping) return;
    if (e.clientY - panelSwipeY0 > 90) {
      panelSwiping = false;
      game.command({ type: 'openPanel', panel: null });
    }
  });
  panelEl.addEventListener('pointerup', () => {
    panelSwiping = false;
  });
  panelEl.addEventListener('pointercancel', () => {
    panelSwiping = false;
  });

  function syncOrientation() {
    const portrait = window.innerHeight > window.innerWidth * 1.05;
    rotateGate.hidden = !portrait;
    root.classList.toggle('portrait-blocked', portrait);
    // Best-effort lock on supported mobile browsers
    const orient = (screen as Screen & { orientation?: { lock?: (o: string) => Promise<void> } }).orientation;
    if (!portrait && orient?.lock) {
      orient.lock('landscape').catch(() => {});
    }
  }
  syncOrientation();
  window.addEventListener('orientationchange', syncOrientation);
  window.addEventListener('resize', syncOrientation);

  langBtn.onclick = () => {
    const next: Locale = getLocale() === 'ru' ? 'en' : 'ru';
    setLocale(next);
    // ==== GROK:ruNick begin ====
    {
      const nick = localizeNickname(game.state.nickname, next);
      if (nick !== game.state.nickname) game.command({ type: 'setNickname', name: nick });
    }
    // ==== GROK:ruNick end ====
    applyI18n();
    applyTutStep();
  };
  // ==== GROK:ruNick begin ====
  // WORLD ask: RU nameplate must not keep the EN default «Trailhand».
  {
    const nick = localizeNickname(game.state.nickname, getLocale());
    if (nick !== game.state.nickname) game.command({ type: 'setNickname', name: nick });
  }
  // ==== GROK:ruNick end ====
  // ==== LEAD begin ====
  installTouchRescue(); // buttons tapped while another finger holds the stick
  installKeyBadges(root);
  applyUiScale(loadUiScale()); // ==== LEAD ==== // PC: key-cap badges on the orbs (keyboard / gamepad only)
  installQaTester(parent, game, { sha: typeof __TF_BUILD_SHA__ !== 'undefined' ? __TF_BUILD_SHA__ : 'dev', version: typeof __TF_VERSION__ !== 'undefined' ? __TF_VERSION__ : '1.4.0' }); // in-game QA button
  // ==== LEAD end ====
  // A double tap on a window's ✕ must not leak its second tap to the HUD button under the ✕.
  let panelClosedAt = -1e9;
  document.addEventListener(
    'click',
    (e) => {
      const el = e.target as HTMLElement;
      if (el.closest?.('.pn-x, .cm-close, [data-hdone], .dlg-x')) panelClosedAt = e.timeStamp;
      else if (e.timeStamp - panelClosedAt < 400 && el.closest?.('[data-act]')) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true,
  );
  root.querySelector('[data-act="craft"]')?.addEventListener('click', () => {
    game.command({ type: 'openPanel', panel: game.state.panel === 'craft' ? null : 'craft' });
  });
  root.querySelector('[data-act="bag"]')!.addEventListener('click', () => {
    game.command({ type: 'openPanel', panel: game.state.panel === 'inventory' ? null : 'inventory' });
  });
  root.querySelector('[data-act="menu"]')!.addEventListener('click', () => {
    game.command({ type: 'openPanel', panel: game.state.panel === 'pause' || game.state.panel === 'menu' ? (game.state.panel === 'menu' ? 'menu' : null) : 'pause' });
    if (game.state.panel === null && game.state.captureScore === 0 && !root.classList.contains('playing')) {
      game.command({ type: 'openPanel', panel: 'menu' });
    }
  });

  // Floating left stick — appears on touch in left 40%; deadzone 12%; radius 60px; quadratic response
  const stickZone = root.querySelector('#stickZone') as HTMLElement;
  const stick = root.querySelector('#stick') as HTMLElement;
  const knob = root.querySelector('#knob') as HTMLElement;
  let stickId: number | null = null;
  const stickCenter = { x: 0, y: 0 };
  let sprintHoldMs = 0;
  let lastStickTs = performance.now();
  const STICK_R = 60;
  const DEAD = 0.12;
  const setStick = (dx: number, dy: number, dtMs = 16) => {
    // ==== GROK:panelLock begin ====
    if (game.state.panel) {
      controls.stickX = 0;
      controls.stickZ = 0;
      controls.sprint = false;
      return;
    }
    // ==== GROK:panelLock end ====
    const len = Math.hypot(dx, dy);
    const clamp = len > STICK_R ? STICK_R / Math.max(len, 1e-6) : 1;
    const x = dx * clamp;
    const y = dy * clamp;
    knob.style.transform = `translate(${x}px, ${y}px)`;
    let nx = x / STICK_R;
    let ny = -y / STICK_R; // up = forward +
    const mag = Math.hypot(nx, ny);
    if (mag < DEAD) {
      controls.stickX = 0;
      controls.stickZ = 0;
      controls.sprint = false;
      sprintHoldMs = 0;
      return;
    }
    const rem = (mag - DEAD) / (1 - DEAD);
    const curved = rem * rem; // quadratic response
    const scale = curved / mag;
    controls.stickX = nx * scale;
    controls.stickZ = ny * scale;
    const beyond = mag > 0.92 && ny > 0.55;
    controls.sprint = beyond || controls.autoRun;
    if (beyond) {
      sprintHoldMs += dtMs;
      if (sprintHoldMs > 1000) controls.autoRun = true;
    } else if (mag > 0.05) {
      sprintHoldMs = 0;
    }
  };
  const showStickAt = (cx: number, cy: number) => {
    stick.hidden = false;
    stick.style.left = `${cx - STICK_R}px`;
    stick.style.top = `${cy - STICK_R}px`;
    stickCenter.x = cx;
    stickCenter.y = cy;
  };
  const hideStick = () => {
    stick.hidden = true;
    setStick(0, 0);
    // touching stick again clears auto-run (assignment)
  };
  stickZone.addEventListener('pointerdown', (e) => {
    // ==== GROK:panelLock begin ====
    if (game.state.panel) return;
    // ==== GROK:panelLock end ====
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (stickId != null) return;
    // left 40% only (mirrored when leftHand)
    const leftHand = game.state.controls?.leftHand;
    const frac = e.clientX / window.innerWidth;
    const inMoveZone = leftHand ? frac > 0.6 : frac < 0.4;
    if (!inMoveZone) return;
    stickId = e.pointerId;
    try {
      stickZone.setPointerCapture(e.pointerId);
    } catch {
      /* CDP / synthetic pointer — capture optional */
    }
    controls.autoRun = false;
    sprintHoldMs = 0;
    showStickAt(e.clientX, e.clientY);
    lastStickTs = performance.now();
    setStick(0, 0);
  });
  stickZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickId) return;
    const now = performance.now();
    const dt = Math.min(50, now - lastStickTs);
    lastStickTs = now;
    setStick(e.clientX - stickCenter.x, e.clientY - stickCenter.y, dt);
  });
  const endStick = (e: PointerEvent) => {
    if (e.pointerId !== stickId) return;
    stickId = null;
    hideStick();
  };
  stickZone.addEventListener('pointerup', endStick);
  stickZone.addEventListener('pointercancel', endStick);

  // Right half = look (except buttons — combat has higher z-index + pointer-events)
  const lookPad = root.querySelector('#lookPad') as HTMLElement;
  lookPad.style.touchAction = 'none';
  let lookId: number | null = null;
  let lookTouchId: number | null = null;
  let lastLX = 0;
  let lastLY = 0;
  function inLookZone(clientX: number) {
    const leftHand = game.state.controls?.leftHand;
    const frac = clientX / Math.max(1, window.innerWidth);
    return leftHand ? frac < 0.55 : frac > 0.4;
  }
  lookPadZone = inLookZone;
  function applyLookDelta(clientX: number, clientY: number) {
    const rawX = (clientX - lastLX) * 0.0075;
    const rawY = (clientY - lastLY) * 0.0075;
    lastLX = clientX;
    lastLY = clientY;
    // ==== LEAD begin ==== raw finger movement only; main.ts eases it by time (input/look-smooth.ts), no per-event filter
    controls.lookDx += rawX;
    controls.lookDy += rawY;
    tutLookAcc += Math.abs(rawX) + Math.abs(rawY);
    // ==== LEAD end ====
    const felt = feelDrag(rawX, rawY); // ==== GROK ==== drop jitter, a real swipe turns a little more
    controls.lookDx += felt.x - rawX;
    controls.lookDy += felt.y - rawY;
  }
  lookPad.addEventListener('pointerdown', (e) => {
    // ==== GROK:panelLock begin ====
    if (game.state.panel) return;
    // ==== GROK:panelLock end ====
    if (!inLookZone(e.clientX)) return;
    if (lookId != null) {
      noteCam(e.pointerId, e.clientX, e.clientY, 'down'); // ==== GROK ==== second finger pinches
      return;
    }
    lookId = e.pointerId;
    if (e.pointerType !== 'touch') tapStart = { x: e.clientX, y: e.clientY };
    try {
      lookPad.setPointerCapture(e.pointerId);
    } catch {
      /* CDP / synthetic pointer — capture optional */
    }
    lastLX = e.clientX;
    lastLY = e.clientY;
    noteCam(e.pointerId, e.clientX, e.clientY, 'down'); // ==== GROK ====
  });
  lookPad.addEventListener('pointermove', (e) => {
    if (noteCam(e.pointerId, e.clientX, e.clientY, 'move')) { showPinchHint(); return; } // ==== GROK ==== pinch
    if (e.pointerId !== lookId) return;
    // ==== GROK:buildAim begin ====
    if (isBuildAiming(game)) {
      aimBuildAt(e.clientX, e.clientY);
      lastLX = e.clientX;
      lastLY = e.clientY;
      return;
    }
    // ==== GROK:buildAim end ====
    applyLookDelta(e.clientX, e.clientY);
  });
  let groundTap: (sx: number, sy: number) => void = () => {};
  let tapStart: { x: number; y: number } | null = null;
  const tapEnd = (x: number, y: number) => {
    const st = tapStart;
    tapStart = null;
    if (!st || game.state.panel) return;
    if (Math.hypot(x - st.x, y - st.y) >= 14) return;
    // ==== GROK:buildAim begin ====
    if (isBuildAiming(game) && aimBuildAt(x, y)) return;
    // ==== GROK:buildAim end ====
    if (!game.state.childMode) return;
    groundTap(x, y);
  };
  const endLook = (e: PointerEvent) => {
    noteCam(e.pointerId, e.clientX, e.clientY, 'up'); // ==== GROK ====
    if (e.pointerId === lookId) {
      lookId = null;
      if (e.pointerType !== 'touch') tapEnd(e.clientX, e.clientY);
    }
  };
  lookPad.addEventListener('pointerup', endLook);
  lookPad.addEventListener('pointercancel', endLook);
  // CDP / iOS touch path (PointerEvent may not fire from Input.dispatchTouchEvent)
  lookPad.addEventListener(
    'touchstart',
    (e) => {
      // ==== GROK:panelLock begin ====
      if (game.state.panel) return;
      // ==== GROK:panelLock end ====
      if (lookTouchId != null) return;
      const t = e.changedTouches[0];
      if (!t || !inLookZone(t.clientX)) return;
      e.preventDefault();
      lookTouchId = t.identifier;
      tapStart = { x: t.clientX, y: t.clientY };
      lastLX = t.clientX;
      lastLY = t.clientY;
      },
    { passive: false },
  );
  lookPad.addEventListener(
    'touchmove',
    (e) => {
      if (lookTouchId == null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i]!;
        if (t.identifier !== lookTouchId) continue;
        e.preventDefault();
        // ==== GROK:buildAim begin ====
        if (isBuildAiming(game)) {
          aimBuildAt(t.clientX, t.clientY);
          lastLX = t.clientX;
          lastLY = t.clientY;
          break;
        }
        // ==== GROK:buildAim end ====
        applyLookDelta(t.clientX, t.clientY);
        break;
      }
    },
    { passive: false },
  );
  const endTouchLook = (e: TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const ct = e.changedTouches[i]!;
      if (ct.identifier === lookTouchId) {
        lookTouchId = null;
        if (e.type === 'touchend') tapEnd(ct.clientX, ct.clientY);
        else tapStart = null;
      }
    }
  };
  lookPad.addEventListener('touchend', endTouchLook);
  lookPad.addEventListener('touchcancel', endTouchLook);

  let aimingHeld = false;
  let crouchOn = false;
  const partyMenu = root.querySelector('#partyMenu') as HTMLElement;
  root.querySelectorAll('[data-btn]').forEach((btn) => {
    const el = btn as HTMLButtonElement;
    const kind = el.dataset.btn!;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      // ==== GROK:panelLock begin ====
      if (game.state.panel) return;
      // ==== GROK:panelLock end ====
      if ((kind === 'fire' || kind === 'aim') && game.state.panel) return;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* CDP / synthetic pointer — capture optional */
      }
      el.classList.add('on');
      if (kind === 'jump') controls.jump = true;
      if (kind === 'action') {
        advanceTutorial(2);
        controls.action = true;
        controls.actionHold = true;
      }
      if (kind === 'party') {
        partyMenu.hidden = !partyMenu.hidden;
      }
      if (kind === 'crouch') {
        crouchOn = !crouchOn;
        controls.crouch = crouchOn;
        el.classList.toggle('latched', crouchOn);
      }
      if (kind === 'aim') {
        aimingHeld = true;
        controls.aim = true;
      }
      if (kind === 'fire' || kind === 'fire2') {
        controls.fireHeld = true; // ==== LEAD ====
        game.command({ type: 'fire' });
      }
    });
    const endBtn = () => {
      el.classList.remove('on');
      if (kind === 'aim') {
        aimingHeld = false;
        controls.aim = false;
      }
      if (kind === 'action') controls.actionHold = false;
      if (kind === 'fire' || kind === 'fire2') controls.fireHeld = false; // ==== LEAD ====
    };
    el.addEventListener('pointerup', endBtn);
    el.addEventListener('pointercancel', endBtn);
    el.addEventListener('lostpointercapture', endBtn);
  });
  partyMenu.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const t = (e.target as HTMLElement).closest('[data-party]') as HTMLElement | null;
    if (!t) return;
    const act = t.dataset.party;
    if (act === 'adam') game.command({ type: 'toggleCarryAdam' });
    if (act === 'jac-order') {
      const jac = game.state.companions.jacqueline;
      game.command({ type: 'jacquelineOrder', mode: jac.mode === 'follow' ? 'wait' : 'follow' });
    }
    // ==== GROK:party begin ====
    if (act === 'jac-guard') game.command({ type: 'jacquelineOrder', mode: 'guard' });
    if (act === 'jac-toggle') game.command({ type: 'setCompanion', present: game.state.companions.jacqueline.present === false }); // ==== LEAD ==== J1
    // ==== GROK:party end ====
    partyMenu.hidden = true;
  });

  // ==== LEAD ==== main-menu tiles (owner 2026-12-07)
  type MenuTile = [string, string, string];
  function menuSection(key: string, tiles: MenuTile[]): string {
    return `<section class="mn-sec" data-sec="${key}"><h4>${t('menu.sec.' + key)}</h4><div class="mn-grid">${tiles
      .map(([m, ico, label]) => `<button data-m="${m}"${m === 'together' ? ' class="menu-together"' : ''}${m === 'minigames' ? ' id="menuMini" style="display:none"' : ''}><span class="mn-ico">${ico}</span><span class="mn-lab">${label}</span></button>`)
      .join('')}</div></section>`;
  }

  function frameMenu(paused: boolean) {
    const card = menuEl.querySelector('.menu-card') as HTMLElement | null;
    if (!card) return;
    const kids = Array.from(card.children) as HTMLElement[];
    const h1 = kids.find((k) => k.tagName === 'H1')!;
    const footBtns = kids.filter((k) => k.tagName === 'BUTTON' && /^(resume|play-)/.test(k.dataset.m ?? ''));
    const head = document.createElement('div');
    head.className = 'pn-head';
    head.appendChild(h1);
    if (paused) {
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'pn-x';
      x.dataset.m = 'resume';
      x.setAttribute('aria-label', t('menu.resume'));
      x.textContent = '✕';
      head.appendChild(x);
    }
    const scroll = document.createElement('div');
    scroll.className = 'pn-scroll';
    for (const k of kids) if (k !== h1 && !footBtns.includes(k)) scroll.appendChild(k);
    const foot = document.createElement('div');
    foot.className = 'pn-foot';
    foot.append(...footBtns);
    card.replaceChildren(head, scroll, foot);
    card.classList.add('framed');
  }

  function renderMenu() {
    menuEl.hidden = game.state.panel !== 'menu' && game.state.panel !== 'pause';
    if (menuEl.hidden) return;
    const paused = game.state.panel === 'pause';
    const ver = typeof __TF_VERSION__ !== 'undefined' ? __TF_VERSION__ : '1.4.0';
    const sha = typeof __TF_BUILD_SHA__ !== 'undefined' ? __TF_BUILD_SHA__ : 'dev';
    menuEl.className = `menu ${paused ? 'paused' : 'title'} ${game.state.familyMode ? 'family' : ''}`;
    menuEl.innerHTML = `
      <div class="menu-card">
        <h1>${t('app.title')}</h1>
        <p>${t('app.subtitle')}</p>
        <p class="ver-line" data-build-sha="${sha}">${t('menu.version')} ${ver} · <code id="buildSha">${sha}</code></p>
        ${
          paused
            ? // ==== LEAD ==== owner 2026-12-07: "29 buttons in one list" → five labelled groups of compact icon tiles + a sticky jump bar (data-m kept, every tile stays in the DOM)
              `<button data-m="resume">${t('menu.resume')}</button>
               <div class="mn-jump" role="tablist">${['play', 'hero', 'trade', 'act', 'more'].map((k) => `<button type="button" class="mn-chip" data-mn-go="${k}">${t('menu.sec.' + k)}</button>`).join('')}</div>
               ${menuSection('play', [['together', '👥', t('menu.together')], ['chat', '💬', t('menu.chat')], ['photo', '📷', t('menu.photo')], ...(net?.room ? [['s1chat', '🗨️', t('menu.s1chat')], ['s1world', '🌍', t('menu.s1world')]] : [])] as MenuTile[])}
               ${menuSection('hero', [['hero', '🧑', t('menu.hero')], ['wardrobe', '👕', t('menu.wardrobe')], ['skills', '⭐', t('menu.skills')], ['craft', '🔨', t('btn.craft')], ['craftmap', '🗺️', t('menu.craftmap')], ['build', '🏠', t('btn.build')]] as MenuTile[])}
               ${menuSection('trade', [['market', '🏪', t('menu.market')], ['cart', '🛒', t('menu.cart')], ['exchange', '🤝', t('menu.exchange')]] as MenuTile[])}
               ${menuSection('act', [['view', '👁️', t('btn.view')], ['mount', '🐴', t('btn.mount')], ['crouch', '🧎', t('btn.crouch')], ['carry', '📦', t('btn.carry')], ['pet-feed', '🐾', t('menu.pet_feed')]] as MenuTile[])}
               ${menuSection('more', [['controls', '🎮', t('menu.controls') || 'Controls'], ['parental', '🛡️', t('menu.parental')], ['science', '🔬', t('menu.science')], ['whatsnew', '✨', t('menu.whatsnew')], ['report', '🐞', t('menu.report')], ['legacy', '📜', t('menu.legacy')], ['pets-legacy', '🐕', t('menu.pets_legacy')], ['minigames', '🎲', t('mini.title')]] as MenuTile[])}`
            : `
          <button data-m="hero">${t('menu.hero')}</button>
          <button data-m="play-hero-moon">${t('menu.play')} — ${t('char.hero')} + ${t('char.adam')} / ${t('menu.map.moontrail')}</button>
          <button data-m="play-hero-fl">${t('menu.play')} — ${t('char.hero')} + ${t('char.adam')} / ${t('menu.map.florida')}</button>
          <button data-m="together" class="menu-together">${t('menu.together')}</button>`
        }
        <label class="row"><input type="checkbox" id="fam" ${game.state.familyMode ? 'checked' : ''}/> ${t('menu.family')}</label>
        <label class="row"><input type="checkbox" id="kid" ${game.state.childMode ? 'checked' : ''}/> ${t('menu.child')}</label>
        <label class="row">${t('menu.quality')}
          <select id="qual">
            <option value="auto">${t('menu.quality.auto')}</option>
            <option value="low">${t('menu.quality.low')}</option>
            <option value="medium">${t('menu.quality.medium')}</option>
            <option value="high">${t('menu.quality.high')}</option>
            <option value="ultra">${t('menu.quality.ultra')}</option>
          </select>
        </label>
        <label class="row">${t('menu.sound') || 'Sound'}
          <input type="range" id="vol" min="0" max="100" value="${Math.round(game.state.audio.master * 100)}" />
          <input type="checkbox" id="mute" ${game.state.audio.muted ? 'checked' : ''}/> ${t('menu.mute')}
        </label>
        <p class="hint" style="margin:0 0 8px;opacity:.8">${getLocale() === 'ru' ? 'Микшер: Общая · Музыка · Мир · Эффекты' : 'Mix: Master · Music · World · SFX'}</p>
        <button data-m="journal">${t('menu.journal')}</button>
        <button data-m="album">${t('menu.album')}</button>
        <button data-m="help">${t('menu.help')}</button>
        <button data-m="save">${t('menu.save')}</button>
        <button data-m="savefile">${t('menu.save_file')}</button>
        <button data-m="loadfile">${t('menu.load_file')}</button>
        <button data-m="loadcode">${t('menu.load_code')}</button>
        <input type="file" id="saveFile" accept=".tfsave,.txt,.json,text/plain" hidden />
        <div class="help" id="helpBox" hidden><p>${t('help.body')}</p>${legendHtml()}</div>
        <p class="save" id="saveBox" hidden></p>
      </div>`;
    frameMenu(paused);
    void import('./audio-settings').then(m => m.mountAudioSettings(menuEl, game));
    (menuEl.querySelector('#qual') as HTMLSelectElement).value = getGfxMode();
    menuEl.querySelector('#fam')!.addEventListener('change', (e) => {
      game.command({ type: 'setFamily', on: (e.target as HTMLInputElement).checked });
    });
    menuEl.querySelector('#kid')?.addEventListener('change', (e) => {
      game.command({ type: 'setChildMode', on: (e.target as HTMLInputElement).checked });
    });
    menuEl.querySelector('#qual')!.addEventListener('change', (e) => {
      const v = (e.target as HTMLSelectElement).value as GfxMode;
      setGfxMode(v);
      if (v !== 'auto') game.command({ type: 'setQuality', q: v });
    });
    menuEl.querySelector('#saveFile')?.addEventListener('change', (e) => {
      const input = e.target as HTMLInputElement;
      const file = input.files?.[0];
      if (!file) return;
      void file.text().then((text) => {
        game.command({ type: 'importSave', code: codeFromSaveText(text) });
        input.value = '';
      });
    });
    menuEl.querySelector('#vol')?.addEventListener('input', (e) => {
      const v = Number((e.target as HTMLInputElement).value) / 100;
      game.command({ type: 'setAudio', master: v, muted: game.state.audio.muted });
    });
    menuEl.querySelector('#mute')?.addEventListener('change', (e) => {
      game.command({
        type: 'setAudio',
        master: game.state.audio.master,
        muted: (e.target as HTMLInputElement).checked,
      });
    });
    // ==== LEAD ==== jump chips of the grouped pause menu
    menuEl.querySelectorAll('[data-mn-go]').forEach((c) => {
      (c as HTMLElement).onclick = () => {
        const sec = menuEl.querySelector(`.mn-sec[data-sec="${(c as HTMLElement).dataset.mnGo}"]`) as HTMLElement | null;
        const sc = menuEl.querySelector('.pn-scroll') as HTMLElement | null;
        if (sec && sc) sc.scrollTo({ top: Math.max(0, sec.offsetTop - sc.offsetTop - 40), behavior: 'smooth' });
      };
    });
    menuEl.querySelectorAll('[data-m]').forEach((b) => {
      b.addEventListener('click', () => {
        const m = (b as HTMLElement).dataset.m!;
        if (m === 'resume') game.command({ type: 'openPanel', panel: null });
        if (m === 'play-hero-moon' || m === 'play-hero-fl') {
          game.command({ type: 'newGame', mapId: m === 'play-hero-moon' ? 'moontrail' : 'florida', character: 'hero' });
          let seen = true;
          try {
            seen = !!localStorage.getItem('tf.heroLook.v1');
          } catch {
            /* storage unavailable */
          }
          if (!seen) game.command({ type: 'openPanel', panel: 'hero' });
        }
        if (m === 'hero') {
          if (game.state.cameraMode === 'first') game.command({ type: 'setCameraMode', mode: 'third' });
          game.command({ type: 'openPanel', panel: 'hero' });
        }
        if (m === 'carry') {
          game.command({ type: 'toggleCarryAdam' });
          game.command({ type: 'openPanel', panel: null });
        }
        if (m === 'pet-feed') game.command({ type: 'petCommand', act: 'feed' });
        if (m === 'help') (menuEl.querySelector('#helpBox') as HTMLElement).hidden = false;
        if (m === 'save') {
          game.command({ type: 'exportSave' });
          const box = menuEl.querySelector('#saveBox') as HTMLElement;
          box.hidden = false;
          box.textContent = game.state.saveCode;
          // ==== WORLD begin ==== L12/G43: a 40k save code cannot be selected by touch, so give it a Copy button
          if (!box.nextElementSibling?.matches('[data-copy-save]')) box.insertAdjacentHTML('afterend', `<button type="button" data-copy-save>${t('menu.copy_save')}</button>`);
          (box.nextElementSibling as HTMLElement).onclick = async () => { if (await copyText(game.state.saveCode)) pushToast(t('report.copied'), 1600); };
          // ==== WORLD end ====
        }
        if (m === 'savefile') {
          const f = saveFilePayload(game.state);
          const url = URL.createObjectURL(new Blob([f.text], { type: 'text/plain' }));
          const a = document.createElement('a');
          a.href = url;
          a.download = f.name;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
          pushToast(t('toast.file_saved'));
        }
        if (m === 'loadfile') (menuEl.querySelector('#saveFile') as HTMLInputElement).click();
        if (m === 'loadcode') {
          const code = window.prompt(t('menu.load_code_prompt'), '');
          if (code) game.command({ type: 'importSave', code: codeFromSaveText(code) });
        }
        if (m === 'journal') game.command({ type: 'openPanel', panel: 'journal' });
        if (m === 'album') game.command({ type: 'openPanel', panel: 'album' });
        if (m === 'report') game.command({ type: 'openPanel', panel: 'report' });
        if (m === 'whatsnew') game.command({ type: 'openPanel', panel: 'whatsnew' });
        if (m === 'chat') game.command({ type: 'openPanel', panel: 'chat' });
        if (m === 'wardrobe' || m === 's1chat' || m === 's1world') {
          game.command({ type: 'openPanel', panel: null });
          window.dispatchEvent(new CustomEvent('tf:s1', { detail: m }));
        }
        if (m === 'parental') game.command({ type: 'openPanel', panel: 'parental' });
        if (m === 'photo') game.command({ type: 'openPanel', panel: 'photo' });
        if (m === 'skills') game.command({ type: 'openPanel', panel: 'skills' });
        if (m === 'together') game.command({ type: 'openPanel', panel: 'together' });
        if (m === 'cart') game.command({ type: 'openPanel', panel: 'cart' });
        if (m === 'market') game.command({ type: 'openPanel', panel: 'market' });
        if (m === 'exchange') game.command({ type: 'openPanel', panel: 'exchange' });
        if (m === 'science') game.command({ type: 'openPanel', panel: 'science' });
        if (m === 'controls') game.command({ type: 'openPanel', panel: 'controls' });
        if (m === 'minigames') game.command({ type: 'openPanel', panel: 'minigames' });
        if (m === 'craft') game.command({ type: 'openPanel', panel: 'craft' });
        if (m === 'craftmap') game.command({ type: 'openPanel', panel: 'craftmap' });
        if (m === 'build') {
          game.command({ type: 'openPanel', panel: 'build' });
          game.command({ type: 'buildSelect', id: 'foundation' });
        }
        if (m === 'view') {
          game.command({ type: 'setCameraMode', mode: game.state.cameraMode === 'third' ? 'first' : 'third' });
          game.command({ type: 'openPanel', panel: null });
        }
        if (m === 'mount') {
          if (game.state.player.mounted) game.command({ type: 'dismount' });
          else game.command({ type: 'mount' });
          game.command({ type: 'openPanel', panel: null });
        }
        if (m === 'crouch') {
          game.command({ type: 'crouch', on: !game.state.player.crouching });
          game.command({ type: 'openPanel', panel: null });
        }
        if (m === 'legacy') window.location.href = '../legacy/';
        if (m === 'pets-legacy') window.location.href = '../legacy/#pets';
      });
    });
  }

  function renderDialogPanel() {
    const d = game.state.dialog;
    if (!d) {
      panelEl.innerHTML = `<h3>${t('dialog.title')}</h3><p>${t('dialog.gone')}</p><button type="button" data-x="1">✕</button>`;
      panelEl.querySelector('[data-x]')?.addEventListener('click', () => game.command({ type: 'dialogClose' }));
      return;
    }
    const n = game.state.npcs.find((x) => x.id === d.npcId);
    const v = game.state.villages.find((x) => x.id === d.villageId);
    const loc = getLocale() === 'en' ? 'en' : 'ru';
    const rel = v ? relationOf(game.state, v.id) : 0;
    const stance = v ? stanceOf(game.state, v.id) : 'neutral';
    const line = pickLine((d.lineKey as 'greet') || 'greet', (n?.id.length ?? 1) + rel, loc);
    const name = n ? t('native.' + n.role) : '?';
    const prof = n?.profession ?? n?.role ?? '';
    const vName = v ? (loc === 'en' ? v.name.en : v.name.ru) : '';
    const mood = n ? t('native.mood.' + (n.hostile ? 'hostile' : n.mood)) : '';
    const key = `${d.npcId}|${d.tab}|${rel}|${JSON.stringify(d.offer)}|${d.questId}|${n?.mood ?? ''}`;
    if (key === dialogPanelKey && panelEl.dataset.dlg === '1') {
      // update relation bar only
      const fill = panelEl.querySelector('.rel-fill') as HTMLElement | null;
      if (fill) fill.style.width = `${Math.max(0, Math.min(100, (rel + 100) / 2))}%`;
      return;
    }
    dialogPanelKey = key;
    panelEl.dataset.dlg = '1';

    let body = '';
    if (d.tab === 'root') {
      body = `<div class="dlg-opts">
        <button type="button" data-dt="trade">${t('dialog.trade')}</button>
        <button type="button" data-dt="hire">${t('dialog.hire')}</button>
        <button type="button" data-dt="peace">${t('dialog.peace')}</button>
        <button type="button" data-dt="war">${t('dialog.war')}</button>
        <button type="button" data-dt="gift">${t('dialog.gift')}</button>
        <button type="button" data-dt="info">${t('dialog.info')}</button>
        <button type="button" data-dt="quests">${t('dialog.quests')}</button>
        <button type="button" data-dt="closed">${t('dialog.bye')}</button>
      </div>`;
    } else if (d.tab === 'trade' && v) {
      // ==== GROK:barter begin ====
      body = tradeBodyHtml({
        village: v,
        inventory: game.state.inventory,
        offer: d.offer,
        relation: rel,
        ico,
        itemIcon: (id) => ITEMS[id]?.icon ?? (id === 'goods' || id === 'tools' ? '📦' : '?'),
        t,
      }) + `<button type="button" data-dt="root">${t('dialog.back')}</button>`;
      // ==== GROK:barter end ====
    } else if (d.tab === 'hire' && v && n) {
      const cost = hireCostFor(v);
      const elderBlock = isElder(n) || n.role === 'child' || n.profession === 'child';
      const payId = cost.key === 'food' ? 'meat' : cost.key === 'tools' ? 'scrap' : cost.key;
      const have = game.state.inventory.find((x) => x.id === payId)?.qty ?? 0;
      const canPay = have >= cost.amount;
      body = `<p>${fmt('dialog.hire_offer', { days: cost.days, amount: cost.amount, key: payId })} <span class="${canPay ? 'ok' : 'bad'}">(${fmt('dialog.hire_have', { n: have })})</span></p>
        ${elderBlock ? `<p class="bad">${t('toast.native_no_hire')}</p>` : `<button type="button" class="tr-go" data-hc="1" ${canPay ? '' : 'disabled'} style="min-height:44px">${t('dialog.hire_confirm')}</button>`}
        <button type="button" data-dt="root">${t('dialog.back')}</button>`;
    } else if (d.tab === 'peace') {
      if (n && !isElder(n)) {
        body = `<p>${pickLine('elderOnly', n.id.length, loc)}</p>
          <p class="muted">${t('dialog.find_elder')}</p>
          <button type="button" data-dt="root">${t('dialog.back')}</button>`;
      } else {
        body = `<p>${line}</p>
          <p>${t('dialog.peace_hint')} (≥ −20) · ${t('dialog.ally_hint')} (≥ 60)</p>
          <p>${t('dialog.relation')}: ${Math.round(rel)} · ${stance}</p>
          <button type="button" data-dp="1">${t('dialog.peace_do')}</button>
          <button type="button" data-da="1">${t('dialog.ally_do')}</button>
          <button type="button" data-dt="root">${t('dialog.back')}</button>`;
      }
    } else if (d.tab === 'war') {
      if (n && !isElder(n)) {
        body = `<p>${pickLine('elderOnly', n.id.length, loc)}</p>
          <button type="button" data-dt="root">${t('dialog.back')}</button>`;
      } else {
        body = `<p>${line}</p>
          <p class="bad">${t('dialog.war_warn')}</p>
          <button type="button" data-dw="1">${t('dialog.war_confirm')}</button>
          <button type="button" data-dt="root">${t('dialog.back')}</button>`;
      }
    } else if (d.tab === 'gift') {
      const gifts = game.state.inventory
        .map(
          (s) =>
            `<button type="button" data-gf="${s.id}">${ico(ITEMS[s.id]?.icon ?? '?')} ${s.id} ×${s.qty}</button>`,
        )
        .join('');
      body = `<p>${t('dialog.gift_pick')}</p><div class="row">${gifts || '—'}</div>
        <button type="button" data-dt="root">${t('dialog.back')}</button>`;
    } else if (d.tab === 'info') {
      body = `<p>${villageInfoText(game.state, d.villageId, loc)}</p>
        <button type="button" data-dt="root">${t('dialog.back')}</button>`;
    } else if (d.tab === 'quests') {
      const need = v?.project?.need
        ? Object.entries(v.project.need)
            .map(([k, needN]) => `${k}:${needN}`)
            .join(', ')
        : '—';
      body = `<p>${t('dialog.quest_need')}: ${need}</p>
        <button type="button" data-qa="1">${t('dialog.quest_accept')}</button>
        <button type="button" data-qt="1">${t('dialog.quest_turnin')}</button>
        <button type="button" data-dt="root">${t('dialog.back')}</button>`;
    }

    // Back / Goodbye always visible in a fixed footer; ✕ always visible in the header (Claude fix:
    // on 390px-tall phones the in-body Back button ended up below the screen edge).
    const navRe = /<button type="button" data-dt="(?:root|closed)">[^<]*<\/button>/g;
    body = body.replace(navRe, '');
    const foot =
      d.tab === 'root'
        ? `<button type="button" data-dt="closed">${t('dialog.bye')}</button>`
        : `<button type="button" data-dt="root">${t('dialog.back')}</button><button type="button" data-dt="closed">${t('dialog.bye')}</button>`;
    panelEl.innerHTML = `<div class="dialog-sheet${d.tab === 'trade' ? ' tradeing' : ''}">
      <div class="dlg-head"><h3>${name} · ${prof}</h3><button type="button" class="dlg-x" data-dt="closed" aria-label="${t('dialog.bye')}">✕</button></div>
      <div class="dlg-scroll">
        <p class="muted">${vName} · ${mood} · ${stance}</p>
        <div class="rel-bar"><i class="rel-fill" style="width:${Math.max(0, Math.min(100, (rel + 100) / 2))}%"></i></div>
        <p class="dlg-line">${line}</p>
        ${body}
      </div>
      <div class="dlg-foot">${foot}</div>
    </div>`;

    // Delegated handlers once per rebuild
    panelEl.onclick = (ev) => {
      const el = (ev.target as HTMLElement).closest('[data-dt],[data-tp],[data-tc],[data-hc],[data-dp],[data-da],[data-dw],[data-gf],[data-qa],[data-qt]') as HTMLElement | null;
      if (!el) return;
      if (el.dataset.dt) {
        dialogPanelKey = '';
        game.command({ type: 'dialogTab', tab: el.dataset.dt as never });
        renderPanel();
        return;
      }
      if (el.dataset.tp) {
        const [side, id, delta] = el.dataset.tp.split(':');
        const bag = game.state.dialog?.offer[side === 'give' ? 'give' : 'take'] ?? {};
        game.command({
          type: 'dialogTradeSet',
          side: side === 'give' ? 'give' : 'take',
          itemId: id,
          qty: (bag[id] ?? 0) + Number(delta),
        });
        dialogPanelKey = '';
        renderPanel();
        return;
      }
      if (el.dataset.tc) {
        game.command({ type: 'dialogTradeConfirm' });
        dialogPanelKey = '';
        renderPanel();
        return;
      }
      if (el.dataset.hc) {
        game.command({ type: 'dialogHireConfirm' });
        dialogPanelKey = '';
        renderPanel();
        return;
      }
      if (el.dataset.dp) {
        game.command({ type: 'dialogPeace' });
        dialogPanelKey = '';
        renderPanel();
        return;
      }
      if (el.dataset.da) {
        game.command({ type: 'dialogAlly' });
        dialogPanelKey = '';
        renderPanel();
        return;
      }
      if (el.dataset.dw) {
        game.command({ type: 'dialogWar' });
        dialogPanelKey = '';
        renderPanel();
        return;
      }
      if (el.dataset.gf) {
        game.command({ type: 'dialogGift', itemId: el.dataset.gf });
        dialogPanelKey = '';
        renderPanel();
        return;
      }
      if (el.dataset.qa) {
        game.command({ type: 'dialogQuestAccept' });
        dialogPanelKey = '';
        renderPanel();
        return;
      }
      if (el.dataset.qt) {
        game.command({ type: 'dialogQuestTurnIn' });
        dialogPanelKey = '';
        renderPanel();
      }
    };
  }

  let heroTab: 'body' | 'hair' | 'clothes' = 'body'; // ==== LEAD ==== S-79d10da: 10 rows in one 1000 px scroll -> three short tabs
  function renderHeroPanel() {
    const look = game.state.heroLook;
    const chips = (key: string, list: readonly string[], cur: string) =>
      `<div class="hp-chips">${list
        .map((v) => `<button type="button" class="hp-chip${v === cur ? ' on' : ''}" data-hk="${key}" data-hv="${v}">${t(`hero.${key}.${v}`)}</button>`)
        .join('')}</div>`;
    const swatches = (key: string, list: readonly string[], cur: string | number) =>
      `<div class="hp-sw">${list
        .map((c, i) => {
          const val = key === 'skin' ? String(i) : c;
          const on = String(cur) === val;
          return `<button type="button" class="hp-swb${on ? ' on' : ''}" data-hk="${key}" data-hv="${val}" style="background:${c}" aria-label="${c}"></button>`;
        })
        .join('')}</div>`;
    const slider = (key: string, v: number) =>
      `<input type="range" class="hp-range" data-hs="${key}" min="0" max="100" value="${Math.round(v * 100)}" />`;
    const female = look.gender === 'female';
    panelEl.innerHTML = `<div class="hero-sheet">
      <div class="hp-head"><h3>${t('hero.title')}</h3></div>
      <div class="hp-tabs" role="tablist">${(['body', 'hair', 'clothes'] as const).map((k) => `<button type="button" role="tab" class="hp-tab${heroTab === k ? ' on' : ''}" data-htab="${k}" aria-selected="${heroTab === k}">${t('hero.tab.' + k)}</button>`).join('')}</div>
      <div class="hp-body">
        ${heroTab === 'body' ? `<div class="hp-row"><label>${t('hero.gender')}</label>${chips('gender', ['male', 'female'], look.gender)}</div>
        <div class="hp-row"><label>${t('hero.height')}</label>${slider('height', look.height)}</div>
        <div class="hp-row"><label>${t('hero.build')}</label>${slider('build', look.build)}</div>
        <div class="hp-row"><label>${t('hero.skin')}</label>${swatches('skin', SKIN_TONES, look.skin)}</div>` : ''}
        ${heroTab === 'hair' ? `<div class="hp-row"><label>${t('hero.hairStyle')}</label>${chips('hairStyle', HAIR_STYLES, look.hairStyle)}</div>
        <div class="hp-row"><label>${t('hero.hairColor')}</label>${swatches('hairColor', HAIR_COLORS, look.hairColor)}</div>
        ${female ? '' : `<div class="hp-row"><label>${t('hero.beard')}</label>${chips('beard', BEARD_STYLES, look.beard)}</div>`}` : ''}
        ${heroTab === 'clothes' ? `<div class="hp-row"><label>${t('hero.top')}</label>${chips('top', TOP_STYLES, look.top)}${swatches('topColor', CLOTH_COLORS, look.topColor)}</div>
        <div class="hp-row"><label>${t('hero.bottom')}</label>${chips('bottom', BOTTOM_STYLES, look.bottom)}${swatches('bottomColor', CLOTH_COLORS, look.bottomColor)}</div>
        <div class="hp-row"><label>${t('hero.shoes')}</label>${chips('shoes', SHOE_STYLES, look.shoes)}${swatches('shoeColor', SHOE_COLORS, look.shoeColor)}</div>` : ''}
      </div>
      <div class="hp-foot"><button type="button" class="tr-go" data-hdone="1">${t('hero.done')}</button></div>
    </div>`;
    panelEl.querySelectorAll('[data-hs]').forEach((el) => {
      el.addEventListener('input', () => {
        const input = el as HTMLInputElement;
        game.command({ type: 'setHeroLook', look: { [input.dataset.hs!]: Number(input.value) / 100 } });
      });
    });
    panelEl.onclick = (ev) => {
      const tabEl = (ev.target as HTMLElement).closest('[data-htab]') as HTMLElement | null; // ==== LEAD ==== S-79d10da
      if (tabEl) {
        heroTab = tabEl.dataset.htab as typeof heroTab;
        renderHeroPanel();
        return;
      }
      const el = (ev.target as HTMLElement).closest('[data-hk],[data-hdone]') as HTMLElement | null;
      if (!el) return;
      if (el.dataset.hdone) {
        game.command({ type: 'openPanel', panel: null });
        return;
      }
      const key = el.dataset.hk!;
      const raw = el.dataset.hv!;
      game.command({ type: 'setHeroLook', look: { [key]: key === 'skin' ? Number(raw) : raw } });
      const keep = panelEl.querySelector('.hp-body')?.scrollTop ?? 0;
      renderHeroPanel();
      const body = panelEl.querySelector('.hp-body');
      if (body) body.scrollTop = keep;
    };
  }

  function renderCraftMapPanel(force: boolean) {
    const loc = getLocale();
    const filterKey = `${craftMapFilter.station}|${craftMapFilter.cat}|${craftMapFilter.q}|${game.state.craftGoalId}|${game.state.inventory.map((s) => s.id + s.qty).join(',')}|${game.state.unlockedRecipes.join(',')}`;
    if (!force && filterKey === craftMapKey && panelEl.dataset.cmap === '1') return;
    craftMapKey = filterKey;
    panelEl.dataset.cmap = '1';
    panelEl.dataset.dlg = '';

    const nodes = RECIPES.filter((r) => {
      if (!recipeShown(game.state, r)) return false; // ==== ITEMS ==== RANGED-1 broadheads only in Hardcore
      if (craftMapFilter.station !== 'all' && (r.meta?.station ?? 'none') !== craftMapFilter.station)
        return false;
      if (craftMapFilter.cat !== 'all' && recipeCat(r) !== craftMapFilter.cat) return false;
      if (craftMapFilter.q) {
        const q = craftMapFilter.q.toLowerCase();
        const out = recipeOutputId(r);
        if (!out.includes(q) && !itemName(out).toLowerCase().includes(q)) return false;
      }
      return true;
    });

    const NODE_W = 140;
    const NODE_H = 92;
    const GAP_X = 28;
    const GAP_Y = 26;
    const vw = Math.max(320, window.innerWidth);
    const cols = Math.max(2, Math.floor((vw - 24) / (NODE_W + GAP_X)));
    const layout = nodes.map((r, i) => ({
      r,
      x: 16 + (i % cols) * (NODE_W + GAP_X),
      y: 12 + Math.floor(i / cols) * (NODE_H + GAP_Y),
    }));

    const edges: string[] = [];
    for (const a of layout) {
      for (const [costId] of Object.entries(a.r.cost)) {
        const src = layout.find((n) => !recipeSingle(n.r) && n.r.qty > 0 && n.r.output === costId);
        if (src) {
          edges.push(
            `<line x1="${src.x + NODE_W / 2}" y1="${src.y + NODE_H / 2}" x2="${a.x + NODE_W / 2}" y2="${a.y + NODE_H / 2}" stroke="rgba(196,161,90,.35)" stroke-width="2"/>`,
          );
        }
      }
    }

    const labelOf = (r: (typeof RECIPES)[number]): string[] => {
      const words = itemName(recipeOutputId(r)).split(/\s+/);
      const lines: string[] = [];
      let cur = '';
      for (const w of words) {
        if ((cur + ' ' + w).trim().length > 11 && cur) {
          lines.push(cur);
          cur = w;
        } else cur = (cur + ' ' + w).trim();
      }
      if (cur) lines.push(cur);
      return lines.slice(0, 2);
    };

    const nodeHtml = layout
      .map(({ r, x, y }) => {
        const locked =
          !game.state.unlockedRecipes.includes(r.id) && (r.meta?.unlock ?? 'start') !== 'start';
        const miss = Object.entries(r.cost).filter(
          ([id, qty]) => (game.state.inventory.find((i) => i.id === id)?.qty ?? 0) < (qty ?? 0),
        );
        const can = !locked && miss.length === 0;
        const cls = locked ? 'cm-locked' : can ? 'cm-ready' : 'cm-need';
        const icon = locked ? `🔒${recipeIcon(r)}` : recipeIcon(r);
        const goal = game.state.craftGoalId && r.id.replace(/^craft_/, '') === game.state.craftGoalId ? '📌' : '';
        const lines = labelOf(r);
        return `<g class="cm-node ${cls}" data-cm="${r.id}" transform="translate(${x},${y})">
          <rect width="${NODE_W}" height="${NODE_H}" rx="14" />
          <text class="cm-ico" x="${NODE_W / 2}" y="32" text-anchor="middle" font-size="26">${icon}${goal}</text>
          ${lines.map((ln, i) => `<text class="cm-lbl" x="${NODE_W / 2}" y="${56 + i * 19}" text-anchor="middle" font-size="16">${ln}</text>`).join('')}
        </g>`;
      })
      .join('');

    panelEl.innerHTML = `<div class="craftmap-sheet">
      <div class="row cmap-filters">
        <h3>${t('menu.craftmap')}</h3>
        <select id="cmStation">
          <option value="all">${t('craftmap.all_stations')}</option>
          ${['none', 'campfire', 'workbench', 'furnace'].map((s) => `<option value="${s}" ${craftMapFilter.station === s ? 'selected' : ''}>${s === 'none' ? t('craftmap.hand') : t('station.' + s)}</option>`).join('')}
        </select>
        <select id="cmCat">
          <option value="all">${t('craftmap.all_cats')}</option>
          ${CRAFT_CATS.map((c) => `<option value="${c}" ${craftMapFilter.cat === c ? 'selected' : ''}>${t('craft.tab.' + c)}</option>`).join('')}
        </select>
        <input id="cmQ" placeholder="${t('craftmap.search')}" value="${craftMapFilter.q}"/>
        <button type="button" id="cmCenter">${t('craftmap.center')}</button>
        <button type="button" class="cm-close" data-x="1" aria-label="close">✕</button>
      </div>
      <div class="cmap-stage" id="cmStage">
        <div class="cmap-view" id="cmView">
          <svg id="cmSvg" width="100%" height="100%" style="touch-action:none">
            <g id="cmWorld" transform="translate(${craftMapPan.x},${craftMapPan.y}) scale(${craftMapPan.scale})">
              ${edges.join('')}
              ${nodeHtml}
            </g>
          </svg>
        </div>
        <div id="cmCard" class="cmap-card" hidden></div>
      </div>
    </div>`;

    panelEl.querySelector('[data-x]')?.addEventListener('click', () =>
      game.command({ type: 'openPanel', panel: null }),
    );
    const refilter = (fn: () => void) => {
      fn();
      craftMapKey = '';
      renderCraftMapPanel(true);
    };
    panelEl.querySelector('#cmStation')?.addEventListener('change', (e) =>
      refilter(() => (craftMapFilter.station = (e.target as HTMLSelectElement).value)),
    );
    panelEl.querySelector('#cmCat')?.addEventListener('change', (e) =>
      refilter(() => (craftMapFilter.cat = (e.target as HTMLSelectElement).value)),
    );
    panelEl.querySelector('#cmQ')?.addEventListener('input', (e) =>
      refilter(() => (craftMapFilter.q = (e.target as HTMLInputElement).value)),
    );
    panelEl.querySelector('#cmCenter')?.addEventListener('click', () =>
      refilter(() => (craftMapPan = { x: 0, y: 0, scale: 1 })),
    );

    const view = panelEl.querySelector('#cmView') as HTMLElement;
    const world = panelEl.querySelector('#cmWorld') as SVGGElement;
    const applyPan = () =>
      world.setAttribute('transform', `translate(${craftMapPan.x},${craftMapPan.y}) scale(${craftMapPan.scale})`);
    // Pointer-based drag + two-finger pinch (works for mouse, pen and real touches); a press that barely
    // moves is a tap on a node.
    const pointers = new Map<number, { x: number; y: number }>();
    let pinchDist = 0;
    let tapNode: string | null = null;
    let moved = 0;
    view.addEventListener('pointerdown', (e) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        view.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic events */
      }
      if (pointers.size === 1) {
        moved = 0;
        tapNode = (e.target as Element).closest?.('[data-cm]')?.getAttribute('data-cm') ?? null;
      } else {
        tapNode = null;
        const [a, b] = [...pointers.values()];
        pinchDist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      }
    });
    view.addEventListener('pointermove', (e) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const cur = { x: e.clientX, y: e.clientY };
      pointers.set(e.pointerId, cur);
      if (pointers.size >= 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        if (pinchDist > 0) {
          const mid = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
          const rect = view.getBoundingClientRect();
          const next = Math.max(0.6, Math.min(3, craftMapPan.scale * (d / pinchDist)));
          const k = next / craftMapPan.scale;
          const mx = mid.x - rect.left;
          const my = mid.y - rect.top;
          craftMapPan.x = mx - (mx - craftMapPan.x) * k;
          craftMapPan.y = my - (my - craftMapPan.y) * k;
          craftMapPan.scale = next;
          applyPan();
        }
        pinchDist = d;
        return;
      }
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 10) tapNode = null;
      if (moved > 10) {
        craftMapPan.x += dx;
        craftMapPan.y += dy;
        applyPan();
      }
    });
    const endPointer = (e: PointerEvent) => {
      const had = pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchDist = 0;
      if (had && e.type === 'pointerup' && pointers.size === 0 && tapNode) {
        const id = tapNode;
        tapNode = null;
        showCraftNodeCard(id, loc);
      }
    };
    view.addEventListener('pointerup', endPointer);
    view.addEventListener('pointercancel', endPointer);
    view.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        craftMapPan.scale = Math.max(0.6, Math.min(3, craftMapPan.scale * (e.deltaY > 0 ? 0.9 : 1.1)));
        applyPan();
      },
      { passive: false },
    );

    function showCraftNodeCard(recipeId: string, locale: string) {
      const r = RECIPES.find((x) => x.id === recipeId);
      const card = panelEl.querySelector('#cmCard') as HTMLElement;
      const sheet = panelEl.querySelector('.craftmap-sheet') as HTMLElement | null;
      if (!r || !card) return;
      const locked =
        !game.state.unlockedRecipes.includes(r.id) && (r.meta?.unlock ?? 'start') !== 'start';
      const costs = Object.entries(r.cost)
        .map(([id, qty]) => {
          const have = game.state.inventory.find((i) => i.id === id)?.qty ?? 0;
          const spec = VILLAGE_SPECS.find((v) => (v.profile as string[]).includes(id));
          const where = spec
            ? locale === 'en'
              ? spec.name.en
              : spec.name.ru
            : t('craftmap.gather');
          return `<li>${ico(ITEMS[id]?.icon ?? '•')} ${itemName(id)}: ${have}/${qty} · ${where}</li>`;
        })
        .join('');
      sheet?.classList.add('has-card');
      card.hidden = false;
      card.innerHTML = `<div class="cmap-card-top">
          <b>${recipeIcon(r)} ${itemName(recipeOutputId(r))}</b>
          <span class="muted">${t('craftmap.station')}: ${(r.meta?.station ?? 'none') === 'none' ? t('craftmap.hand') : t('station.' + r.meta!.station)} · ${fmt('craft.time', { s: recipeTime(r) })}</span>
        </div>
        <ul class="cmap-costs">${costs}</ul>
        ${locked ? `<p class="bad">🔒 ${t('craftmap.unlock')}: ${itemName(String(r.meta?.unlock ?? ''))}</p>` : ''}
        <div class="row cmap-actions">
          <button type="button" data-cm-make="${r.id}" ${locked ? 'disabled' : ''}>${t('craftmap.make')}</button>
          <button type="button" data-cm-goal="${r.id}">📌 ${t('craftmap.goal')}</button>
          <button type="button" data-cm-close aria-label="close">✕</button>
        </div>`;
      card.querySelector('[data-cm-make]')?.addEventListener('click', () => {
        game.command({ type: 'craftQueue', recipeId: r.id, qty: 1 });
      });
      card.querySelector('[data-cm-goal]')?.addEventListener('click', () => {
        game.command({
          type: 'setCraftMapGoal',
          recipeId: r.meta?.goalId ? String(r.meta.goalId) : r.id.replace(/^craft_/, ''),
        });
      });
      card.querySelector('[data-cm-close]')?.addEventListener('click', () => {
        card.hidden = true;
        sheet?.classList.remove('has-card');
      });
    }
  }

  function frameGenericPanel() {
    if (panelEl.hidden) {
      panelEl.dataset.gen = '';
      return;
    }
    if (panelEl.querySelector(':scope > .pn-head') || panelEl.querySelector('.dialog-sheet, .craftmap-sheet, .hero-sheet, .craft-sheet')) return;
    const kids = Array.from(panelEl.children) as HTMLElement[];
    const h3 = kids.find((k) => k.tagName === 'H3');
    const closeBtns = kids.filter((k) => k.tagName === 'BUTTON' && k.hasAttribute('data-x'));
    const head = document.createElement('div');
    head.className = 'pn-head';
    const title = document.createElement('h3');
    title.innerHTML = h3 ? h3.innerHTML : '';
    if (h3?.hasAttribute('data-i18n')) title.setAttribute('data-i18n', h3.getAttribute('data-i18n')!);
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'pn-x';
    x.setAttribute('data-x', '1');
    x.setAttribute('aria-label', t('ui.close'));
    x.textContent = '✕';
    head.append(title, x);
    const scroll = document.createElement('div');
    scroll.className = 'pn-scroll';
    for (const k of kids) {
      if (k === h3 || closeBtns.includes(k)) continue;
      scroll.appendChild(k);
    }
    const foot = document.createElement('div');
    foot.className = 'pn-foot pn-foot-x'; // ==== LEAD ==== WINDOWS-1: a footer that only repeats the header ✕ is hidden on phones (panels.css)
    const done = document.createElement('button');
    done.type = 'button';
    done.setAttribute('data-x', '1');
    done.textContent = t('ui.close');
    foot.appendChild(done);
    h3?.remove();
    closeBtns.forEach((b) => b.remove());
    panelEl.replaceChildren(head, scroll, foot);
    panelEl.dataset.gen = '1';
    for (const b of [x, done]) b.addEventListener('click', () => game.command({ type: 'openPanel', panel: null }));
  }

  new MutationObserver(() => {
    if (!panelEl.hidden && !panelEl.querySelector(':scope > .pn-head')) frameGenericPanel();
  }).observe(panelEl, { childList: true });

  // ---------- Craft menu (tabs · tiles · detail card · queue) ----------
  const STATION_ICON: Record<string, string> = { campfire: '🔥', workbench: '🛠️', workbench_2: '🧰', furnace: '♨️' };
  const RAW_SOURCES = ['wood', 'stone', 'fiber', 'scrap', 'hide', 'meat', 'bone'];
  const LOCK_NEEDS: Record<string, string> = { furnace: 'furnace', workbench: 'workbench' };

  function craftHave(id: string): number {
    return game.state.inventory.find((i) => i.id === id)?.qty ?? 0;
  }

  type CraftView = {
    r: (typeof RECIPES)[number];
    out: string;
    icon: string;
    name: string;
    locked: boolean;
    stationOk: boolean;
    max: number;
    can: boolean;
    missing: number;
  };

  function craftView(r: (typeof RECIPES)[number]): CraftView {
    const out = recipeOutputId(r);
    const locked = recipeLocked(game.state, r);
    const stationOk = nearStation(game.state, r.meta?.station ?? 'none');
    const max = craftMaxQty(game.state, r);
    const missing = Object.entries(r.cost).filter(([id, q]) => craftHave(id) < (q ?? 0)).length;
    return {
      r,
      out,
      icon: recipeIcon(r),
      name: itemName(out),
      locked,
      stationOk,
      max,
      can: !locked && stationOk && max > 0,
      missing,
    };
  }

  function craftSignature(): string {
    const st = game.state;
    const near = ['campfire', 'workbench', 'workbench_2', 'furnace'].map((k) => (nearStation(st, k) ? 1 : 0)).join('');
    return [
      getLocale(),
      craftTab,
      craftQ,
      craftSel,
      craftQty,
      st.inventory.map((i) => i.id + i.qty).join(','),
      st.craftQueue.map((j) => j.recipeId + j.qty).join(','),
      st.unlockedRecipes.length,
      near,
      growsSig(st), // ==== ITEMS ==== C2-4
      Math.floor(st.labor.points),
      st.craftGoalId,
      `${st.familyMode ? 1 : 0}${st.parental?.hardcoreUnlocked ? 1 : 0}${(st.combat as { hc?: number } | undefined)?.hc ?? 0}`, // ==== WORLD ==== S-59456e1: mode flips the Hardcore-only recipes
    ].join('|');
  }

  function renderCraftPanel() {
    const st = game.state;
    const craftSel0 = !!focusRecipeId; // a recipe was asked for by name (a goal / hint): keep All so it is visible
    if (focusRecipeId) {
      craftSel = focusRecipeId;
      craftTab = 'all';
      craftQty = 1;
      focusRecipeId = null;
      focusScroll = true;
    }
    const views = RECIPES.filter((r) => recipeShown(game.state, r)).map(craftView); // ==== ITEMS ==== RANGED-1
    const chainIds = new Set(chainCraftable(st).filter((c) => !c.farStations.length).map((c) => c.recipeId)); // ==== LEAD ==== CRAFT-2 ⛓
    const canOrChain = (v: CraftView) => v.can || chainIds.has(v.r.id); // ==== LEAD ====
    if (craftFirstOpen) { // ==== LEAD ==== S-79d10da: first render after opening: a child sees what she can make now, not 80 tiles
      craftFirstOpen = false;
      if (!craftSel0) craftTab = views.some(canOrChain) ? 'can' : 'all';
    }
    const qn = craftQ.trim().toLowerCase();
    const inTab = (v: CraftView) =>
      qn ? v.name.toLowerCase().includes(qn) || Object.keys(v.r.cost).some((id) => itemName(id).toLowerCase().includes(qn)) : craftTab === 'all' ? true : craftTab === 'can' ? canOrChain(v) : recipeCat(v.r) === craftTab;
    // ready first, then makeable through a chain, then closest to ready, locked last
    const rank = (v: CraftView) => (v.locked ? 3 : v.can ? 0 : chainIds.has(v.r.id) ? 0.5 : v.stationOk ? 1 + v.missing * 0.01 : 2);
    const list = views.filter(inTab).sort((a, b) => rank(a) - rank(b));
    if (!craftSel || !views.some((v) => v.r.id === craftSel)) craftSel = (list[0] ?? views[0])!.r.id;
    const sel = views.find((v) => v.r.id === craftSel)!;
    const single = recipeSingle(sel.r);
    craftQty = Math.max(1, Math.min(single ? 1 : Math.max(1, sel.max), craftQty));

    const prevList = panelEl.querySelector('.cs-list') as HTMLElement | null;
    const keepScroll = prevList?.scrollTop ?? 0;
    const prevDetail = panelEl.querySelector('.cs-dscroll') as HTMLElement | null;
    const keepDetail = prevDetail?.scrollTop ?? 0;
    craftSig = craftSignature();
    panelEl.dataset.craft = '1';

    const near = (['campfire', 'workbench', 'furnace'] as const).filter((k) => nearStation(st, k));
    const nearHtml = near.length
      ? `${t('craft.near')} ${near.map((k) => `<span class="cs-st">${STATION_ICON[k]} ${t('station.' + k)}</span>`).join('')}`
      : `<span class="muted">${t('craft.near_none')}</span>`;

    const tabs = (['all', 'can', ...CRAFT_CATS] as const)
      .map((k) => {
        const n = views.filter((v) => (k === 'all' ? true : k === 'can' ? canOrChain(v) : recipeCat(v.r) === k)).length;
        const ready = views.filter((v) => v.can && (k === 'all' || k === 'can' || recipeCat(v.r) === k)).length;
        return `<button type="button" class="cs-tab ${craftTab === k ? 'on' : ''}" data-ctab="${k}">${t('craft.tab.' + k)}${
          k === 'can' ? ` <b>${n}</b>` : ready ? ` <i class="cs-dot">${ready}</i>` : ''
        }</button>`;
      })
      .join('');

    const tiles = list.length
      ? list
          .map((v) => {
            const st0 = v.r.meta?.station ?? 'none';
            const badge = v.locked
              ? '🔒'
              : v.can
                ? '✓'
                : chainIds.has(v.r.id)
                  ? '⛓'
                  : !v.stationOk
                  ? STATION_ICON[st0] ?? '✗'
                  : `−${v.missing}`;
            const cls = v.locked ? 'locked' : v.can ? 'can' : chainIds.has(v.r.id) ? 'can chain' : 'miss';
            return `<button type="button" class="cs-tile ${cls} ${v.r.id === craftSel ? 'sel' : ''}" data-rid="${v.r.id}">
              <span class="cs-ico">${recipePic(v.r.id, 'cs-tpic') || ico(v.icon)}</span>
              <span class="cs-nm">${v.name}</span>
              ${v.r.qty > 1 ? `<span class="cs-q">×${v.r.qty}</span>` : ''}
              <span class="cs-badge">${badge}</span>
            </button>`;
          })
          .join('')
      : `<p class="muted cs-empty">${t('craft.empty_tab')}</p>`;

    // detail card
    const costRows = Object.entries(sel.r.cost)
      .map(([id, q]) => {
        const need = (q ?? 0) * craftQty;
        const have = craftHave(id);
        const ok = have >= need;
        const maker = RECIPES.find((x) => x.output === id && !x.meta?.place && !x.meta?.farm && x.qty > 0);
        const hint = ok
          ? ''
          : maker
            ? `<button type="button" class="cs-go" data-go="${maker.id}">${t('craft.go_make')}</button>`
            : `<small class="cs-src">${t(RAW_SOURCES.includes(id) ? 'craft.src.' + id : 'craft.src.other')}</small>`;
        return `<li class="${ok ? 'ok' : 'no'}">
          <span class="cs-ci">${ico(ITEMS[id as keyof typeof ITEMS]?.icon ?? '•')}</span>
          <span class="cs-cn">${itemName(id)}</span>
          <b class="cs-cq">${have}/${need}</b>
          ${hint}
        </li>`;
      })
      .join('');
    const stKey = sel.r.meta?.station ?? 'none';
    const stationRow =
      stKey !== 'none'
        ? `<li class="${sel.stationOk ? 'ok' : 'no'}"><span class="cs-ci">${STATION_ICON[stKey] ?? '🛠️'}</span><span class="cs-cn">${t('station.' + stKey)}</span><b class="cs-cq">${sel.stationOk ? '✓' : '✗'}</b></li>`
        : '';
    const labor = (sel.r.meta?.labor ?? 0) * craftQty;
    const laborRow = labor
      ? `<li class="${st.labor.points >= labor ? 'ok' : 'no'}"><span class="cs-ci">💪</span><span class="cs-cn">${t('hud.labor')}</span><b class="cs-cq">${Math.floor(st.labor.points)}/${labor}</b></li>`
      : '';
    const queueFull = st.craftQueue.length >= Math.min(CRAFT_QUEUE_MAX, craftQueueCap(st)); // ==== ITEMS ==== IQ1 slots by bench tier
    const lockWhat = LOCK_NEEDS[String(sel.r.meta?.unlock)] ?? String(sel.r.meta?.unlock ?? '');
    const reason = sel.locked
      ? fmt('craft.cant.locked', { what: `${GOAL_META[lockWhat as keyof typeof GOAL_META]?.icon ?? ''} ${itemName(lockWhat)}` })
      : !sel.stationOk
        ? fmt('craft.cant.station', { station: stKey })
        : sel.missing || craftQty > sel.max
          ? labor && st.labor.points < labor
            ? t('craft.cant.labor')
            : t('craft.cant.items')
          : queueFull
            ? t('craft.cant.queue')
            : '';
    const canMake = !reason;
    // ==== LEAD begin ==== CRAFT-2: not enough, but the bag holds what makes it → show the chain and one button for all of it
    const chainPlan = !canMake && !sel.locked ? planChain(st, sel.r.id, craftQty) : null;
    const chainOk = !!chainPlan?.ok && chainPlan.steps.length > 1;
    const chainHtml = chainOk
      ? `<div class="cs-chain"><p>⛓ ${t('craft.chain.from_bag')}</p><ol>${chainOutputs(chainPlan!).map((x) => `<li>${ico(ITEMS[x.out as keyof typeof ITEMS]?.icon ?? '•')} ${itemName(x.out)} ×${x.qty}</li>`).join('')}</ol>${
          chainPlan!.farStations.length ? `<small class="cs-why">${fmt('craft.cant.station', { station: chainPlan!.farStations[0]! })}</small>` : ''
        }</div>`
      : '';
    // ==== LEAD end ====
    const goalId = sel.r.meta?.goalId ? String(sel.r.meta.goalId) : sel.r.id.replace(/^craft_/, '');
    const isGoal = st.craftGoalId === goalId;
    const outN = sel.r.qty > 0 ? sel.r.qty * craftQty : 1;
    const desc = t('craft.desc.' + sel.out);
    const qtyRow = single
      ? ''
      : `<div class="cs-qty">
          <button type="button" data-q="-1" ${craftQty <= 1 ? 'disabled' : ''}>−</button>
          <b>×${craftQty}</b>
          <button type="button" data-q="1" ${craftQty >= Math.max(1, sel.max) ? 'disabled' : ''}>+</button>
          <button type="button" data-q="max" ${sel.max <= 1 ? 'disabled' : ''}>${t('craft.qty_max')}${sel.max > 1 ? ` ${sel.max}` : ''}</button>
        </div>`;
    const detail = `<div class="cs-dscroll">
      <div class="cs-hero ${sel.can ? 'can' : ''} ${recipePicId(sel.r.id) ? 'pic' : ''}"><span>${ico(sel.icon)}</span>${recipePic(sel.r.id, 'cs-hpic')}</div>
      <h4 class="cs-title">${sel.name}${sel.r.qty > 1 ? ` <small>×${sel.r.qty}</small>` : ''}</h4>
      ${desc !== 'craft.desc.' + sel.out ? `<p class="cs-desc">${desc}</p>` : ''}
      <ul class="cs-costs">${costRows}${stationRow}${laborRow}${craftQualityRow(st, sel.r) /* ==== ITEMS ==== I-E3 */}</ul>
      <div class="cs-meta"><span>${fmt('craft.time', { s: Math.round(recipeTime(sel.r) * craftQty * 10) / 10 })}</span>${
        sel.r.qty > 0 ? `<span>${fmt('craft.makes', { n: outN })}</span>` : ''
      }</div>
      ${reason ? `<p class="cs-why">${reason}</p>` : ''}
      ${chainHtml /* ==== LEAD ==== CRAFT-2 */}
      ${(ensureChainCss(), chainCardHtml(st, sel.out, true)) /* ==== LEAD ==== G-2 uses fold */}
      </div>
      <div class="cs-dfoot">
      ${qtyRow}
      <div class="cs-actions">
        ${chainOk && !canMake ? `<button type="button" class="cs-make cs-chainbtn" data-chain="1" ${chainPlan!.farStations.length ? 'disabled' : ''}>⛓ ${fmt('craft.chain.make_all', { n: chainPlan!.steps.length })}</button>` : '' /* ==== LEAD ==== CRAFT-2 */}
        <button type="button" class="cs-make" data-make="1" title="${t('craft.hold_make')}" ${canMake ? '' : 'disabled'} ${chainOk && !canMake ? 'hidden' : ''}>${gi('hammer')} ${
          single ? (sel.r.meta?.place || sel.r.meta?.farm ? t('craft.make_place') : t('craft.make')) : fmt('craft.make_n', { n: craftQty })
        }</button>${holdMakeHint(sel.max, t('craft.hold_make'))}
        <button type="button" class="cs-goal ${isGoal ? 'on' : ''}" data-goal="1" title="${isGoal ? t('craft.goal_on') : t('craft.goal')}">${gi('pin')}</button>
      </div></div>`;

    const queue = st.craftQueue.length
      ? `<div class="cs-queue">
          <span class="cs-qlabel">${t('craft.queue')}${queueSlotsHtml(st) /* ==== ITEMS ==== IQ1 */}${growsHtml(st) /* ==== ITEMS ==== C2-4 */}</span>
          ${st.craftQueue
            .map((j, i) => {
              const r = RECIPES.find((x) => x.id === j.recipeId);
              const ic = r ? recipeIcon(r) : '✨';
              const nm = r ? itemName(recipeOutputId(r)) : j.recipeId;
              const pct = Math.min(100, (j.progress / Math.max(0.1, j.duration)) * 100);
              const left = Math.max(0, Math.ceil(j.duration - j.progress));
              return `<div class="cs-job ${i === 0 ? 'active' : ''}" data-job="${i}">
                <span class="cs-jico">${i === 0 ? recipeWipPic(j.recipeId, 'cs-jpic') || ic : ic}</span>
                <span class="cs-jtx"><b>${nm} ×${j.qty}</b><em class="cs-jleft">${i === 0 ? fmt('craft.queue_left', { s: left }) : '…'}</em></span>
                <i class="cs-jbar" style="width:${pct}%"></i>
                ${queueUpHtml(i) /* ==== ITEMS ==== IQ1 reorder */}
                <button type="button" class="cs-jx" data-cqx="${i}" aria-label="cancel">✕</button>
              </div>`;
            })
            .join('')}
        </div>`
      : '';

    panelEl.innerHTML = `<div class="craft-sheet">
      <div class="cs-head">
        <h3>${t('craft.title')}</h3>
        <span class="cs-near">${nearHtml}</span>
        ${benchMentored(game.state, game.state.activeId, craftSel!) ? `<span class="cs-mentor" title="${t('craft.mentor.tip')}">${t('craft.mentor')}</span>` : ''}<!-- ==== LEAD ==== CRAFT-2 mentor chip -->
        <button type="button" class="cs-map" data-cmap="1">${gi('map')}</button>
        <button type="button" class="pn-x" data-x="1" aria-label="${t('ui.close')}">✕</button>
      </div>
      <div class="cs-row2" style="display:flex;align-items:center;gap:8px">
      <input type="search" class="cs-search" style="flex:1 1 0;width:auto;min-width:0" placeholder="${getLocale() === 'ru' ? '🔎 Предмет или материал' : '🔎 Item or material'}" value="${craftQ.replace(/"/g, '&quot;')}" />
      ${(() => { // ==== LEAD begin: profession strip of the selected recipe (craft-progression-art, read-only) ====
        const pv = craftProgressView(game.state, craftSel ?? undefined);
        if (!pv.professionName || !pv.profession || window.innerHeight < 420) return ''; // short phones (844x390): no room, the skills panel has it
        const pr = pv.profession;
        return `<div class="cs-prof" data-prof="${pv.professionName}" style="display:flex;align-items:center;gap:8px;flex:0 0 40%;min-width:0;margin:0 0 6px;font-size:11px;opacity:.9;white-space:nowrap;overflow:hidden"><b>${t('prof.' + pv.professionName)} · ${t('prof.rank')} ${pr.rank}/5</b><span style="flex:1;height:5px;border-radius:3px;background:rgba(255,255,255,.18);overflow:hidden"><i style="display:block;height:100%;width:${Math.round((pv.professionFraction ?? 0) * 100)}%;background:#e0b45a"></i></span><small>${pr.next === null ? t('skills.max') : `${pr.xp}/${pr.next}`}</small></div>`;
      })() /* ==== LEAD end ==== */}
      </div>
      <div class="cs-tabs">${tabs}</div>
      <div class="cs-body">
        <div class="cs-list">${tiles}</div>
        <div class="cs-detail">${detail}</div>
      </div>
      ${queue}
    </div>`;

    const list2 = panelEl.querySelector('.cs-list') as HTMLElement;
    list2.scrollTop = keepScroll;
    (panelEl.querySelector('.cs-dscroll') as HTMLElement).scrollTop = keepDetail;
    panelEl.querySelector('[data-x]')?.addEventListener('click', () => game.command({ type: 'openPanel', panel: null }));
    panelEl.querySelector('[data-cmap]')?.addEventListener('click', () => game.command({ type: 'openPanel', panel: 'craftmap' }));
    panelEl.querySelector<HTMLInputElement>('.cs-search')?.addEventListener('input', (e) => { // ==== LEAD ====
      craftQ = (e.target as HTMLInputElement).value;
      renderCraftPanel();
      const el = panelEl.querySelector<HTMLInputElement>('.cs-search');
      if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    });
    panelEl.querySelectorAll<HTMLElement>('[data-ctab]').forEach((b) =>
      b.addEventListener('click', () => {
        craftQ = '';
        craftTab = b.dataset.ctab as typeof craftTab;
        list2.scrollTop = 0;
        const first = RECIPES.map(craftView).filter((v) =>
          craftTab === 'all' ? true : craftTab === 'can' ? v.can : recipeCat(v.r) === craftTab,
        );
        if (first.length && !first.some((v) => v.r.id === craftSel)) {
          craftSel = (first.find((v) => v.can) ?? first[0])!.r.id;
          craftQty = 1;
        }
        renderCraftPanel();
        (panelEl.querySelector('.cs-list') as HTMLElement).scrollTop = 0;
      }),
    );
    panelEl.querySelectorAll<HTMLElement>('[data-rid]').forEach((b) =>
      b.addEventListener('click', () => {
        if (craftSel !== b.dataset.rid) craftQty = 1;
        craftSel = b.dataset.rid!;
        renderCraftPanel();
      }),
    );
    panelEl.querySelectorAll<HTMLElement>('[data-go]').forEach((b) =>
      b.addEventListener('click', () => {
        craftSel = b.dataset.go!;
        craftQty = 1;
        craftTab = 'all';
        renderCraftPanel();
        panelEl.querySelector('.cs-tile.sel')?.scrollIntoView({ block: 'nearest' });
      }),
    );
    panelEl.querySelectorAll<HTMLElement>('[data-q]').forEach((b) =>
      b.addEventListener('click', () => {
        const q = b.dataset.q!;
        craftQty = q === 'max' ? Math.max(1, sel.max) : craftQty + Number(q);
        renderCraftPanel();
      }),
    );
    panelEl.querySelector('[data-chain]')?.addEventListener('click', () => { game.command({ type: 'craftChain', recipeId: craftSel, qty: craftQty } as never); craftSig = ''; }); // ==== LEAD ==== CRAFT-2
    panelEl.querySelector('[data-make]')?.addEventListener('click', () => {
      game.command({ type: 'craftQueue', recipeId: sel.r.id, qty: craftQty });
      const hero = panelEl.querySelector('.cs-hero');
      craftQty = 1;
      renderCraftPanel();
      panelEl.querySelector('.cs-hero')?.classList.add('pop');
      void hero;
    });
    wireHoldMake(panelEl.querySelector<HTMLElement>('[data-make]'), () => { game.command({ type: 'craftQueue', recipeId: sel.r.id, qty: Math.max(1, sel.max) }); craftQty = 1; renderCraftPanel(); }); // ==== LEAD ==== CRAFT-2 hold-Make = the most the bag allows
    panelEl.querySelector('[data-goal]')?.addEventListener('click', () => {
      game.command({ type: 'setCraftMapGoal', recipeId: goalId });
      renderCraftPanel();
    });
    panelEl.querySelectorAll<HTMLElement>('[data-cqx]').forEach((b) =>
      b.addEventListener('click', () => {
        game.command({ type: 'craftCancel', index: Number(b.dataset.cqx) });
        renderCraftPanel();
      }),
    );
    wireQueueUp(panelEl, (c) => game.command(c), renderCraftPanel); // ==== ITEMS ==== IQ1
    if (focusScroll) {
      focusScroll = false;
      panelEl.querySelector('.cs-tile.sel')?.scrollIntoView({ block: 'nearest' });
    }
  }

  const craftBtn = root.querySelector('[data-act="craft"]') as HTMLElement | null;
  let craftChipTxt = '';
  /** HUD 🔨 button: swings and shows "icon · seconds left" while the queue runs and the menu is closed. */
  function renderCraftChip() {
    if (!craftBtn) return;
    const q = game.state.craftQueue;
    const on = q.length > 0 && game.state.panel !== 'craft';
    craftBtn.classList.toggle('crafting', on);
    let chip = craftBtn.querySelector('.craft-chip') as HTMLElement | null;
    if (!on) {
      chip?.remove();
      craftChipTxt = '';
      return;
    }
    const j = q[0]!;
    const r = RECIPES.find((x) => x.id === j.recipeId);
    const left = Math.max(0, Math.ceil(q.reduce((a, x) => a + x.duration - x.progress, 0)));
    const txt = `${r ? ico(recipeIcon(r)) : gi('spark')} ${left}${getLocale() === 'en' ? 's' : 'с'}${q.length > 1 ? ` +${q.length - 1}` : ''}`;
    if (!chip) {
      chip = document.createElement('span');
      chip.className = 'craft-chip';
      chip.innerHTML = '<b></b><i></i>';
      craftBtn.appendChild(chip);
    }
    if (txt !== craftChipTxt) {
      craftChipTxt = txt;
      (chip.firstChild as HTMLElement).innerHTML = txt;
    }
    (chip.lastChild as HTMLElement).style.width = `${Math.min(100, (j.progress / Math.max(0.1, j.duration)) * 100)}%`;
  }

  /** Every frame while the craft menu is open: move progress bars; re-render when the bag/queue/stations change. */
  function tickCraftPanel() {
    if (craftSignature() !== craftSig) {
      renderCraftPanel();
      return;
    }
    game.state.craftQueue.forEach((j, i) => {
      const row = panelEl.querySelector(`.cs-job[data-job="${i}"]`);
      if (!row) return;
      const bar = row.querySelector('.cs-jbar') as HTMLElement | null;
      if (bar) bar.style.width = `${Math.min(100, (j.progress / Math.max(0.1, j.duration)) * 100)}%`;
      if (i === 0) {
        const left = row.querySelector('.cs-jleft');
        const txt = fmt('craft.queue_left', { s: Math.max(0, Math.ceil(j.duration - j.progress)) });
        if (left && left.textContent !== txt) left.textContent = txt;
      }
    });
  }

  let marketHinted = false;
  let lastExId = '';
  let e1Sig = '';
  const panelFingers = new Set<number>();
  panelEl.addEventListener('pointerdown', (e) => { panelFingers.add(e.pointerId); }, true);
  for (const ev of ['pointerup', 'pointercancel'] as const) window.addEventListener(ev, (e) => { panelFingers.delete(e.pointerId); }, true);
  let e1Keep = 0;
  // ==== LEAD begin ==== S-79d10da: one line under the title of a window that has none, so a child knows what it is for
  const WIN_HINT: Record<string, [string, string]> = {
    inventory: ['Всё, что у вас с собой. Нажмите вещь — появится, что с ней можно сделать.', 'Everything you carry. Tap an item to see what you can do with it.'],
    journal: ['Что вы уже сделали и узнали.', 'What you have done and learned so far.'],
    skills: ['Навыки растут, когда вы ими пользуетесь.', 'Skills grow as you use them.'],
    hero: ['Как выглядит ваш герой.', 'How your hero looks.'],
    travel: ['Выберите, куда отправиться.', 'Pick where to travel.'],
    market: ['Покупайте и продавайте вещи.', 'Buy and sell things.'],
    exchange: ['Меняйтесь вещами с другими.', 'Swap things with others.'],
    album: ['Ваши снимки.', 'Your photos.'],
    minigames: ['Игры, чтобы отдохнуть.', 'Games to relax with.'],
    cart: ['Грузите товары и отправляйте повозку в другую деревню.', 'Load goods and send the cart to another village.'],
    village: ['Что нужно деревне и чем вы можете помочь.', 'What the village needs and how you can help.'],
    craftmap: ['Карта рецептов: что из чего делается.', 'Recipe map: what is made from what.'],
    blueprints: ['Чертежи, которые вы уже знаете.', 'The blueprints you already know.'],
    together: ['Играйте вместе: кто рядом и кто в команде.', 'Play together: who is near and who is in the team.'],
    science: ['Как устроена игра изнутри.', 'How the game works inside.'],
  };
  function addWinHint(): void {
    const p = game.state.panel;
    const h = p ? WIN_HINT[p] : undefined;
    if (!h || panelEl.querySelector('.win-hint')) return;
    const h3 = panelEl.querySelector('h3');
    if (!h3) return;
    const el = document.createElement('p');
    el.className = 'win-hint';
    el.textContent = getLocale() === 'ru' ? h[0] : h[1];
    h3.insertAdjacentElement('afterend', el);
  }
  // ==== LEAD end ====
  function renderPanel() {
    renderPanelInner();
    addWinHint(); // ==== LEAD ====
    frameGenericPanel();
    const p = game.state.panel;
    if (p === 'market' || p === 'exchange') {
      e1Sig = e1Signature(game);
      const sc = panelEl.querySelector('.pn-scroll');
      if (sc) sc.scrollTop = e1Keep;
    }
  }

  function renderPanelInner() {
    const p = game.state.panel;
    root.classList.toggle('panel-open', p !== null);
    root.classList.toggle('cmap-open', p === 'craftmap');
    root.classList.toggle('pause-open', p === 'pause'); // ==== LEAD ==== e2e audit: the top bar covered the pause ✕ at 844x390
    installScrollFade(); requestAnimationFrame(() => updateScrollFade(panelEl)); // ==== LEAD ==== sideways strips show they scroll
    scheduleClearHud(root, panelEl); // ==== LEAD ==== window never sits on the HUD chrome
    root.classList.toggle('dlg-open', p === 'dialog' || p === 'hero');
    panelEl.dataset.hero = p === 'hero' ? '1' : '';
    panelEl.dataset.craft = p === 'craft' || p === 'blueprints' ? '1' : '';
    // G169: Play/Bag/Map/Social/System chrome shells
    const shell = panelShell(p);
    if (shell) panelEl.dataset.shell = shell;
    else delete panelEl.dataset.shell;
    root.dataset.shell = shell ?? '';
    root.classList.toggle('craft-open', p === 'craft' || p === 'blueprints');
    if (!p || p === 'menu' || p === 'pause') {
      panelEl.hidden = true;
      panelEl.dataset.dlg = '';
      panelEl.dataset.cmap = '';
      dialogPanelKey = '';
      return;
    }
    panelEl.hidden = false;
    if (p === 'inventory') {
      // Backpack (Claude): tap an item → a card with what you can do: wear, eat/drink/heal, put into slot 1–6, craft.
      const st = game.state;
      const nm = (id: string) => { const k = 'item.' + id; const v = t(k); return v && v !== k ? v : id; };
      const gearSum = (key: 'armor' | 'warmth' | 'bagSlots') => gearTotal(st, key); // ==== ITEMS ==== I-B2d graded totals = create-game gearStat / bagCap
      const cap = levelStats(st.vitals.level).bagSlots + skillEffects(st).bagSlots + gearSum('bagSlots');
      const slots: Array<'head' | 'chest' | 'legs' | 'hands' | 'feet' | 'bag'> = ['head', 'chest', 'legs', 'hands', 'feet', 'bag'];
      const sel = invPick !== null ? st.inventory[invPick] : undefined;
      const ups = betterIdx(game); // ==== LEAD ==== GEAR-UX-1
      if (invPick !== null && !sel) invPick = null;
      let card = `<p class="hint inv-hint">${t('inv.pick_item')}</p>`;
      if (sel) {
        const def = ITEMS[sel.id] as { tool?: boolean; gear?: string; use?: { hunger?: number; thirst?: number; hp?: number } };
        const kind = def.gear ? 'gear' : def.tool ? 'tool' : def.use ? 'food' : 'res';
        const useLbl = def.use?.hp ? t('inv.heal') : def.use?.thirst ? t('inv.drink') : t('inv.eat');
        const g = def.gear ? (itemTip(sel).gear ?? GEAR[sel.id]) : undefined; // ==== ITEMS ==== I-C5 graded, bag slots floored (what works)
        const stats = g ? ` · 🛡 ${g.armor ?? 0}%${g.warmth ? ` · 🔥 +${g.warmth}` : ''}${g.bagSlots ? ` · 🎒 +${g.bagSlots}` : ''}` : '';
        const hot = def.tool && offeredHere(st, sel.id) // ==== COMBAT ==== K15 no "to hotbar" for a crossbow in a gentle world
          ? `<div class="inv-slots"><span>${t('inv.to_hotbar')}</span>${st.hotbar
              .map((id, i) => `<button type="button" data-hb="${i}">${i + 1}<small>${id ? ico(ITEMS[id]?.icon ?? '') : '·'}</small></button>`)
              .join('')}</div>`
          : '';
        card = `<div class="inv-card">
          <div class="ic-head"><span class="ic-ico">${ico(ITEMS[sel.id]?.icon ?? '?')}</span><b>${nm(sel.id)}</b> ×${sel.qty}</div>
          <p class="muted">${t('inv.kind.' + kind)}${stats}</p>
          ${compareHtml(game, sel) /* ==== LEAD ==== GEAR-UX-1: vs worn / in hand, numbers + words */}
          <div class="row">
            ${def.use ? `<button type="button" class="ok" data-use="1">${useLbl}</button>` : ''}
            ${def.gear ? `<button type="button" class="ok" data-wear="1">${t('inv.equip')}</button>` : ''}
            ${def.tool ? `<button type="button" class="ok" data-hand="1">${t('inv.in_hand')}</button>` : ''} <!-- ==== LEAD ==== one tap: tool/weapon to a hotbar slot and in hand -->
            <button type="button" data-open-craft="1">${t('inv.craft_open')}</button>
          </div>${hot}${(ensureChainCss(), chainCardHtml(st, sel.id)) /* ==== LEAD ==== G-2 chain viewer fold */}</div>`;
      }
      card += itemsCard(sel, st); // ==== ITEMS ==== B4 grade frame + label, durability, repair / compare / odds
      panelEl.innerHTML = `<h3>${t('panel.inventory')}${kidCoinsHtml(st) /* ==== ITEMS ==== LR-1 child mode: coins live in the bag title */}</h3>
        ${bagTab() === 'gear' ? `<p class="muted inv-sum">🛡 ${t('inv.armor')} ${Math.min(60, gearSum('armor'))}% · 🔥 ${t('inv.warmth')} +${gearSum('warmth')} · 🎒 ${t('inv.slots')} ${st.inventory.length}/${cap}</p>` : ''} <!-- ==== LEAD ==== armour / warmth belong to the Worn tab; the Items tab label already shows the slots -->
        ${bagTabsHtml(game, st.inventory.length, cap) /* ==== LEAD ==== Backpack tabs: Items (bag grid first) / Worn (doll) */}
        ${sel && bagTab() === 'items' ? card : '' /* ==== LEAD ==== a picked item's card comes first: its In hand button must stay on screen at 956x440 */}
        ${bagTab() === 'gear' ? `<div class="inv-gear eq-doll">${slots
          .map((sl) => {
            const id = st.equipment?.[sl];
            return `<button type="button" class="gear-slot ${id ? 'on' : ''}${wearUpClass(game, sl)}" data-gear="${sl}" title="${t('slot.' + sl)}">${wearBadge(game, sl)}${id ? itemIcon({ id, ...st.equipQ?.[sl] }, 32) /* ==== ITEMS ==== */ : '＋'}<small>${id ? t('inv.unequip') : t('slot.' + sl)}</small></button>`;
          })
          .join('')}${dollExtrasHtml(game) /* ==== LEAD ==== GEAR-UX-1 paper doll: hands + hero in the same grid */}</div>${dollToolbarHtml(game)}` : ''}
        ${sel || bagTab() !== 'items' ? '' : card /* ==== LEAD ==== the item card sits ABOVE the list: on a phone the list is long and the card (To slot / In hand) was off the bottom of the screen */}
        ${bagTab() === 'items' ? `<div class="grid">${st.inventory
          .map((s2, i) => {
            // ==== GROK:bagSg begin ====
            if (onlyBetter() && !ups.has(i)) return ''; // ==== LEAD ==== GEAR-UX-1 "▲ better" filter
            return `<button type="button" class="cell ${invPick === i ? 'picked' : ''}${ups.has(i) ? ' better' : ''}" data-inv="${i}" title="${nm(s2.id)}">${cellBadge(ups.has(i))}${itemIcon(s2, 32) /* ==== ITEMS ==== */}<b>${s2.qty}</b><small>${nm(s2.id)}${bagStackMarks(s2)}</small></button>`;
            // ==== GROK:bagSg end ====
          })
          .join('')}</div>` : ''}
        <button type="button" data-x="1">✕</button>`;
      bindLoadout(panelEl, game, () => { lastHotbarSig = ''; renderPanel(); renderHotbar(true); }); // ==== LEAD ====
      panelEl.querySelectorAll('[data-inv]').forEach((el) =>
        el.addEventListener('click', () => {
          const i = Number((el as HTMLElement).dataset.inv);
          invPick = invPick === i ? null : i;
          renderPanel();
        }),
      );
      panelEl.querySelectorAll('[data-gear]').forEach((el) =>
        el.addEventListener('click', () => {
          const sl = (el as HTMLElement).dataset.gear as 'head';
          if (st.equipment?.[sl]) game.command({ type: 'unequip', slot: sl });
          renderPanel();
        }),
      );
      panelEl.querySelector('[data-use]')?.addEventListener('click', () => {
        if (sel) game.command({ type: 'useItem', itemId: sel.id });
        if (!game.state.inventory.includes(sel!)) invPick = null;
        renderPanel();
      });
      panelEl.querySelector('[data-wear]')?.addEventListener('click', () => {
        if (sel) game.command({ type: 'equip', itemId: sel.id });
        invPick = null;
        renderPanel();
      });
      panelEl.querySelector('[data-chain-make]')?.addEventListener('click', (e) => { game.command({ type: 'craftChain', recipeId: (e.currentTarget as HTMLElement).dataset.chainMake, qty: 1 } as never); }); // ==== LEAD ==== G-2 one-tap chain
      panelEl.querySelector('[data-open-craft]')?.addEventListener('click', () => {
        invPick = null;
        game.command({ type: 'openPanel', panel: 'craft' });
      });
      // ==== LEAD begin ==== "In hand": the slot that already holds it, else the first empty slot, else the current one
      panelEl.querySelector('[data-hand]')?.addEventListener('click', () => {
        if (!sel) return;
        const hb = game.state.hotbar;
        let slot = hb.indexOf(sel.id as never);
        if (slot < 0) slot = hb.findIndex((x) => !x);
        if (slot < 0) slot = game.state.hotbarIndex;
        game.command({ type: 'setHotbarItem', slot, itemId: sel.id });
        lastHotbarSig = '';
        invPick = null;
        renderPanel();
        renderHotbar(true);
      });
      // ==== LEAD end ====
      panelEl.querySelectorAll('[data-hb]').forEach((el) =>
        el.addEventListener('click', () => {
          if (sel) game.command({ type: 'setHotbarItem', slot: Number((el as HTMLElement).dataset.hb), itemId: sel.id });
          lastHotbarSig = '';
          invPick = null;
          renderPanel();
          renderHotbar(true);
        }),
      );
    } else if (p === 'controls') {
      const c = game.state.controls;
      const R = (ru: string, en: string) => (getLocale() === 'ru' ? ru : en); // ==== LEAD ====
      panelEl.innerHTML = `<h3 data-i18n="menu.controls">Controls</h3>
        <p class="win-hint">${R('Как управлять: взгляд, кнопки, раскладка.', 'How you steer: look, buttons, layout.')}</p>
        ${profilePickerHtml(game)}
        <details class="pr-sec" data-sec="c-look" open><summary>${R('Взгляд и камера', 'Look and camera')}</summary>
        <label class="row">Look sense <input id="cSense" type="range" min="35" max="220" value="${Math.round(c.lookSense * 100)}"/></label>
        <label class="row"><input id="cInvert" type="checkbox" ${c.invertY ? 'checked' : ''}/> Invert look Y</label>
        <label class="row"><input id="cAuto" type="checkbox" ${c.autoCam ? 'checked' : ''}/> Auto camera behind</label>
        </details>
        <details class="pr-sec" data-sec="c-btn"><summary>${R('Кнопки и раскладка', 'Buttons and layout')}</summary>
        <label class="row">Button size <input id="cScale" type="range" min="80" max="130" value="${Math.round(c.btnScale * 100)}"/></label>
        <label class="row">Opacity <input id="cOp" type="range" min="35" max="100" value="${Math.round(c.opacity * 100)}"/></label>
        <label class="row"><input id="cLeft" type="checkbox" ${c.leftHand ? 'checked' : ''}/> Left-hand layout</label>
        <label class="row"><input id="cEdit" type="checkbox" ${layoutEdit ? 'checked' : ''}/> Layout editor (drag buttons)</label>
        <label class="row ui-scale-row">${t('keys.uiscale')} <input id="cUi" type="range" min="70" max="160" value="${Math.round(loadUiScale() * 100)}"/></label> <!-- ==== LEAD ==== -->
        <button type="button" id="cKeys">⌨ ${t('keys.open')}</button> <!-- ==== LEAD ==== -->
        </details>
        <details class="pr-sec" data-sec="c-game"><summary>${R('Игра и сюжет', 'Game and story')}</summary>
        <label class="row"><input id="cJob" type="checkbox" ${game.state.loadout?.autoJob && !game.state.familyMode ? 'checked' : ''} ${game.state.familyMode ? 'disabled' : ''}/> ${t('ld.auto')}${game.state.familyMode ? ' · ' + t('ld.auto_family') : ''}</label> <!-- ==== LEAD ==== loadout -->
        <label class="row">${t('story.mode')}: <select id="cStory"><option value="full" ${currentStoryMode() === 'full' ? 'selected' : ''}>${getLocale() === 'ru' ? 'окно' : 'window'}</option><option value="subs" ${currentStoryMode() === 'subs' ? 'selected' : ''}>${getLocale() === 'ru' ? 'субтитры' : 'subtitles'}</option><option value="skip" ${currentStoryMode() === 'skip' ? 'selected' : ''}>${t('story.mode_skip')}</option></select> <select id="cRead">${(['slow', 'normal', 'fast'] as const).map((v) => `<option value="${v}" ${readSpeed() === v ? 'selected' : ''}>${getLocale() === 'ru' ? { slow: 'читаю медленно', normal: 'читаю обычно', fast: 'читаю быстро' }[v] : { slow: 'slow reader', normal: 'normal reader', fast: 'fast reader' }[v]}</option>`).join('')}</select></label> <!-- ==== LEAD ==== QUEST-UX-1 + STORY-SUBS -->
        </details>
        <button type="button" id="cReset">Reset defaults</button>
        <button type="button" data-x="1">✕</button>`;
      mountPlaySettings(panelEl); // ==== GROK ====
      const persist = () => {
        try {
          localStorage.setItem(
            'tf-controls',
            JSON.stringify({ ...game.state.controls, layout: orbLayout }),
          );
        } catch {
          /* ignore */
        }
        applyControlChrome();
      };
      bindProfilePicker(panelEl, game, () => {
        persist();
        renderPanel();
      });
      panelEl.querySelector('#cSense')?.addEventListener('input', (e) => {
        game.command({ type: 'setControls', lookSense: Number((e.target as HTMLInputElement).value) / 100 });
        persist();
      });
      panelEl.querySelector('#cInvert')?.addEventListener('change', (e) => {
        game.command({ type: 'setControls', invertY: (e.target as HTMLInputElement).checked });
        persist();
      });
      panelEl.querySelector('#cUi')?.addEventListener('input', (e) => applyUiScale(Number((e.target as HTMLInputElement).value) / 100, true)); // ==== LEAD ====
      panelEl.querySelector('#cScale')?.addEventListener('input', (e) => {
        game.command({ type: 'setControls', btnScale: Number((e.target as HTMLInputElement).value) / 100 });
        persist();
      });
      panelEl.querySelector('#cOp')?.addEventListener('input', (e) => {
        game.command({ type: 'setControls', opacity: Number((e.target as HTMLInputElement).value) / 100 });
        persist();
      });
      panelEl.querySelector('#cLeft')?.addEventListener('change', (e) => {
        game.command({ type: 'setControls', leftHand: (e.target as HTMLInputElement).checked });
        persist();
      });
      panelEl.querySelector('#cJob')?.addEventListener('change', (e) => game.command({ type: 'loadout', op: 'auto', on: (e.target as HTMLInputElement).checked } as never)); // ==== LEAD ====
      panelEl.querySelector('#cStory')?.addEventListener('change', (e) => setStoryMode((e.target as HTMLSelectElement).value as 'full' | 'subs' | 'skip')); // ==== LEAD ====
      panelEl.querySelector('#cRead')?.addEventListener('change', (e) => setReadSpeed((e.target as HTMLSelectElement).value as 'slow' | 'normal' | 'fast')); // ==== LEAD ==== STORY-SUBS
      panelEl.querySelector('#cAuto')?.addEventListener('change', (e) => {
        game.command({ type: 'setControls', autoCam: (e.target as HTMLInputElement).checked });
        persist();
      });
      panelEl.querySelector('#cEdit')?.addEventListener('change', (e) => {
        layoutEdit = (e.target as HTMLInputElement).checked;
        root.classList.toggle('layout-edit', layoutEdit);
      });
      panelEl.querySelector('#cKeys')?.addEventListener('click', () => mountKeysPanel(panelEl, renderPanel)); // ==== LEAD ====
      panelEl.querySelector('#cReset')?.addEventListener('click', () => {
        game.command({ type: 'setControls', resetLayout: true });
        orbLayout = {};
        layoutEdit = false;
        root.classList.remove('layout-edit');
        root.querySelectorAll('.orb').forEach((el) => {
          (el as HTMLElement).style.left = '';
          (el as HTMLElement).style.top = '';
          (el as HTMLElement).style.right = '';
          (el as HTMLElement).style.bottom = '';
        });
        persist();
        renderPanel();
      });
    } else if (p === 'away') {
      const a = game.state.away;
      const rows: string[] = [];
      if (a) {
        const row = (ico: string, text: string) => `<div class="away-row"><span class="away-ico">${ico}</span><b>${text}</b></div>`;
        if (a.farmsTotal > 0)
          rows.push(row('🌾', fmt(a.farmsReady > 0 ? 'away.farms' : 'away.farms_wait', { n: a.farmsReady, m: a.farmsTotal })));
        if (a.built) rows.push(row('🏗️', fmt('away.built', { n: a.built })));
        if (a.tiers) rows.push(row('🏘️', fmt('away.tiers', { n: a.tiers })));
        if (a.popDelta) rows.push(row('👪', fmt(a.popDelta > 0 ? 'away.pop_up' : 'away.pop_down', { n: Math.abs(a.popDelta) })));
        if (a.caravans) rows.push(row('🐪', fmt('away.caravans', { n: a.caravans })));
        if (a.raids || a.repelled || a.wars) rows.push(row('⚔️', fmt('away.raids', { n: a.raids + a.repelled + a.wars, k: a.repelled })));
        const sg = (n: number) => (n > 0 ? `+${n}` : String(n));
        const st = a.stock;
        if (st.food || st.wood || st.stone || st.coins)
          rows.push(row('📦', fmt('away.stock', { food: sg(st.food), wood: sg(st.wood), stone: sg(st.stone), coins: sg(st.coins) })));
        if (a.laborGain >= 1) rows.push(row('💪', fmt('away.labor', { n: Math.round(a.laborGain) })));
        if (!rows.length) rows.push(row('🌙', t('away.quiet')));
      }
      const mins = a ? Math.round(a.awaySec / 60) : 0;
      const when = mins >= 1440 ? fmt('away.days', { n: Math.round(mins / 1440) }) : mins >= 60 ? fmt('away.hours', { n: Math.round(mins / 60) }) : fmt('away.mins', { n: Math.max(1, mins) });
      panelEl.innerHTML = `<h3>${t('away.title')}</h3><p class="away-when">${fmt('away.when', { t: when })}</p><div class="away-list">${rows.join('')}</div>${a && a.awaySec > a.simSec ? `<p class="away-cap">${t('away.cap')}</p>` : ''}<button type="button" class="away-ok" data-x="1">${t('away.ok')}</button>`;
    } else if (p === 'travel') {
      const loc = getLocale();
      const here = nearestSignpost(game.state, 6);
      const open = new Set(game.state.discovered ?? ['camp']);
      const me = game.state.player.position;
      const rows = signposts(game.state)
        .filter((s) => s.id !== here?.id)
        .map((s) => {
          const name = loc === 'ru' ? s.name.ru : s.name.en;
          const m = Math.round(Math.hypot(s.x - me.x, s.z - me.z));
          return open.has(s.id)
            ? `<button type="button" class="travel-row" data-travel="${s.id}"><b>📍 ${name}</b><span>${m} ${t('unit.m')}</span><i>${t('travel.go')}</i></button>`
            : `<div class="travel-row locked"><b>🔒 ???</b><span>${t('travel.locked')}</span></div>`;
        })
        .join('');
      panelEl.innerHTML = `<h3>${t('panel.travel')}</h3><div class="travel-list">${rows}</div><button type="button" data-x="1">✕</button>`;
      panelEl.querySelectorAll<HTMLElement>('[data-travel]').forEach((b) =>
        b.addEventListener('click', () => game.command({ type: 'travel', to: b.dataset.travel! })),
      );
    } else if (p === 'village') {
      const v = game.state.villages.find((x) => x.id === game.state.selectedVillageId) ?? game.state.villages[0];
      if (!v) {
        panelEl.innerHTML = `<h3>${t('village.title')}</h3><p>${t('village.none')}</p><button type="button" data-x="1">✕</button>`;
      } else {
        const locale = getLocale();
        const name = locale === 'ru' ? v.name.ru : v.name.en;
        const stockBars = (['wood', 'stone', 'fiber', 'food', 'hide', 'tools', 'goods', 'coins'] as const)
          .map((k) => {
            const pct = Math.round((v.stock[k] / Math.max(1, v.stockCap)) * 100);
            // ==== GROK:vStockIco begin ====
            return `<div class="v-stock"><em class="v-stock-ico" aria-hidden="true">${itemIco(k) || '·'}</em><span data-vk="${k}">${k}</span><i style="width:${Math.min(100, pct)}%"></i><b>${Math.round(v.stock[k])}</b></div>`;
            // ==== GROK:vStockIco end ====
          })
          .join('');
        const proj = v.project
          ? (() => {
              const b = v.buildings.find((x) => x.id === v.project!.buildingId);
              const miss = Object.entries(v.project!.need)
                .map(([k, need]) => {
                  const have = v.project!.delivered[k as keyof typeof v.project.delivered] ?? 0;
                  const n = (need as number) - have;
                  return n > 0 ? `${k}:${n}` : null;
                })
                .filter(Boolean)
                .join(' ');
              return `<div class="v-proj"><b>${v.project.type}</b> · ${b?.stage ?? '?'} (${Math.round((b?.progress ?? 0) * 100)}%)<div class="muted">${t('village.need')}: ${miss || '—'}</div></div>`;
            })()
          : `<div class="muted">${t('village.no_project')}</div>`;
        const rel = Object.entries(v.relations)
          .slice(0, 6)
          .map(([id, n]) => `${id}:${Math.round(n)}`)
          .join(' · ');
        const log = v.events
          .slice(-6)
          .reverse()
          .map((e) => `<li>${locale === 'ru' ? e.textRu : e.textEn}</li>`)
          .join('');
        // ==== GROK:vWages begin ====
        const wagesHtml = villageWagesHtml(game.state, v.id);
        // ==== GROK:vWages end ====
        panelEl.innerHTML = `<h3>${name} · ${v.tier}</h3>
          <p>${t('village.pop')} ${v.population.length}/${v.housingCap} · ${t('village.morale')} ${Math.round(v.morale)} · ${t('village.food')} ${v.foodDays.toFixed(1)}d · ${t('village.threat')} ${Math.round(v.threat)}</p>
          <div class="v-stocks">${stockBars}</div>
          ${wagesHtml}
          <h4>${t('village.build')}</h4>${proj}
          <h4>${t('village.relations')}</h4><p class="muted">${rel}</p>
          <h4>${t('village.log')}</h4><ul class="v-log">${log}</ul>
          <div class="row">
            <button type="button" data-vd="wood">${t('village.deliver_wood')}</button>
            <button type="button" data-vg="food">${t('village.gift_food')}</button>
          </div>
          <button type="button" data-x="1">✕</button>`;
        panelEl.querySelector('[data-vd]')?.addEventListener('click', () => {
          game.command({ type: 'villageDeliver', villageId: v.id, key: 'wood', amount: 5 });
          renderPanel();
        });
        panelEl.querySelector('[data-vg]')?.addEventListener('click', () => {
          game.command({ type: 'villageGift', villageId: v.id, key: 'food', amount: 2 });
          renderPanel();
        });
      }
    } else if (p === 'dialog') {
      renderDialogPanel();
    } else if (p === 'craftmap') {
      renderCraftMapPanel(false);
    } else if (p === 'hero') {
      renderHeroPanel();
    } else if (p === 'craft' || p === 'blueprints') {
      craftFirstOpen = p === 'craft'; // ==== LEAD ====
      renderCraftPanel();
    } else if (p === 'build') {
      const me = game.state.player.position;
      const mine = game.state.builds
        .filter((b) => isPlayerBuilt(b) && Math.hypot(b.x - me.x, b.z - me.z) <= 4.5)
        .sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
      const blockInfo = mine ? inspectBlock(mine) : null;
      const targetMat = blockInfo?.nextMaterial;
      const upgrade = mine && targetMat && mine.owner === game.state.activeId && Math.hypot(mine.x-me.x,mine.y-me.y,mine.z-me.z)<=BUILD_UPGRADE_REACH ? quoteBlockUpgrade(mine,targetMat) : null;
      const upgradeCost = upgrade?.ok ? Object.entries(upgrade.cost) : [];
      const affordable = upgrade?.ok && upgradeCost.every(([id,n])=>plainTotal(game.state.inventory,id)>=(n??0));
      const nearHtml = mine
        ? `<div class="build-near" data-uid="${mine.uid}">
            <b>${t('build.near')}: ${mine.id} · ${t('mat.' + mine.mat)}</b>
            <div class="bar hp"><i style="width:${Math.round((hpOf(mine) / maxHp(mine.mat)) * 100)}%"></i></div>
            <small>${t('build.hp')}: ${Math.ceil(hpOf(mine))}/${maxHp(mine.mat)}${mine.locked ? ' 🔒' : ''}</small>
            <div class="row">
              <button data-bn="repair">${t('build.repair')}</button>
              ${upgrade?.ok && targetMat ? `<button data-bn="upgrade" ${affordable?'':'disabled'}>${getLocale()==='ru'?'Улучшить':'Upgrade'} → ${t('mat.'+targetMat)}<small> · ${upgradeCost.map(([id,n])=>`${esc(t('item.'+id))} ×${n}`).join(', ')} · ${Math.ceil(upgrade.hp)}/${upgrade.max} HP</small></button>` : ''}
              ${LOCKABLE.has(mine.id) ? `<button data-bn="lock">${t(mine.locked ? 'build.unlock' : 'build.lock')}</button>` : ''}
              ${OPENABLE.has(mine.id) ? `<button data-bn="toggle">${t('build.open')}</button>` : ''}
              <button data-bn="demolish">${t('build.demolish')}</button>
            </div>
          </div>`
        : `<small class="hint">${t('build.none_near')}</small>`;
      const wardHtml = game.state.ward.on
        ? `<div class="row"><small>${t('build.territory')}: ${t('build.days_left').replace('{d}', String(Math.ceil(game.state.ward.upkeepDays)))}</small><button data-ba="upkeep">${t('build.upkeep')}</button></div>`
        : '';
      const RB = (ru: string, en: string) => (getLocale() === 'ru' ? ru : en); // ==== LEAD ====
      panelEl.innerHTML = `<h3>${t('panel.build')}</h3>
        <p class="win-hint">${RB('Выберите постройку и материал, затем «Поставить».', 'Pick a piece and a material, then Place.')}</p>
        ${nearHtml}${wardHtml}
        <small class="hint">${t('mat.hint')}</small>
        <details class="pr-sec" data-sec="b-pieces" open><summary>${RB('Что строить', 'What to build')}</summary><div class="row">${BUILDABLES.map((b) => `<button data-b="${b.id}" class="${buildablePic(b.id) ? 'has-pic' : ''}">${buildablePic(b.id, 'bd-pic')}<span>${bldName(b.id)}</span></button>`).join('')}</div></details>
        <details class="pr-sec" data-sec="b-mat" open><summary>${RB('Материал', 'Material')}</summary><div class="row">
          <button data-mat="wood">${t('mat.wood')}</button>
          <button data-mat="stone">${t('mat.stone')}</button>
          <button data-mat="metal">${t('mat.metal')}</button>
        </div></details>
        <div class="row build-actions">
          <button data-ba="place">${t('build.place')}</button>
          <button data-ba="rotate">${t('build.rotate')}</button>
          <button data-ba="ward">${t('build.ward')}</button>
          <button data-ba="cancel">${t('build.cancel')}</button>
        </div>`;
      panelEl.querySelectorAll('[data-b]').forEach((b) =>
        b.addEventListener('click', () => game.command({ type: 'buildSelect', id: (b as HTMLElement).dataset.b as never })),
      );
      panelEl.querySelectorAll('[data-mat]').forEach((b) =>
        b.addEventListener('click', () => game.command({ type: 'setMat', mat: (b as HTMLElement).dataset.mat as never })),
      );
      panelEl.querySelector('[data-ba="place"]')!.addEventListener('click', () => game.command({ type: 'buildPlace' }));
      panelEl.querySelector('[data-ba="rotate"]')!.addEventListener('click', () => game.command({ type: 'buildRotate' }));
      panelEl.querySelector('[data-ba="cancel"]')!.addEventListener('click', () => {
        game.command({ type: 'buildCancel' });
        game.command({ type: 'openPanel', panel: null });
      });
      panelEl.querySelector('[data-ba="ward"]')!.addEventListener('click', () => game.command({ type: 'toggleWard' }));
      panelEl.querySelector('[data-ba="upkeep"]')?.addEventListener('click', () => {
        game.command({ type: 'payUpkeep' });
        renderPanel();
      });
      panelEl.querySelectorAll('[data-bn]').forEach((b) =>
        b.addEventListener('click', () => {
          const uid = (panelEl.querySelector('.build-near') as HTMLElement).dataset.uid!;
          const act = (b as HTMLElement).dataset.bn;
          const piece = game.state.builds.find((x) => x.uid === uid);
          if (act === 'repair') game.command({ type: 'buildRepair', uid });
          else if (act === 'upgrade' && piece) { const mat = inspectBlock(piece).nextMaterial; if (mat) game.command({type:'buildUpgrade',uid,mat}); }
          else if (act === 'demolish') game.command({ type: 'buildDemolish', uid });
          else if (act === 'toggle') game.command({ type: 'buildToggle', uid });
          else if (act === 'lock') game.command({ type: 'buildLock', uid, on: !piece?.locked });
          renderPanel();
        }),
      );
    } else if (p === 'journal') {
      panelEl.innerHTML = `<h3>${t('menu.journal')}</h3><ul>${game.state.journal.map((k) => `<li>${journalLine(k)}</li>`).join('')}</ul>${museumHtml(game)}<button data-x="1">✕</button>`;
    } else if (p === 'minigames') {
      renderMiniGames(panelEl, game);
    } else if (p === 'album') {
      const loc = getLocale();
      const unlocked = new Set(game.state.album);
      panelEl.innerHTML = `<h3>${t('menu.album')}</h3><div class="grid">${ALBUM_CARDS.map((c) => {
        const open = unlocked.has(c.id);
        const name = loc === 'ru' ? c.ru : c.en;
        return `<div class="cell ${open ? 'on' : 'locked'}">${open ? name : '?' }<small>${c.tag}</small></div>`;
      }).join('')}</div><button data-x="1">✕</button>`;
    } else if (p === 'report') {
      const canvas = document.querySelector('#game-canvas') as HTMLCanvasElement | null;
      const built = buildReportCode({
        buildSha: typeof __TF_BUILD_SHA__ !== 'undefined' ? __TF_BUILD_SHA__ : 'dev',
        version: typeof __TF_VERSION__ !== 'undefined' ? __TF_VERSION__ : '1.4.0',
        quality: game.state.quality,
        screen: { w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio || 1 },
        state: game.state,
      });
      lastReportCode = built.code;
      panelEl.innerHTML = `<h3>${t('report.title')}</h3>
        <p class="hint">${t('report.hint')}</p>
        <div class="row">
          <button data-r="copy">${t('report.copy')}</button>
          <button data-r="log">${t('report.copy_log')}</button>
          <button data-r="shot">${t('report.save_shot')}</button>
          <button data-r="studio">📨 ${getLocale() === 'ru' ? 'Отправить в студию' : 'Send to the studio'}</button><!-- ==== LIVEOPS ==== QA-INBOX-2 -->
          <button data-x="1">✕</button>
        </div>
        <textarea class="report-code" readonly rows="4">${built.code}</textarea>
        <p class="meta">${built.bytes} B · ${typeof __TF_BUILD_SHA__ !== 'undefined' ? __TF_BUILD_SHA__ : 'dev'}</p>`;
      // ==== LIVEOPS begin ==== QA-INBOX-2: one inbox — close this panel, open the QA window (its «Send to the studio», consent, child gate)
      panelEl.querySelector('[data-r="studio"]')!.addEventListener('click', () => {
        game.command({ type: 'openPanel', panel: null });
        window.setTimeout(() => (document.getElementById('qaBtn') as HTMLButtonElement | null)?.click(), 60);
      });
      // ==== LIVEOPS end ====
      panelEl.querySelector('[data-r="copy"]')!.addEventListener('click', async () => {
        const ok = await copyText(lastReportCode);
        toastEl.hidden = false;
        toastEl.textContent = ok ? t('report.copied') : lastReportCode.slice(0, 40);
        window.setTimeout(() => {
          toastEl.hidden = true;
        }, 1600);
      });
      panelEl.querySelector('[data-r="log"]')!.addEventListener('click', async () => {
        await copyText(getErrorLogText() || '(empty)');
        toastEl.hidden = false;
        toastEl.textContent = t('report.copied');
        window.setTimeout(() => {
          toastEl.hidden = true;
        }, 1600);
      });
      panelEl.querySelector('[data-r="shot"]')!.addEventListener('click', async () => {
        if (!canvas) return;
        const shot = await captureCanvasShot(canvas);
        if (shot) downloadBlob(shot.blob, `trail-frontier-${Date.now()}.jpg`);
      });
    } else if (p === 'whatsnew') {
      const loc = getLocale();
      const entries = (changelog as { entries: { v: string; date: string; ru: string[]; en: string[] }[] }).entries;
      panelEl.innerHTML = `<h3>${t('menu.whatsnew')} · ${typeof __TF_VERSION__ !== 'undefined' ? __TF_VERSION__ : '1.4.0'}</h3>
        ${entries
          .map((e) => {
            const lines = loc === 'ru' ? e.ru : e.en;
            return `<div class="wn"><b>${e.v}</b> <small>${e.date}</small><ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul></div>`;
          })
          .join('')}<button data-x="1">✕</button>`;
    } else if (p === 'chat') {
      const loc = getLocale();
      const phrases = listPhrases(loc);
      const emoji = listEmoji();
      const nicks = listNicknames(loc);
      // G172: World / Party tabs
      const tab = (panelEl.dataset.chatTab === 'party' ? 'party' : 'world') as 'world' | 'party';
      const lines = filterChatLog(game.state.chatLog, tab).slice(-12);
      const ru = loc === 'ru';
      panelEl.dataset.chatTab = tab;
      panelEl.innerHTML = `<h3>${t('menu.chat')}</h3>
        <div class="chat-tabs row" role="tablist">
          <button type="button" role="tab" data-chat-tab="world" aria-selected="${tab === 'world'}" class="${tab === 'world' ? 'on' : ''}">${chatTabLabel('world', ru)}</button>
          <button type="button" role="tab" data-chat-tab="party" aria-selected="${tab === 'party'}" class="${tab === 'party' ? 'on' : ''}">${chatTabLabel('party', ru)}</button>
        </div>
        <label>${t('menu.nick') || 'Nick'}
          <select id="nick">${nicks.map((n) => `<option ${n === game.state.nickname ? 'selected' : ''}>${n}</option>`).join('')}</select>
        </label>
        <div class="chat-log">${lines.map((m) => `<div><b>${m.from}</b>: ${m.text}</div>`).join('') || `<p class="hint">${ru ? 'Пока тихо в этом канале' : 'Quiet on this channel'}</p>`}</div>
        <div class="row phrases">${phrases.map((ph) => `<button data-ph="${ph}">${ph}</button>`).join('')}</div>
        <div class="row emoji">${emoji.map((em) => `<button data-ph="${em}">${em}</button>`).join('')}</div>
        <button data-x="1">✕</button>`;
      panelEl.querySelector('#nick')!.addEventListener('change', (e) => {
        game.command({ type: 'setNickname', name: (e.target as HTMLSelectElement).value });
      });
      panelEl.querySelectorAll('[data-chat-tab]').forEach((b) =>
        b.addEventListener('click', () => {
          panelEl.dataset.chatTab = (b as HTMLElement).dataset.chatTab === 'party' ? 'party' : 'world';
          renderPanel();
        }),
      );
      panelEl.querySelectorAll('[data-ph]').forEach((b) =>
        b.addEventListener('click', () => {
          const text = (b as HTMLElement).dataset.ph!;
          game.command({ type: 'chatSend', text, ch: tab });
          const key = phraseKey(text, getLocale() === 'en' ? 'en' : 'ru');
          if (key && net?.room) net.say(key);
          renderPanel();
        }),
      );
    } else if (p === 'parental') {
      const par = game.state.parental;
      const R = (ru: string, en: string) => (getLocale() === 'ru' ? ru : en);
      // ==== LEAD ==== S-79d10da: 19 controls on one page -> four labelled folds (Profile and PIN open, the rest closed), RU / EN labels
      const sec = (key: string, title: string, body: string, open = false) => `<details class="pr-sec" data-sec="${key}"${open ? ' open' : ''}><summary>${title}</summary>${body}</details>`;
      panelEl.innerHTML = `<h3>${t('menu.parental')}</h3>
        ${sec('who', R('Профиль и PIN', 'Profile and PIN'), `        <label class="row">${t('menu.profile') || 'Profile'}
          <select id="prof"><option value="child">child</option><option value="adult">adult</option></select>
        </label>
        <label class="row">PIN <input id="pin" type="password" inputmode="numeric" maxlength="6" placeholder="****"/></label>
        <div class="row">
          <button data-p="setpin">${R('Задать PIN', 'Set PIN')}</button>
          <button data-p="unlock">${R('Открыть', 'Unlock')}</button>
        </div>
`, true)}
        ${sec('time', R('Время игры', 'Play time'), `        <label class="row">${R('Перерыв, мин', 'Break min')} <input id="brk" type="number" min="15" max="120" value="${par.breakMinutes}"/></label>
        <label class="row">${R('Тихие часы', 'Quiet')} <input id="q0" type="number" min="0" max="23" value="${par.quietStartHour}"/>–
          <input id="q1" type="number" min="0" max="23" value="${par.quietEndHour}"/></label>
`)}
        ${sec('coop', R('Играем вместе', 'Playing together'), `        <label class="row">${R('Кто играет', 'Co-op seat')}
          <select id="seat"><option value="parent">parent</option><option value="child">child</option></select>
        </label>
        <div class="row">
          <button data-p="goal">${R('Помощь: цель', 'Helper: goal')}</button>
          <button data-p="gift">${R('Помощь: подарок', 'Helper: gift')}</button>
          <button data-p="ack">${R('Принять перерыв', 'Ack break')}</button>
          <button data-p="hints">${t('parent.reset_hints')}</button><!-- ==== COMBAT ==== S-bec0ae1 show the one-time fight hints again -->
        </div>
        <p class="hint">${R('Входящие', 'Inbox')}: ${game.state.coop.helperInbox.map((h) => h.kind + ':' + h.payload).join(', ') || '—'}</p>
`)}
        ${sec('a11y', R('Доступность', 'Accessibility'), `        <div class="a11y-block">
          <label><input type="checkbox" id="a-contrast" ${game.state.a11y.contrast ? 'checked' : ''}/> ${R('контраст', 'contrast')}</label>
          <label><input type="checkbox" id="a-onehand" ${game.state.a11y.oneHand ? 'checked' : ''}/> ${R('одной рукой', 'one-hand')}</label>
          <label><input type="checkbox" id="a-cb" ${game.state.a11y.colorblind ? 'checked' : ''}/> ${R('для дальтоников', 'colorblind')}</label>
          <label><input type="checkbox" id="a-vib" ${game.state.a11y.vibrate ? 'checked' : ''}/> ${R('вибрация', 'vibrate')}</label>
          <!-- ==== GROK:calmFx begin ==== -->
          <label><input type="checkbox" id="a-calm" ${calmEffectsOn() ? 'checked' : ''}/> ${t('a11y.calm')}</label>
          <!-- ==== GROK:calmFx end ==== -->
          <label>${R('текст', 'text')} <input id="a-scale" type="range" min="85" max="140" value="${Math.round(game.state.a11y.textScale * 100)}"/></label>
        </div>
`)}
        <button data-x="1">✕</button>`;
      (panelEl.querySelector('#prof') as HTMLSelectElement).value = par.profile;
      (panelEl.querySelector('#seat') as HTMLSelectElement).value = game.state.coop.seat;
      panelEl.querySelector('#prof')!.addEventListener('change', (e) => {
        game.command({ type: 'setProfile', profile: (e.target as HTMLSelectElement).value as 'child' | 'adult' });
      });
      panelEl.querySelector('#seat')!.addEventListener('change', (e) => {
        game.command({ type: 'coopSeat', seat: (e.target as HTMLSelectElement).value as 'parent' | 'child' });
      });
      panelEl.querySelector('[data-p="setpin"]')!.addEventListener('click', () => {
        game.command({ type: 'setPin', pin: (panelEl.querySelector('#pin') as HTMLInputElement).value });
      });
      panelEl.querySelector('[data-p="unlock"]')!.addEventListener('click', () => {
        game.command({
          type: 'unlockPin',
          pin: (panelEl.querySelector('#pin') as HTMLInputElement).value,
          action: 'settings',
        });
      });
      panelEl.querySelector('#brk')!.addEventListener('change', (e) => {
        game.command({ type: 'setBreakMinutes', minutes: Number((e.target as HTMLInputElement).value) });
      });
      const applyQuiet = () => {
        game.command({
          type: 'setQuietHours',
          start: Number((panelEl.querySelector('#q0') as HTMLInputElement).value),
          end: Number((panelEl.querySelector('#q1') as HTMLInputElement).value),
        });
      };
      panelEl.querySelector('#q0')!.addEventListener('change', applyQuiet);
      panelEl.querySelector('#q1')!.addEventListener('change', applyQuiet);
      panelEl.querySelector('[data-p="goal"]')!.addEventListener('click', () => {
        game.command({ type: 'helperSend', kind: 'goal', payload: locHint('gather wood') });
      });
      panelEl.querySelector('[data-p="gift"]')!.addEventListener('click', () => {
        game.command({ type: 'helperSend', kind: 'gift', payload: 'fiber' });
      });
      panelEl.querySelector('[data-p="ack"]')!.addEventListener('click', () => game.command({ type: 'ackBreak' }));
      panelEl.querySelector('[data-p="hints"]')?.addEventListener('click', () => pushToast(t('parent.hints_reset').replace('{n}', String(resetCombatHints())))); // ==== COMBAT ==== S-bec0ae1
      panelEl.querySelector('#a-contrast')!.addEventListener('change', (e) => {
        game.command({ type: 'setA11y', key: 'contrast', value: (e.target as HTMLInputElement).checked });
      });
      panelEl.querySelector('#a-onehand')!.addEventListener('change', (e) => {
        game.command({ type: 'setA11y', key: 'oneHand', value: (e.target as HTMLInputElement).checked });
      });
      panelEl.querySelector('#a-cb')!.addEventListener('change', (e) => {
        game.command({ type: 'setA11y', key: 'colorblind', value: (e.target as HTMLInputElement).checked });
      });
      panelEl.querySelector('#a-vib')!.addEventListener('change', (e) => {
        game.command({ type: 'setA11y', key: 'vibrate', value: (e.target as HTMLInputElement).checked });
      });
      // ==== GROK:calmFx begin ====
      panelEl.querySelector('#a-calm')!.addEventListener('change', (e) => {
        setCalmEffects((e.target as HTMLInputElement).checked);
      });
      // ==== GROK:calmFx end ====
      panelEl.querySelector('#a-scale')!.addEventListener('input', (e) => {
        game.command({ type: 'setA11y', key: 'textScale', value: Number((e.target as HTMLInputElement).value) / 100 });
      });
    } else if (p === 'photo') {
      void (async () => {
        const photos = await listPhotos();
        panelEl.innerHTML = `<h3>${t('menu.photo')}</h3>
          <div class="row">${PHOTO_FRAMES.map((f) => `<button data-fr="${f}" class="${f === photoFrame ? 'on' : ''}">${f}</button>`).join('')}</div>
          <div class="row">${PHOTO_STICKERS.map((s) => `<button data-st="${s}">${s}</button>`).join('')}</div>
          <p class="hint">Stickers: ${photoStickers.join(' ') || '—'}</p>
          <div class="row"><button data-ph="snap">📷 Snap</button><button data-x="1">✕</button></div>
          <div class="grid photo-grid">${photos
            .slice(-8)
            .map((ph) => `<div class="cell"><img alt="" src="${ph.dataUrl}"/><small>${ph.frame}</small></div>`)
            .join('')}</div>`;
        panelEl.querySelectorAll('[data-fr]').forEach((b) =>
          b.addEventListener('click', () => {
            photoFrame = (b as HTMLElement).dataset.fr as (typeof PHOTO_FRAMES)[number];
            renderPanel();
          }),
        );
        panelEl.querySelectorAll('[data-st]').forEach((b) =>
          b.addEventListener('click', () => {
            const s = (b as HTMLElement).dataset.st!;
            if (!photoStickers.includes(s)) photoStickers = [...photoStickers, s].slice(-4);
            renderPanel();
          }),
        );
        panelEl.querySelector('[data-ph="snap"]')!.addEventListener('click', async () => {
          game.command({ type: 'snapAnimal' });
          const canvas = document.querySelector('#game-canvas') as HTMLCanvasElement | null;
          if (!canvas) return;
          const shot = await captureCanvasShot(canvas, 640);
          if (!shot) return;
          await addPhoto({ frame: photoFrame, stickers: photoStickers, dataUrl: shot.dataUrl });
          if (game.state.a11y.vibrate && navigator.vibrate) navigator.vibrate(12);
          renderPanel();
        });
        panelEl.querySelector('[data-x]')?.addEventListener('click', () => game.command({ type: 'openPanel', panel: null }));
      })();
      return;
    } else if (p === 'together') {
      const n = net;
      const room = n?.room ?? null;
      const err = n?.lastError ? t('together.err.' + n.lastError) : '';
      const me = game.state.parental.profile === 'child' ? 'child' : 'adult';
      const joining = n?.joiningCode;
      const statusLine =
        n && joining && n.status !== 'offline'
          ? `<p class="tg-status">${t('together.joining')} <b>${joining}</b>…</p>`
          : n && n.showOfflineBanner
            ? `<p class="tg-status">${n.status === 'connecting' ? t('together.connecting') : t('together.no_link')}</p>`
            : '';
      const mark = (m: NetMember) =>
        `<i class="presence-tri lg ${m.online ? 'online' : 'offline'}"></i>`;
      if (!room) {
        panelEl.innerHTML = `<h3>${t('together.title')}</h3>
          <p class="tg-hint">${t('together.hint')}</p>
          ${statusLine}${err ? `<p class="tg-err">${err}</p>` : ''}
          <button type="button" class="tg-big" data-tg="family">${t('together.create_family')}</button>
          <button type="button" class="tg-big" data-tg="hardcore" ${me === 'adult' ? '' : 'disabled'}>${t('together.create_hardcore')}</button>
          <h4>${t('together.join')}</h4>
          <div class="tg-join"><input id="tgCode" class="tg-code" maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="${t('together.code_ph')}"/>
          <button type="button" class="tg-big" data-tg="join">${t('together.enter')}</button></div>
          <button type="button" data-x="1">✕</button>`;
        panelEl.querySelector<HTMLInputElement>('#tgCode')!.addEventListener('input', (e) => {
          const el = e.target as HTMLInputElement;
          el.value = el.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
        });
        panelEl.querySelectorAll<HTMLElement>('[data-tg]').forEach((b) =>
          b.addEventListener('click', () => {
            const kind = b.dataset.tg;
            if (kind === 'family' || kind === 'hardcore') n?.createRoom(kind);
            else if (kind === 'join') n?.joinRoom(panelEl.querySelector<HTMLInputElement>('#tgCode')!.value);
            renderPanel();
          }),
        );
      } else {
        const members = room.members
          .map((m) => {
            const mine = m.id === n!.playerId;
            return `<li class="tg-member">${mark(m)}<b>${m.name}</b><small>${t('together.char.' + m.char)} · ${m.online ? t('together.on') : t('together.off')}${mine ? ' · ' + t('together.you') : ''}</small></li>`;
          })
          .join('');
        const meNow = room.members.find((m) => m.id === n!.playerId);
        const canClaim =
          room.mode === 'family' &&
          room.companions?.jacqueline?.controller === 'ai' &&
          !!meNow &&
          (room.host !== n!.playerId || meNow.char === 'jacqueline');
        // ==== GROK:loadFailed begin ====
        const loadFailBanner = room.loadFailed
          ? `<p class="tg-err" id="tf-room-load-failed" data-load-failed="1">${t('together.load_failed')}</p>`
          : '';
        // ==== GROK:loadFailed end ====
        panelEl.innerHTML = `<h3>${t('together.title')}</h3>
          ${statusLine}
          ${loadFailBanner}
          <p class="tg-label">${t('together.your_code')}</p>
          <div class="tg-codebig" id="tgCodeBig">${room.code}</div>
          <button type="button" class="tg-big tg-share" data-tg="share">${t('together.share')}</button>
          ${canClaim ? `<button type="button" class="tg-big" data-tg="claim">${t('together.claim_jacqueline')}</button>` : ''}
          <button type="button" class="tg-big" data-tg="copy">${t('together.copy')}</button>
          ${err ? `<p class="tg-err">${err}</p>` : ''}
          <p class="tg-label">${room.mode === 'hardcore' ? t('together.mode_hardcore') : t('together.mode_family')}</p>
          <h4>${t('together.members')}</h4>
          <ul class="tg-members">${members}</ul>
          <button type="button" class="tg-big" data-tg="leave">${t('together.leave')}</button>
          <button type="button" data-x="1">✕</button>`;
        const copyText = (btn: HTMLElement, text: string) => {
          const done = () => {
            btn.textContent = t('together.copied');
          };
          if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, done);
          else done();
        };
        panelEl.querySelector('[data-tg="copy"]')!.addEventListener('click', (e) => copyText(e.currentTarget as HTMLElement, room.code));
        panelEl.querySelector('[data-tg="share"]')!.addEventListener('click', (e) => {
          const btn = e.currentTarget as HTMLElement;
          const url = roomLink(location, room.code);
          const text = t('together.share_text').replace('{code}', room.code);
          if (typeof navigator.share === 'function') {
            navigator.share({ title: t('together.title'), text, url }).catch((er: unknown) => {
              if ((er as Error)?.name !== 'AbortError') copyText(btn, url);
            });
          } else copyText(btn, url);
        });
        panelEl.querySelector('[data-tg="claim"]')?.addEventListener('click', () => n?.claimJacqueline());
        panelEl.querySelector('[data-tg="leave"]')!.addEventListener('click', () => {
          n?.leaveRoom();
          renderPanel();
        });
      }
    } else if (p === 'market' || p === 'exchange') {
      const keep = panelEl.querySelector('.pn-scroll')?.scrollTop ?? 0;
      panelEl.innerHTML = p === 'market' ? marketHtml(game) : exchangeHtml(game);
      (p === 'market' ? bindMarket : bindExchange)(panelEl, game, () => {
        e1Sig = '';
      });
      e1Keep = keep;
    } else if (p === 'cart') {
      const c = game.state.cart;
      const goods = ['wood', 'stone', 'fiber', 'hide', 'meat', 'scrap'] as const;
      const pos = game.state.player.position;
      const near = !!c && Math.hypot(c.x - pos.x, c.z - pos.z) <= CART_REACH;
      const trader = game.state.npcs.find((n) => n.role === 'trader' && Math.hypot(n.x - pos.x, n.z - pos.z) < 8);
      const wish = trader ? traderWish(trader.id, Math.floor(game.state.simTime / DAY_SEC)) : null;
      const rows = goods
        .map((g) => {
          const inBag = game.state.inventory.find((i) => i.id === g)?.qty ?? 0;
          const inCart = c?.cargo?.[g] ?? 0;
          return `<div class="cart-row"><span>${ico(ITEMS[g]?.icon ?? '')} ${t('cart.item.' + g)}</span><small>${t('cart.bag')} ${inBag} · ${t('cart.cart')} ${inCart}</small>
            <button type="button" data-cl="${g}" ${near && inBag > 0 ? '' : 'disabled'}>→ ${t('cart.load')}</button>
            <button type="button" data-cu="${g}" ${near && inCart > 0 ? '' : 'disabled'}>← ${t('cart.unload')}</button>
            ${(() => {
              // ==== GROK:traderMeter begin ====
              if (!trader) return '';
              const pct = Math.round(traderPriceMul(game.state, g) * 100);
              const sat = traderSat(game.state, g);
              const recMin = sat > 0.5 ? Math.max(1, Math.ceil((TRADER_RECOVER_SEC * Math.log(sat / 0.5)) / 60)) : 0;
              const rec = recMin > 0 ? ` · ~${recMin} ${getLocale() === 'ru' ? 'мин' : 'min'}` : '';
              return `<button type="button" data-st="${g}" data-mul="${pct}" data-rec="${recMin || ''}" ${inBag > 0 ? '' : 'disabled'}>${g === wish ? '★ ' : ''}${t('cart.sell')} · ${pct}%${rec}</button>`;
              // ==== GROK:traderMeter end ====
            })()}
          </div>`;
        })
        .join('');
      panelEl.innerHTML = `<h3>${t('cart.title')}</h3>
        <p class="hint">${c ? fmt('cart.load_info', { n: cargoCount(c), max: CART_CAPACITY }) + (c.hitchedHorseId ? ' · ' + t('cart.caravan') : '') : t('cart.none')}</p>
        ${c && !near ? `<p class="hint">${t('toast.cart_far')}</p>` : ''}
        ${(() => { const ci = caravanInfo(game.state); return ci.hauling ? `<p class="hint" data-caravan="${Math.round(ci.mul * 100)}">${fmt('cart.caravan_speed', { pct: Math.round(ci.mul * 100), wx: t('cart.wx_' + ci.weather) })}${ci.mud ? ' · ' + t('cart.mud') : ''}</p>` : ''; })()} <!-- ==== LEAD ==== G-8a -->
        ${trader && wish ? `<p class="hint">${fmt('cart.wish', { item: t('cart.item.' + wish) })}</p>` : `<p class="hint">${t('cart.no_trader')}</p>`}
        <div class="cart-list">${rows}</div>
        <button type="button" data-x="1">✕</button>`;
      const act = (attr: string, type: 'cartLoad' | 'cartUnload' | 'sellToTrader') =>
        panelEl.querySelectorAll<HTMLElement>(`[${attr}]`).forEach((b) =>
          b.addEventListener('click', () => {
            game.command({ type, item: b.getAttribute(attr)!, qty: 10 });
            renderPanel();
          }),
        );
      act('data-cl', 'cartLoad');
      act('data-cu', 'cartUnload');
      act('data-st', 'sellToTrader');
    } else if (p === 'skills') {
      const me = game.state.player.id;
      const mine = ranksOf(game.state, me);
      const free = skillPointsFree(game.state, me);
      const fx = skillEffects(game.state);
      const ico: Record<string, string> = {
        builder: gi('skill_builder') || '🔨',
        tracker: gi('skill_survival') || '🧭',
        trader: gi('skill_trader') || '🪙',
        farmer: gi('skill_farmer') || '🌾',
      };
      const cards = SKILL_BRANCHES.map((b) => {
        const r = mine[b];
        const pips = Array.from({ length: SKILL_MAX_RANK }, (_, i) => `<i class="${i < r ? 'on' : ''}"></i>`).join('');
        const can = free > 0 && r < SKILL_MAX_RANK;
        return `<div class="skill-card" data-branch="${b}"><span class="skill-ico">${ico[b]}</span><div class="skill-txt"><b>${t('skills.branch.' + b)}</b><small>${t('skills.desc.' + b)}</small><div class="skill-pips">${pips}</div></div><button type="button" class="skill-plus" data-skill="${b}" ${can ? '' : 'disabled'}>${r >= SKILL_MAX_RANK ? t('skills.max') : '+'}</button></div>`;
      }).join('');
      const pc = (n: number) => Math.round(n * 100);
      const fam = [
        fx.price > 0 ? fmt('skills.fam.price', { n: pc(fx.price) }) : '',
        fx.project > 0 ? fmt('skills.fam.project', { n: pc(fx.project) }) : '',
        fx.farmCut > 0 ? fmt('skills.fam.farm', { n: pc(fx.farmCut) }) : '',
        fx.bagSlots > 0 ? fmt('skills.fam.bag', { n: fx.bagSlots }) : t('skills.fam.bag_hint'),
      ].filter(Boolean);
      panelEl.innerHTML = `<h3>${t('skills.title')}: ${t('char.' + (me === 'jacqueline' ? 'jacqueline' : 'hero'))}</h3>
        <p class="skill-points">${fmt('skills.points', { n: free })}</p>
        <div class="skill-list">${cards}</div>
        <div class="skill-family"><b>${t('skills.family')}</b>${fam.map((f) => `<span>${f}</span>`).join('')}</div>
        <button type="button" class="skill-reset" data-reset="1">${t('skills.reset')}</button>
        <button type="button" data-x="1">✕</button>`;
      panelEl.querySelector('.skill-list')?.insertAdjacentHTML('afterend', professionsHtml(game.state)); // ==== ITEMS ==== I8 professions
      panelEl.querySelector('.skill-list')?.insertAdjacentHTML('afterend', craftJournalHtml(game.state)); // ==== LEAD ==== CRAFT-2 §6.2 journal
      panelEl.querySelectorAll<HTMLElement>('[data-skill]').forEach((b) =>
        b.addEventListener('click', () => {
          game.command({ type: 'spendSkill', branch: b.dataset.skill as 'builder' });
          renderPanel();
        }),
      );
      panelEl.querySelector('[data-reset]')?.addEventListener('click', () => {
        game.command({ type: 'resetSkills' });
        renderPanel();
      });
    } else if (p === 'science') {
      const loc = getLocale();
      const nodes = (scienceJson as { nodes: { id: string; ru: string; en: string }[] }).nodes;
      panelEl.innerHTML = `<h3>${t('menu.science')}</h3>
        ${nodes
          .map((n) => {
            const on = game.state.scienceUnlocked.includes(n.id);
            return `<button data-sci="${n.id}" class="${on ? 'on' : ''}">${loc === 'ru' ? n.ru : n.en}${on ? ' ✓' : ''}</button>`;
          })
          .join('')}<button data-x="1">✕</button>`;
      panelEl.querySelectorAll('[data-sci]').forEach((b) =>
        b.addEventListener('click', () => game.command({ type: 'scienceUnlock', nodeId: (b as HTMLElement).dataset.sci! })),
      );
    }
    panelEl.querySelector('[data-x]')?.addEventListener('click', () => game.command({ type: 'openPanel', panel: null }));
  }

  function locHint(en: string) {
    return getLocale() === 'ru' ? t('hint.gather_wood') : en;
  }

  let lastHotbarSig = '';
  let invPick: number | null = null;
  function renderHotbar(force = false) {
    const sig = `${game.state.hotbar.join(',')}|${game.state.hotbarIndex}|${offeredHere(game.state, 'crossbow')}`; // ==== COMBAT ==== K15 re-render on a mode change
    if (!force && sig === lastHotbarSig) return;
    lastHotbarSig = sig;
    // G169: atlas icons (itemIco / grade frame), never raw emoji in the hotbar
    hotbarEl.innerHTML = game.state.hotbar
      .map((id, i) => {
        const on = i === game.state.hotbarIndex ? 'on' : '';
        const q = id ? game.state.inventory.find((s) => s.id === id) : null;
        return `<button type="button" class="hb ${on}" data-h="${i}">${hotbarIconHtml(offeredHere(game.state, id) ? id : null, q)}<i>${i + 1}</i></button>`; // ==== COMBAT ==== K15 a crossbow is not shown in a gentle world
      })
      .join('');
    hotbarEl.querySelectorAll('[data-h]').forEach((b) => {
      const el = b as HTMLButtonElement;
      const pick = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
        const slot = Number(el.dataset.h);
        game.command({ type: 'hotbar', slot });
        lastHotbarSig = ''; // force highlight refresh next frame
      };
      el.addEventListener('pointerdown', pick);
      el.addEventListener('click', pick);
    });
  }

  let lastSignpost = '';
  function renderNative() {
    // E0: no popup menu — only world "Talk" prompt; DOM built once per key
    if (tutVisible) {
      nativeBar.hidden = true;
      if (nativePromptKey) {
        nativePromptKey = '';
        worldPrompt.hidden = true;
      }
      return;
    }
    if (game.state.dialog || game.state.panel === 'dialog') {
      nativeBar.hidden = true;
      return;
    }
    const n = talkableNative(game);
    const key = n ? `talk:${n.id}` : '';
    if (key === nativePromptKey) {
      if (n) {
        const pos = worldToHud(n.x, n.y + 2.05, n.z, game);
        if (pos.onScreen) {
          worldPrompt.hidden = false;
          worldPrompt.style.left = `${pos.left}px`;
          worldPrompt.style.top = `${liftPrompt(pos.top, pos.left, window.innerWidth, window.innerHeight, seenBoom())}px`;
        } else worldPrompt.hidden = true;
      }
      return;
    }
    nativePromptKey = key;
    nativeBar.hidden = true;
    if (!n) {
      if (!game.state.nearResourceId) worldPrompt.hidden = true;
      return;
    }
    const pos = worldToHud(n.x, n.y + 2.05, n.z, game);
    if (pos.onScreen) {
      worldPrompt.hidden = false;
      worldPrompt.style.left = `${pos.left}px`;
      worldPrompt.style.top = `${liftPrompt(pos.top, pos.left, window.innerWidth, window.innerHeight, seenBoom())}px`;
      worldPrompt.innerHTML = `<span class="wp-ico">${gi('talk')}</span><span class="wp-hold">${t('dialog.talk')}</span>`;
    } else {
      worldPrompt.hidden = true;
    }
  }

  function renderGather() {
    const id = game.state.nearResourceId;
    // Prefer gather prompt when a matching tool is out (natives stay in nativeBar)
    if (!id) {
      gatherBar.hidden = true;
      worldPrompt.hidden = true;
      return;
    }
    const n = game.state.resources.find((x) => x.id === id);
    if (!n || n.hp <= 0) {
      gatherBar.hidden = true;
      worldPrompt.hidden = true;
      return;
    }
    gatherBar.hidden = false;
    const done = 1 - n.hp / n.maxHp;
    const pct = Math.round(done * 100);
    const tool = game.state.hotbar[game.state.hotbarIndex];
    const toolIco = gi(tool === 'pick' || tool === 'axe' || tool === 'sickle' ? tool : 'fist');
    // No hold-label here — it overlapped the thought cloud; ring+icon stay on the node
    const broken = toolBroken(game.state, tool); // ==== LEAD ==== S-98c591f / S-aedfecc: a broken tool turns the card into a repair button
    const gHtml = `
      <div class="gather-card${broken ? ' gather-fix' : ''}"${broken ? ` role="button" data-items-repair="${esc(repairKeyFor(game.state, tool!))}"` : ''}>
        <b>${broken ? `🔧 ${esc(t(game.state.familyMode ? 'gather.broken_family' : 'gather.broken').replace('{tool}', t('item.' + tool)))}` : `${toolIco} ${esc(t('gather.' + n.kind))}`}</b>
        <div class="gather-hp"><i style="width:${pct}%"></i></div>
      </div>`;
    if (gatherBar.dataset.h !== gHtml) { gatherBar.dataset.h = gHtml; gatherBar.innerHTML = gHtml; } // ==== LEAD ==== same card is not rebuilt every frame (a tap needs a stable target)
    // World prompt above target (hold text only when clear of combat cluster)
    const pos = worldToHud(n.x, n.y + 1.4, n.z, game);
    if (pos.onScreen) {
      worldPrompt.hidden = false;
      worldPrompt.style.left = `${pos.left}px`;
      worldPrompt.style.top = `${liftPrompt(pos.top, pos.left, window.innerWidth, window.innerHeight, seenBoom())}px`;
      const circ = 2 * Math.PI * 18;
      const off = circ * (1 - done);
      const nearCombat = pos.left > window.innerWidth - 220 && pos.top > window.innerHeight - 220;
      const hold = nearCombat ? '' : `<span class="wp-hold">${t('gather.hold')}</span>`;
      worldPrompt.innerHTML = `<span class="wp-ico">${toolIco}</span>${hold}
        <svg class="wp-ring" viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" style="stroke-dasharray:${circ};stroke-dashoffset:${off}"/></svg>`;
      markGatherRing(worldPrompt, broken, !!game.state.familyMode, t('items.broken')); // ==== WORLD ==== S-8d5ca8e grey ring + 🔧 with a broken tool
    } else {
      worldPrompt.hidden = true;
    }
  }

  function drawMinimap(g: Game) {
    const ctx = minimapCtx;
    const w = minimap.width;
    const h = minimap.height;
    const cx = w / 2;
    const cy = h / 2;
    const range = 180; // world metres shown — farther so map isn't "only near feet"
    const scale = (w * 0.46) / range;
    const px = g.state.player.position.x;
    const pz = g.state.player.position.z;
    const yaw = g.state.player.yaw;

    const toMap = (x: number, z: number) => {
      const dx = x - px;
      const dz = z - pz;
      // Heading-up map (Claude fix): forward = (sin yaw, cos yaw), screen-right = (−cos yaw, sin yaw)
      // — same basis as shared/math.ts. The old rotation used the wrong sign and pointed things sideways/mirrored.
      const rx = -dx * Math.cos(yaw) + dz * Math.sin(yaw);
      const rz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
      return { x: cx + rx * scale, y: cy - rz * scale };
    };

    ctx.clearRect(0, 0, w, h);
    // disc background
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.48, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#1a2a1c';
    ctx.fillRect(0, 0, w, h);

    // soft grid
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let i = -4; i <= 4; i++) {
      const o = i * 22;
      ctx.beginPath();
      ctx.moveTo(0, cy + o);
      ctx.lineTo(w, cy + o);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + o, 0);
      ctx.lineTo(cx + o, h);
      ctx.stroke();
    }

    // lake
    const lake = toMap(g.state.lake.x, g.state.lake.z);
    const lakeR = 92 * scale;
    ctx.fillStyle = 'rgba(42, 120, 150, 0.75)';
    ctx.beginPath();
    ctx.arc(lake.x, lake.y, lakeR, 0, Math.PI * 2);
    ctx.fill();

    // villages / caravans / raids
    for (const v of g.state.villages ?? []) {
      const p = toMap(v.center.x, v.center.z);
      ctx.fillStyle = v.id === g.state.selectedVillageId ? '#e8c56a' : '#9ad0a0';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const c of g.state.caravans ?? []) {
      const p = toMap(c.x, c.z);
      ctx.fillStyle = '#c4a15a';
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    for (const r of g.state.raids ?? []) {
      const p = toMap(r.x, r.z);
      ctx.fillStyle = '#d9544d';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 4);
      ctx.lineTo(p.x + 3.5, p.y + 3);
      ctx.lineTo(p.x - 3.5, p.y + 3);
      ctx.closePath();
      ctx.fill();
    }

    // camp ward ring
    const camp = toMap(g.state.camp.x, g.state.camp.z);
    ctx.strokeStyle = 'rgba(196,161,90,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(camp.x, camp.y, g.state.ward.radius * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#c4a15a';
    ctx.beginPath();
    ctx.arc(camp.x, camp.y, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // resources (denser sample so mid-range grove shows up)
    const res = g.state.resources;
    const step = Math.max(1, Math.floor(res.length / 160));
    for (let i = 0; i < res.length; i += step) {
      const n = res[i];
      if (n.hp <= 0) continue;
      if (Math.hypot(n.x - px, n.z - pz) > range) continue;
      const m = toMap(n.x, n.z);
      ctx.fillStyle =
        n.kind === 'tree' ? '#3a7a38' : n.kind === 'stone' ? '#9a9a96' : n.kind === 'fiber' ? '#6aaa48' : '#8a6a40';
      ctx.fillRect(m.x - 1.2, m.y - 1.2, 2.4, 2.4);
    }

    // animals / birds / crocs
    for (const a of g.state.animals) {
      if (Math.hypot(a.x - px, a.z - pz) > range) continue;
      const m = toMap(a.x, a.z);
      const bird = ['bird', 'ibis', 'heron', 'pelican', 'flamingo', 'peacock'].includes(a.kind);
      const croc = a.kind === 'crocodile' || a.kind === 'alligator';
      const water = a.kind === 'fish' || a.kind === 'manatee';
      ctx.fillStyle = bird ? '#e8e8f0' : croc ? '#2f5a28' : water ? '#3a9aaa' : '#a07840';
      ctx.beginPath();
      ctx.arc(m.x, m.y, bird ? 1.4 : croc ? 2.4 : 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // natives
    for (const n of g.state.npcs) {
      if (Math.hypot(n.x - px, n.z - pz) > range) continue;
      const m = toMap(n.x, n.z);
      ctx.fillStyle = n.hostile ? '#d4543a' : n.hiredT > 0 ? '#7dba6a' : '#d4a060';
      ctx.fillRect(m.x - 1.6, m.y - 1.6, 3.2, 3.2);
    }

    // horses
    for (const h of g.state.horses) {
      if (h.mounted) continue;
      if (Math.hypot(h.x - px, h.z - pz) > range) continue;
      const m = toMap(h.x, h.z);
      ctx.fillStyle = '#6b4a32';
      ctx.beginPath();
      ctx.arc(m.x, m.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    drawMinimapHorse(ctx, g, w, range); // ==== WORLD ==== W54 S-6ac8d5e: the tamed horse on the edge when out of range

    // Adam
    const ad = g.state.companion;
    if (!ad.carried) {
      const m = toMap(ad.x, ad.z);
      ctx.fillStyle = '#f0a050';
      ctx.beginPath();
      ctx.arc(m.x, m.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    // Jacqueline companion / offline marker
    {
      const jac = g.state.companions.jacqueline;
      if (jac.present !== false && !(jac.controller === 'player' && jac.online && g.state.player.id === 'jacqueline')) { // ==== LEAD ==== J1
        const m = toMap(jac.x, jac.z);
        ctx.fillStyle = jac.controller === 'ai' ? '#e8b8d0' : jac.online ? '#3dcf7a' : '#8a9488';
        ctx.beginPath();
        ctx.arc(m.x, m.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // G208/G219: haul destination — marker or rim chevron; near/ready brighten
    const haul = packDestMapPoint(g.state);
    const haulPhase = packDestGuide(g.state)?.phase ?? '';
    minimap.dataset.haulPhase = haulPhase;
    if (haul) {
      const raw = toMap(haul.x, haul.z);
      const edge = clampToMinimapEdge(raw.x, raw.y, cx, cy, w * 0.42);
      const style = packMinimapHaulStyle(haulPhase || null);
      ctx.fillStyle = style.fill;
      ctx.strokeStyle = style.stroke;
      ctx.lineWidth = haulPhase === 'ready' ? 2 : 1.5;
      if (edge.onEdge) {
        const ang = Math.atan2(edge.y - cy, edge.x - cx);
        ctx.beginPath();
        ctx.moveTo(edge.x + Math.cos(ang) * style.tip, edge.y + Math.sin(ang) * style.tip);
        ctx.lineTo(
          edge.x + Math.cos(ang + 2.4) * style.wing,
          edge.y + Math.sin(ang + 2.4) * style.wing,
        );
        ctx.lineTo(
          edge.x + Math.cos(ang - 2.4) * style.wing,
          edge.y + Math.sin(ang - 2.4) * style.wing,
        );
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(edge.x, edge.y, style.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (haulPhase === 'ready') {
          ctx.beginPath();
          ctx.arc(edge.x, edge.y, style.r + 2.5, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    } else {
      minimap.dataset.haulPhase = '';
    }

    // player arrow (always center, facing up)
    ctx.fillStyle = '#eef3ea';
    ctx.strokeStyle = '#c4a15a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 7);
    ctx.lineTo(cx + 5, cy + 5);
    ctx.lineTo(cx, cy + 2);
    ctx.lineTo(cx - 5, cy + 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // outer ring
    ctx.strokeStyle = 'rgba(196,161,90,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.48, 0, Math.PI * 2);
    ctx.stroke();
  }

  let lastPanel: string | null = null;
  let lastDialogSig = '';
  renderMenu();

  function applyA11y(g: Game) {
    const a = g.state.a11y;
    document.documentElement.style.setProperty('--text-scale', String(a.textScale));
    document.documentElement.classList.toggle('a11y-contrast', a.contrast);
    document.documentElement.classList.toggle('a11y-onehand', a.oneHand);
    document.documentElement.classList.toggle('a11y-colorblind', a.colorblind);
    root.classList.toggle('child-seat', g.state.coop.seat === 'child');
  }

  const perfHud = root.querySelector('#perfHud') as HTMLElement;
  const perfEnabled =
    typeof location !== 'undefined' &&
    (new URLSearchParams(location.search).get('perf') === '1' || location.hash.includes('perf=1'));
  if (perfEnabled) {
    perfHud.hidden = false;
    fpsEl.parentElement?.classList.add('perf-on');
  }

  const fpsBig = root.querySelector('#fpsBig') as HTMLElement;
  const fpsBigOn = typeof location !== 'undefined' && new URLSearchParams(location.search).get('fps') === '1';
  const fpsWindow: number[] = [];
  let fpsAllSum = 0;
  let fpsAllN = 0;
  let fpsAllMin = Infinity;
  const fpsReport = () => {
    const w = fpsWindow;
    const avg = w.length ? w.reduce((a, b) => a + b, 0) / w.length : 0;
    return {
      now: w[w.length - 1] ?? 0,
      avg10: Math.round(avg),
      min10: w.length ? Math.min(...w) : 0,
      avgAll: fpsAllN ? Math.round(fpsAllSum / fpsAllN) : 0,
      minAll: fpsAllN ? fpsAllMin : 0,
      samples: fpsAllN,
    };
  };
  if (fpsBigOn) {
    fpsBig.hidden = false;
    (window as unknown as { __tfFps: typeof fpsReport }).__tfFps = fpsReport;
  }

  return {
    root,
    controls,
    setFps(n) {
      fpsEl.textContent = String(n);
      if (!fpsBigOn) return;
      fpsWindow.push(n);
      if (fpsWindow.length > 20) fpsWindow.shift();
      fpsAllSum += n;
      fpsAllN += 1;
      fpsAllMin = Math.min(fpsAllMin, n);
      const r = fpsReport();
      fpsBig.dataset.level = r.avg10 >= 50 ? 'good' : r.avg10 >= 30 ? 'ok' : 'bad';
      fpsBig.innerHTML = `<b>${r.now}</b> FPS<small>10 s: avg ${r.avg10} · min ${r.min10}<br>total: avg ${r.avgAll} · min ${r.minAll}</small>`;
    },
    setPerf(stats) {
      // ==== LEAD G3 begin ==== phone-tier budget line under the ?fps=1 meter (lite = touch-only phone)
      if (fpsBigOn && stats) {
        const v = judgePerf(deviceTier(), { fps: stats.fps, drawCalls: stats.drawCalls, triangles: stats.triangles });
        fpsBig.dataset.budget = v.level;
        fpsBig.insertAdjacentHTML('beforeend', `<small class="bud">${v.line}${v.over.length ? ' · OVER ' + v.over.join(', ') : ''}</small>`);
        (window as unknown as { __tfPerfVerdict: unknown }).__tfPerfVerdict = v;
      }
      // ==== LEAD G3 end ====
      // ==== GROK begin ==== village shown/total under the ?fps=1 meter (set by wire-village.ts)
      const vc = (window as unknown as { __tfVillageCount?: { shown: number; total: number } }).__tfVillageCount;
      if (fpsBigOn && stats && vc && vc.total > 0) {
        fpsBig.insertAdjacentHTML('beforeend', `<small class="vil">village ${vc.shown}/${vc.total}</small>`);
      }
      // ==== GROK end ====
      if (!perfEnabled || !stats) {
        perfHud.hidden = true;
        return;
      }
      perfHud.hidden = false;
      perfHud.textContent = `${stats.fps} fps · ${stats.drawCalls} draws · ${stats.triangles} tris · mem ${stats.geometries}g/${stats.textures}t · ${stats.quality}`;
    },
    setPos() {},
    setMode() {},
    setCharacter() {},
    setGroundTap(fn) {
      groundTap = fn;
    },
    setGroundHit(fn) {
      // ==== GROK:buildAim begin ====
      setBuildGroundHit(fn);
      // ==== GROK:buildAim end ====
    },
    setNet(client) {
      net = client;
      const banner = root.querySelector('#netBanner') as HTMLElement;
      let offlineSince = 0;
      const refresh = () => {
        const show = client.showOfflineBanner;
        if (!show) offlineSince = 0;
        else if (!offlineSince) offlineSince = Date.now();
        // Long outage: the banner becomes a big button that leaves the room and goes back to the solo game.
        const solo = show && !!client.room && Date.now() - offlineSince > 20_000;
        banner.hidden = !show;
        banner.classList.toggle('solo', solo);
        banner.textContent = !show ? '' : solo ? t('net.banner_solo') : t('net.banner');
      };
      banner.addEventListener('click', () => {
        if (banner.classList.contains('solo')) client.leaveRoom();
      });
      setInterval(refresh, 2000);
      client.on((e) => {
        refresh();
        if (e.k === 'error' || e.k === 'status' || e.k === 'room') {
          if (game.state.panel === 'together') renderPanel();
        }
      });
      refresh();
    },
    remoteSay(id, text) {
      remoteBubbles.set(id, { text, until: Date.now() + 4000 });
    },
    setProjector(fn) {
      projector = fn;
    },
    setScore(n) {
      scoreEl.textContent = String(n);
    },
    toast(rawKey, args) {
      const kidKey = `${rawKey}.kid`;
      const key = game.state.childMode && has(kidKey) ? kidKey : rawKey;
      toastEl.hidden = true;
      if (rawKey === 'toast.level_up') {
        const a = (args ?? {}) as Record<string, number>;
        levelBanner.innerHTML = fmt(key, args, true) + (a.slots ? ` ${iconizeText(esc(t('toast.level_slot')))}` : '') + (a.pt === 0 ? '' : ` ${iconizeText(esc(t('toast.skill_point')))}`); // ==== ITEMS ==== no unspendable points
        levelBanner.hidden = false;
        window.clearTimeout(levelBannerTimer);
        levelBannerTimer = window.setTimeout(() => {
          levelBanner.hidden = true;
        }, (window as unknown as { __tfBannerMs?: number }).__tfBannerMs ?? 3000);
        return;
      }
      // ==== GROK:rematchIco begin ====
      if (rawKey === 'toast.rematch_reward' && game.state.childMode && args && 'item' in args) {
        const id = String(args.item);
        const qty = args.qty ?? 1;
        pushToast(
          `<span class="tf-rematch-ico" aria-hidden="true">${itemIco(id)}</span><span class="tf-rematch-txt">${esc(t(key)).replace('{item}', itemName(id)).replace('{qty}', String(qty))}</span>`,
          4000,
          true,
        );
        return;
      }
      // ==== GROK:rematchIco end ====
      pushToast(fmt(key, args, true), 3000, true);
    },
    showErrorReportToast() {
      errorToastEl.hidden = false;
      errorToastEl.textContent = t('toast.error_report');
    },
    applyA11y,
    refreshText: applyI18n,
    setTutorialStep(n: number) {
      tutDismissed = false;
      tutIdx = Math.max(0, Math.min(tutSteps.length - 1, n));
      applyTutStep();
    },
    render(g) {
      const dlgSig = g.state.dialog
        ? `${g.state.dialog.npcId}:${g.state.dialog.tab}:${JSON.stringify(g.state.dialog.offer)}`
        : '';
      if (g.state.panel !== lastPanel) {
        lastPanel = g.state.panel;
        lastDialogSig = dlgSig;
        invPick = null;
        dialogPanelKey = '';
        craftMapKey = '';
        renderMenu();
        renderPanel();
      } else if (g.state.panel === 'dialog' && dlgSig !== lastDialogSig) {
        lastDialogSig = dlgSig;
        dialogPanelKey = '';
        renderPanel();
      } else if (g.state.panel === 'craft') {
        tickCraftPanel();
      } else if (g.state.panel === 'market' || g.state.panel === 'exchange') {
        if (e1Sig !== e1Signature(g) && panelFingers.size === 0) {
          e1Keep = panelEl.querySelector('.pn-scroll')?.scrollTop ?? 0;
          renderPanelInner();
          panelEl.dataset.gen = '';
          frameGenericPanel();
          e1Sig = e1Signature(g);
          const sc = panelEl.querySelector('.pn-scroll');
          if (sc) sc.scrollTop = e1Keep;
        }
      }
      storyUi.update(g);
      // ==== GROK:q1w1 update begin ====
      q1w1.update(g);
      // ==== GROK:q1w1 update end ====
      // ==== GROK:panelLock begin ====
      // G26 leftover: CDP can keep setPointerCapture on stick/Fire after Aim+stick; pe:none alone will not stop those events.
      if (g.state.panel) {
        if (stickId != null) {
          try {
            stickZone.releasePointerCapture(stickId);
          } catch {
            /* ignore */
          }
          stickId = null;
          hideStick();
        }
        if (lookId != null) {
          try {
            lookPad.releasePointerCapture(lookId);
          } catch {
            /* ignore */
          }
          lookId = null;
        }
        lookTouchId = null;
        aimingHeld = false;
        root.querySelectorAll('.orb.on').forEach((b) => {
          const el = b as HTMLElement;
          el.classList.remove('on');
          try {
            for (const id of (el as unknown as { hasPointerCapture?: (i: number) => boolean }).hasPointerCapture
              ? [1, 2, 3, 4, 5]
              : []) {
              if ((el as unknown as { hasPointerCapture: (i: number) => boolean }).hasPointerCapture(id)) el.releasePointerCapture(id);
            }
          } catch {
            /* ignore */
          }
        });
        controls.stickX = 0;
        controls.stickZ = 0;
        controls.sprint = false;
        controls.autoRun = false;
        controls.aim = false;
        if (g.state.player.aiming) game.command({ type: 'aim', on: false });
      }
      // ==== GROK:panelLock end ====
      itemsHud.update(g); // ==== ITEMS ==== B3
      itemsUi.update(g); // ==== ITEMS ==== B4
      if (itemsUi.bagChanged(g)) renderPanel(); // ==== ITEMS ==== I2 bag redraws when the server answers
      const exNow = exchangeOf(g.state, g.state.activeId)?.id ?? '';
      if (exNow && exNow !== lastExId && (g.state.panel === null || g.state.panel === 'pause' || g.state.panel === 'together')) game.command({ type: 'openPanel', panel: 'exchange' });
      lastExId = exNow;
      if (!marketHinted && g.state.panel === null && marketHint(g)) {
        marketHinted = true;
        pushToast(t('market.hint'), 4500);
      }
      const menuMini = root.querySelector('#menuMini') as HTMLElement | null;
      if (menuMini) menuMini.style.display = PROFILES[g.state.controlProfile].miniGames ? '' : 'none';
      renderCraftChip();
      renderHotbar();
      renderGather();
      renderNative(); // after gather so Talk prompt wins over harvest ring
      {
        const sp = nearestSignpost(g.state);
        const id = sp?.id ?? '';
        if (id !== lastSignpost) {
          lastSignpost = id;
          if (id && !g.state.panel) pushToast(t('travel.hint'));
        }
      }
      applyControlChrome();
      {
        const jac = g.state.companions.jacqueline;
        // ==== LEAD begin ==== J1: companion toggle label; orders hidden while she is not in this world
        {
          const tg = partyMenu.querySelector('[data-party="jac-toggle"]') as HTMLButtonElement | null;
          const gone = jac.present === false;
          if (tg) tg.textContent = gone ? t('btn.jac_toggle_on') : t('btn.jac_toggle_off');
          if (tg) tg.hidden = !companionFeatureOn(); // owner 2026-12-07: companion off for now
          partyMenu.querySelectorAll('[data-party="jac-order"],[data-party="jac-guard"]').forEach((b) => ((b as HTMLElement).hidden = gone));
        }
        // ==== LEAD end ====
        const orderBtn = partyMenu.querySelector('[data-party="jac-order"]') as HTMLButtonElement | null;
        if (orderBtn && jac.controller === 'ai') {
          orderBtn.textContent = jac.mode === 'follow' ? t('btn.jac_wait') : t('btn.jac_come');
        }
        // ==== GROK:party begin ====
        const guardBtn = partyMenu.querySelector('[data-party="jac-guard"]') as HTMLButtonElement | null;
        if (guardBtn && jac.controller === 'ai') {
          guardBtn.classList.toggle('on', jac.mode === 'guard');
          guardBtn.textContent = t('btn.jac_guard');
        }
        // ==== GROK:party end ====
        const partyBtn = root.querySelector('[data-btn="party"]') as HTMLElement | null;
        if (partyBtn) partyBtn.hidden = g.state.player.id === 'jacqueline' && jac.online;
      }
      // Contextual Action icon + Aim/Fire visibility
      const tool = g.state.hotbar[g.state.hotbarIndex];
      const aimEl = root.querySelector('[data-btn="aim"]') as HTMLElement | null;
      const fireEl = root.querySelector('[data-btn="fire"]') as HTMLElement | null;
      const ranged = tool === 'dart_rifle' || tool === 'net_gun' || tool === 'lasso';
      if (aimEl) aimEl.hidden = !ranged;
      if (fireEl) fireEl.hidden = !ranged;
      if (tool === 'sling' || (tool as string) === 'bow' || crossbowLive(g.state, tool)) { if (aimEl) aimEl.hidden = false; if (fireEl) fireEl.hidden = false; } // ==== COMBAT ==== RANGED-1: sling + bow in every mode (gentle: stagger + calm only); K8c crossbow: Hardcore only
      const fire2El = root.querySelector('[data-btn="fire2"]') as HTMLElement | null; // ==== LEAD ====
      if (fire2El && fireEl) fire2El.hidden = fireEl.hidden; // ==== LEAD ====
      const talkN = talkableNative(g);
      const ico = root.querySelector('#actionIco');
      const cap = root.querySelector('#actionCap') as HTMLElement | null;
      if (ico) {
        let id: string;
        if (talkN) {
          id = 'talk';
          if (cap) {
            cap.hidden = false;
            cap.textContent = t('dialog.talk');
          }
        } else {
          if (cap) cap.hidden = true;
          id = g.state.nearResourceId
            ? tool === 'pick' || tool === 'axe' || tool === 'sickle'
              ? tool
              : 'fist'
            : g.state.player.mounted
              ? 'horse'
              : 'fist';
        }
        if (ico.getAttribute('data-ico') !== id) {
          ico.setAttribute('data-ico', id);
          ico.innerHTML = gi(id);
        }
      }
      const ring = root.querySelector('#actionRing') as SVGCircleElement | null;
      if (ring) {
        const node = g.state.nearResourceId
          ? g.state.resources.find((r) => r.id === g.state.nearResourceId)
          : null;
        if (node && controls.actionHold) {
          const done = 1 - node.hp / Math.max(1, node.maxHp);
          ring.style.strokeDashoffset = String(226 * (1 - done));
        } else {
          ring.style.strokeDashoffset = '226';
        }
      }
      // Hide full vitals clutter
      const vitals = root.querySelector('#vitals');
      vitals?.classList.toggle(
        'hide-full',
        g.state.vitals.hp >= g.state.vitals.maxHp - 0.5 &&
          g.state.vitals.stamina >= g.state.vitals.maxStamina - 0.5 &&
          g.state.vitals.thirst >= 99,
      );
      if (g.state.panel !== 'menu') {
        renderThoughts(g);
        renderPresence(g);
      } else {
        thoughtLayer.innerHTML = '';
        speechLayer.innerHTML = '';
        presenceLayer.innerHTML = '';
        tagsHtml = '';
      }
      applyA11y(g);
      if (g.state.panel !== 'menu') drawMinimap(g);
      const vv = g.state.vitals;
      lvlEl.textContent = String(vv.level);
      scoreEl.textContent = String(g.state.captureScore);
      const hpPct = Math.max(0, Math.min(100, (vv.hp / vv.maxHp) * 100));
      const staPct = Math.max(0, Math.min(100, (vv.stamina / vv.maxStamina) * 100));
      const thiPct = Math.max(0, Math.min(100, vv.thirst));
      const labPct = Math.max(0, Math.min(100, (g.state.labor.points / g.state.labor.max) * 100));
      const xpPct = Math.max(0, Math.min(100, (vv.xp / vv.xpToNext) * 100));
      hpFill.style.width = `${hpPct}%`;
      staFill.style.width = `${staPct}%`;
      thiFill.style.width = `${thiPct}%`;
      labFill.style.width = `${labPct}%`;
      xpFill.style.width = `${xpPct}%`;
      hpText.textContent = `${Math.round(vv.hp)}/${Math.round(vv.maxHp)}`; // ==== ITEMS ==== P2 maxima are fractional
      staText.textContent = `${Math.round(vv.stamina)}/${Math.round(vv.maxStamina)}`; // ==== ITEMS ====
      {
        const maxB = vv.maxBreath ?? 20;
        const b = vv.breath ?? maxB;
        const show = b < maxB - 0.05;
        if (airBar.hidden === show) airBar.hidden = !show;
        if (show) {
          airFill.style.width = `${Math.max(0, Math.min(100, (b / maxB) * 100))}%`;
          airText.textContent = `${Math.ceil(b)}s`;
          airBar.classList.toggle('low', b < 5);
        }
      }
      thiText.textContent = `${Math.round(vv.thirst)}`;
      labText.textContent = `${Math.round(g.state.labor.points)}/${Math.round(g.state.labor.max)}`; // ==== ITEMS ====
      xpText.textContent = `${Math.round(vv.xp)}/${vv.xpToNext}`;
      aimBtn.style.display = ranged ? 'grid' : 'none';
      if (tool === 'sling' || (tool as string) === 'bow' || crossbowLive(g.state, tool)) aimBtn.style.display = 'grid'; // ==== COMBAT ==== RANGED-1 sling / bow Aim in every mode (the centre dot shows where it flies); K8c crossbow: Hardcore only
      // Crosshair at the predicted impact point whenever a ranged tool is in hand (owner: "see where you shoot")
      const path = g.state.aimPath;
      const shooter = tool === 'dart_rifle' || tool === 'net_gun';
      reticle.hidden = !shooter;
      if (g.state.panel || g.state.dialog) reticle.hidden = true; // ==== COMBAT ==== S-9c30e9f no net / dart ring over a window (as the centre dot)
      reticle.classList.toggle('aiming', g.state.player.aiming);
      reticle.classList.toggle('on-target', !!g.state.aimTargetId);
      // Owner: a small dot in the exact middle of the screen with every tool and weapon (that is where the tool points);
      // the shooter's ring sits on the same spot and turns red over an animal. The shot itself flies through this point.
      centerDot.hidden = !!g.state.panel || !!g.state.dialog;
      centerDot.classList.toggle('aiming', g.state.player.aiming);
      centerDot.classList.toggle('on-target', !!g.state.aimTargetId);
      markCalming(g.state, reticle, centerDot); // ==== COMBAT ==== S-833d825 Family: amber, not red, over a creature already calming
      if (shooter) {
        reticle.style.left = '50%';
        reticle.style.top = '50%';
      }
      // ==== GROK:slingReticle begin ====
      if (tool === 'sling' && !g.state.familyMode && !g.state.panel && !g.state.dialog) {
        reticle.hidden = false;
        reticle.style.left = '50%';
        reticle.style.top = '50%';
      }
      // ==== GROK:slingReticle end ====
      if (g.state.player.aiming && path.length > 2 && hudProjector) {
        aimPathEl.style.display = 'block';
        const w = window.innerWidth;
        const h = window.innerHeight;
        aimPathEl.setAttribute('viewBox', `0 0 ${w} ${h}`);
        const pts = path
          .map((pt) => hudProjector!(pt.x, pt.y, pt.z))
          .filter((pr) => pr.inFront)
          .map((pr) => `${pr.left.toFixed(1)},${pr.top.toFixed(1)}`)
          .join(' ');
        aimPathEl.innerHTML = `<polyline points="${pts}" fill="none" stroke="rgba(255,230,160,0.85)" stroke-width="2" stroke-dasharray="4 3"/>`;
      } else {
        aimPathEl.style.display = 'none';
        aimPathEl.innerHTML = '';
      }
      if (g.state.away && g.state.panel === null) g.command({ type: 'openPanel', panel: 'away' });
      root.classList.toggle('family', g.state.familyMode);
      root.classList.toggle('playing', g.state.panel !== 'menu');
      const pcProg = pcTutorialProgress(Math.hypot(g.state.player.velocity.x, g.state.player.velocity.z), g.state.player.yaw); // ==== LEAD ====
      if (!tutDismissed) {
        if (g.state.captureScore > 0) dismissTutorial();
        else if (tutIdx === 0 && (Math.hypot(controls.stickX, controls.stickZ) > 0.35 || pcProg.moved)) advanceTutorial(0); // ==== LEAD ====
        else if (tutIdx === 1 && (tutLookAcc > 0.5 || pcProg.looked)) advanceTutorial(1);
        else if (tutIdx === 3 && g.state.panel === 'inventory') advanceTutorial(3);
      }
      tutVisible = !tutDismissed && g.state.panel === null;
      tutorialEl.hidden = !tutVisible;
      thoughtLayer.classList.toggle('tut-on', tutVisible);
      const hint = g.state.coop.helperInbox[g.state.coop.helperInbox.length - 1];
      if (g.state.coop.seat === 'child' && hint) {
        childHintEl.hidden = false;
        childHintEl.textContent = `${hint.kind}: ${hint.payload}`;
      } else {
        childHintEl.hidden = true;
      }
      if (aimingHeld) g.command({ type: 'aim', on: true });
    },
  };
}

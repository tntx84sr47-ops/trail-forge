/**
 * T-22 + T-23 panels, mounted from the single `GROK:q1w1` block in hud.ts:
 *   const panels = mountPanels({ root, panelEl, getGame, getProjector }); … panels.update(game) once per render.
 */
import type { Game } from '@shared/types.ts';
import './panels.css';
import { mountBuildExt } from './build-ext.ts';
import { mountChapters } from './chapters.ts';
import { mountCrateUi } from './crate-ui.ts';
import { mountShopUi } from './shop-ui.ts'; // ==== LEAD ==== G-3
import { mountExplorerUi } from './explorer-ui.ts';
import { mountLandmarkUi } from './landmark-ui.ts';
import { mountQuestUi, type Projector } from './quest-ui.ts';
import { mountSawmillUi } from './sawmill-ui.ts';
import { mountBoardUi } from './board-ui.ts';
import { mountBookUi } from './book-ui.ts';
import { mountPackUi } from './pack-ui.ts';
import { mountParcelUi } from './parcel-ui.ts';
import { mountFamilyUi } from './family-ui.ts';
import { mountTraderUi } from './trader-ui.ts';
import { mountExchangeUi } from './exchange-ui.ts';
import { mountLoadToast } from './load-toast.ts';
import { mountStealUi } from './steal-ui.ts';
import { mountGatherProf } from './gather-prof.ts';
import { mountSeasonBadge } from './season-badge.ts';
import { mountLiveopsBadge } from './liveops-badge.ts';
import { mountVillageNear } from './village-near.ts';
import { mountCalmToggle } from './calm-toggle.ts';
import { mountToastLog } from './toast-log.ts';
import { mountSaveUi } from './save-ui.ts';
import { mountMountPrompt } from './mount-prompt.ts';
import { mountRideGears } from './ride-gears.ts'; // ==== GROK ==== ride pace + dismount hint
import { mountControlsHelp } from './controls-help.ts'; // ==== GROK ==== one-screen controls
import { mountToddlerBeat } from '../toddler-dismount.ts'; // ==== GROK ====
import { mountMurkTip } from './murk-tip.ts';
import { mountXpPulse } from './xp-pulse.ts';
import { mountGearStrip } from './gear-strip.ts';
import { mountLoadoutChip } from '../loadout-ui.ts'; // ==== LEAD ====
import { mountBuildAim } from './build-aim.ts';
import { mountNearDock } from './near-dock.ts';
import { mountHudWallet } from './hud-wallet.ts';
import { mountHeroPlate } from './hero-plate.ts';
import { mountFsTip } from './fs-tip.ts';
import { mountHorseAaBar } from './horse-aa-bar.ts';
import { mountSpawnTip } from './spawn-tip.ts';
import { mountChatDock } from './chat-dock.ts';

export interface PanelsDeps {
  root: HTMLElement;
  panelEl: HTMLElement;
  getGame: () => Game;
  getProjector: () => Projector | null;
}

export function mountPanels(d: PanelsDeps): { update(game: Game): void } {
  const quest = mountQuestUi({ root: d.root, getGame: d.getGame, getProjector: d.getProjector });
  const chapters = mountChapters(d.panelEl);
  const crate = mountCrateUi(d.root, d.getGame);
  const shop = mountShopUi(d.root, d.getGame); // ==== LEAD ==== G-3
  const buildExt = mountBuildExt(d.panelEl, d.getGame);
  const landmarks = mountLandmarkUi(d.root, d.getProjector);
  const explorer = mountExplorerUi(d.panelEl, d.getGame);
  const sawmill = mountSawmillUi(d.root, d.getGame);
  const board = mountBoardUi(d.root, d.getGame);
  const book = mountBookUi(d.root, d.getGame);
  const pack = mountPackUi(d.root, d.getGame, d.getProjector);
  const parcel = mountParcelUi(d.root, d.getGame);
  const family = mountFamilyUi(d.root, d.getGame);
  const trader = mountTraderUi(d.root, d.getGame);
  const exch = mountExchangeUi(d.root, d.getGame);
  const loadToast = mountLoadToast();
  const steal = mountStealUi(d.root, d.getGame);
  const gatherProf = mountGatherProf(d.root);
  const seasonBadge = mountSeasonBadge(d.root);
  const liveopsBadge = mountLiveopsBadge(d.root);
  const villageNear = mountVillageNear(d.root);
  const calmToggle = mountCalmToggle();
  const toastLog = mountToastLog(d.root);
  const saveUi = mountSaveUi(d.root, d.getGame);
  const mountPrompt = mountMountPrompt(d.root, d.getGame, d.getProjector); // ==== GROK ==== beside the horse
  const rideGears = mountRideGears(d.root, d.getGame); // ==== GROK ====
  const controlsHelp = mountControlsHelp(d.root); // ==== GROK ====
  const toddlerBeat = mountToddlerBeat(d.root, d.getGame); // ==== GROK ====
  const murkTip = mountMurkTip(d.root);
  const xpPulse = mountXpPulse(d.root);
  const gearStrip = mountGearStrip(d.root, d.getGame);
  const loadoutChip = mountLoadoutChip(d.root, d.getGame); // ==== LEAD ====
  const buildAim = mountBuildAim(d.root, d.getGame);
  const nearDock = mountNearDock(d.root);
  const wallet = mountHudWallet(d.root);
  const heroPlate = mountHeroPlate(d.root, d.getProjector);
  const fsTip = mountFsTip(d.root);
  const horseAa = mountHorseAaBar(d.root, d.getGame);
  const spawnTip = mountSpawnTip(d.root, d.getGame);
  const chatDock = mountChatDock(d.root, d.getGame);
  return {
    update(g) {
      quest.update(g);
      chapters.update(g);
      crate.update(g);
      shop.update(g); // ==== LEAD ==== G-3
      buildExt.update(g);
      landmarks.update(g);
      buildAim.update(g);
      wallet.update(g);
      heroPlate.update(g);
      fsTip.update();
      explorer.update(g);
      sawmill.update(g);
      board.update(g);
      book.update(g);
      pack.update(g);
      parcel.update(g);
      family.update(g);
      trader.update(g);
      exch.update(g);
      nearDock.update();
      loadToast.update(g);
      steal.update(g);
      gatherProf.update(g);
      seasonBadge.update(g);
      liveopsBadge.update(g);
      villageNear.update(g);
      calmToggle.update();
      toastLog.update();
      saveUi.update(g);
      horseAa.update(g);
      spawnTip.update(g);
      rideGears.update(g); // ==== GROK ==== pace row first, so Dismount can sit clear of it
      controlsHelp.update(); // ==== GROK ====
      toddlerBeat.update(g); // ==== GROK ====
      mountPrompt.update(g);
      murkTip.update(g);
      xpPulse.update(g);
      gearStrip.update(g);
      loadoutChip.update(g); // ==== LEAD ====
      chatDock.update(g);
    },
  };
}

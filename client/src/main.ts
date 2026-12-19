import { cinematicOwnsSpeech, setCinematicCast, type CinematicActor } from './g6/cinematic-performance.ts'; // ==== L2 review ====
import { DynRes } from './render/dyn-res.ts'; // ==== LEAD ====
import { setCensus } from './debug/tri-census.ts'; // ==== LEAD ====
import { setCaptureRenderer } from './render/capture.ts'; // ==== LEAD ====
import { installLanternLights } from './render/lantern-lights.ts'; // ==== LEAD ==== S-6376c66
import { useHintsOf } from './start/hint-scope.ts'; // ==== LEAD ==== S-e17e9e9
import { stationYaw, turnToward } from './actors/craft-stage.ts'; // ==== LEAD ====
import { craftReveal } from './ui/craft-reveal.ts'; // ==== LEAD ====
import { craftFocusUi } from './ui/craft-focus-ui.ts'; // ==== LEAD ==== CRAFT-2 6
import { groundFix } from './render/mesh-ground.ts'; // ==== LEAD ====
import { frameProbe } from './debug/frame-probe.ts'; // ==== LEAD ====
import { setCompanionFeature } from '../../shared/companion-feature.ts'; // ==== LEAD ====
import { ADS_FOV, ADS_SENS, ADS_PITCH } from '@shared/aim.ts';
const MOUNTED_TOOLS: ReadonlySet<string> = new Set(['dart_rifle', 'net_gun', 'sling', 'lasso', 'bow', 'crossbow']); // ==== LEAD ==== data/ranged.json weapons: shown in the hand while riding
import { LookSmoother } from './input/look-smooth.ts'; // ==== LEAD ====
const touchLook = new LookSmoother(); // ==== LEAD ====
import { carryFit, type CarryFit } from './actors/carry-fit.ts'; // ==== LEAD ====
let carryKey = ''; // ==== LEAD ====
let carryFitCache: CarryFit | null = null; // ==== LEAD ====
let carryNatural = 0; // ==== LEAD ==== Adam's own scale, to put back after the ride (rigs that do not reset it themselves)
let carryLastScale = 0; // ==== LEAD ====
let carryRetry = 0; // ==== LEAD ====
import { MobRender } from './combat/mob-render';
import { QuestSiteMarkers } from './render/gfx/quest-site-markers';
import { BossRender } from './combat/boss-render';
import { frameStart } from './combat/frame-dt'; // ==== COMBAT ==== S-e9a221b
import { setPileNames } from './combat/pile-owner'; // ==== COMBAT ==== S-03cb5b1
import { DropRender } from './world/drops';
import './style.css';
import { gameGround, setAnimationGround } from './actors/grounding';
import * as THREE from 'three';
import { createGame, signposts } from '@shared/index.ts';
import {
  createTerrain,
  createWater,
  createGrass,
  setGrassDensity,
  createTrees,
  createReeds,
  createCampProps,
  createUndergrowth,
  createBlobShadow,
} from './render/terrain';
import { createGlbForest, updateForestLod } from './render/glb-forest';
import { setTrample, setAimTunnel, setGrassFade, updateWind } from './render/wind';
import { createSky } from './render/sky';
import { GraphicsArt } from './render/gfx/runtime';
import { art as artDirection, graphicsRequested } from './render/gfx/model';
import { WeatherFx } from './render/weather';
import { applyGrassArt, ForestAirLive, HabitatLive } from './render/gfx-live'; // ==== LEAD ====
import { wireWorld } from './wire';
import {
  createHeroStylized,
  createHeroCompact,
  createAdamCompanion,
  createAdamCompact,
  createCharacter,
  type CharacterRig,
  type HeroTextures,
  type AdamTextures,
} from './actors/character';
import { createHeroAdult, disposeRig } from './actors/hero-adult';
import { setArtLite } from './actors/art-lite.ts'; // ==== LEAD ====
import { attachHeroArt, syncHeroArt, releaseHeroArt } from './actors/hero-art-live.ts'; // ==== LEAD ==== ChatGPT hero body pilot
import { syncHeroV2 } from './actors/hero-glb-live.ts'; // ==== LEAD ==== HERO v2: Blender GLB driven by the game's own joints (?herov2=name)
import { OFFHAND_LANTERN, shouldHoldOffhandLantern } from './actors/offhand-lantern';
import { FaunaView, npcClip } from './actors/fauna';
import { BuildView } from './world/builds';
import { ResourceView } from './world/resources';
import { CameraRig, distToBody, setBodyOpacity, MIN_CHARACTER_DIST, type CameraBody } from './camera/rig';
import { createControlState, DesktopInput } from './input/controls';
import { installZoomLock } from './input/zoom-lock';
import { mountHud, setHudProjector } from './ui/hud';
import { applyScreenArt, dismissBoot } from './ui/art';
import { TfClient, serverUrl, roomFromSearch } from './net/tf-client';
import { NET_WORLD_KEY, OnlineSim, readNetWorld } from './net/online-sim';
import { runStartFlow, titleWanted, NOTICE_KEY } from './start/flow';
import { identityOf, lookOf, loadBook, saveBook, upsertProfile } from './start/profiles';
import { mountShell, openCreator } from './start/start-ui';
import { mountS1Ui } from './ui/s1-ui';
import { BODY_SCALE, decodeAppearance, defaultAppearance, encodeAppearance, bodyKind, toHeroLook } from '@shared/appearance.ts';
import { RemotePlayers } from './net/remote-players';
import { applyGearLodRoot, gearLodLevel } from './actors/gear-lod.ts';
import { seasonalBias, seasonalHeadlineText } from '@shared/liveops/seasonal-bias.ts';
import { remoteGearOf } from '@shared/remote-gear.ts';
import { phraseFromKey } from '@shared/index.ts';
import { defaultHeroLook } from '@shared/hero-look.ts';
import { setLocale, getLocale } from './i18n';
import { startAutosave, restoreAutosave } from './save/idb';
import { registerServiceWorker, mountInstallHint } from './pwa';
import { keepStorageAfterFirstTap } from './keep-storage'; // ==== LIVEOPS ==== KEEP-1
import { installBrokenWorn, watchHotbarBroken, installChatFold } from './ui/broken-worn'; // ==== LIVEOPS ==== S-fdae4b7, S-700cfb2, S-31860ac
import { mountNoticeToasts } from './net/notice-toast'; // ==== LIVEOPS ==== S-279a028
import { watchAdultsOnly } from './net/adults-only-plate'; // ==== LIVEOPS ==== S-5951608
import { mountAskBring } from './net/ask-bring'; // ==== LIVEOPS ==== S-679472b
import { watchProfileReportNote } from './ui/profile-report-note'; // ==== LIVEOPS ==== S-13e2433
import { headOfPage, watchUpdateReady } from './net/update-ready'; // ==== LIVEOPS ==== S-45da20b
import { watchServerBusy } from './net/server-busy'; // ==== LIVEOPS ==== S-c9aa539
import { localizeVillageArgs } from './ui/village-toast-args'; // ==== LIVEOPS ==== S-4fa11e9
import { watchSaveVersionLine } from './ui/save-version-line'; // ==== LIVEOPS ==== S-1ae49a1
import { Ambience } from './audio/ambience';
import { atmosphere, installHeightFog, updateFireGlow, fireGlowVisible, timeGrade, updateGrade, updateSunGlow, gradeState } from './render/atmosphere';
import { fx } from './render/fx';
import { Bench, benchRequested, pickSpots, placeOnSpot, type Spot } from './render/bench';
import { instrumentGl, memRequested, gpuMemory } from './render/gpu-mem';
import { initAssetLoader, loadTexture, loaderStats, trackModelLoads, afterFirstFrame } from './assets/loader';
import { AutoQuality, DrawGovernor, getGfxMode, gfx, profileFor } from './render/quality';
import { createShadowKeep } from './render/shadow-keep'; // ==== LIVEOPS ==== GFX-SHADOW-KEEP
import { createContactAO } from './render/contact-ao'; // ==== LIVEOPS ==== GFX-CONTACT-AO
import { createCanopy } from './render/canopy'; // ==== LIVEOPS ==== GFX-CANOPY
import { createSkyLife } from './render/skylife'; // ==== LIVEOPS ==== GFX-SKYLIFE
import { createDryAir } from './render/dry-air'; // ==== LIVEOPS ==== GFX-DRY-AIR
import { createMeteors } from './render/meteors'; // ==== LIVEOPS ==== GFX-METEORS
import { createWaterLife } from './render/waterlife'; // ==== LIVEOPS ==== GFX-WATERLIFE
import { createSunrays } from './render/sunrays'; // ==== LIVEOPS ==== GFX-SUNRAYS
import { createStormBolts } from './render/stormbolts'; // ==== LIVEOPS ==== GFX-STORMBOLTS
import { createRainwater } from './render/rainwater'; // ==== LIVEOPS ==== GFX-RAINWATER
import { createHalos } from './render/halos'; // ==== LIVEOPS ==== GFX-HALOS
import { createNightsky } from './render/nightsky'; // ==== LIVEOPS ==== GFX-NIGHTSKY
import { createMoon } from './render/moon'; // ==== LIVEOPS ==== GFX-MOON
import { createNightVision } from './render/nightvision'; // ==== LIVEOPS ==== GFX-NIGHTVISION
import { createStarfinder } from './render/starfinder'; // ==== LIVEOPS ==== GFX-STARFINDER
import { createNightclouds } from './render/nightclouds'; // ==== LIVEOPS ==== GFX-NIGHTCLOUDS
import { createFarLights } from './render/farlights'; // ==== LIVEOPS ==== GFX-FARLIGHTS
import { createFarSmoke } from './render/farsmoke'; // ==== LIVEOPS ==== GFX-FARSMOKE
import { createGlitter } from './render/glitter'; // ==== LIVEOPS ==== GFX-GLITTER
import { createDewWebs } from './render/dewwebs'; // ==== LIVEOPS ==== GFX-DEWWEBS
import { createDewGrass } from './render/dewgrass'; // ==== LIVEOPS ==== GFX-DEWGRASS
import { createFarShowers } from './render/far-showers'; // ==== LIVEOPS ==== GFX-FAR-SHOWERS
import { createTwilight } from './render/twilight'; // ==== LIVEOPS ==== GFX-TWILIGHT
import { surfaceAt, stepInterval } from '@shared/audio-plan.ts';
import { Sfx } from './audio/sfx';
import { ActionFx } from './fx/action-fx';
import { SpriteStrips, type StripName } from './fx/strips';
import { SignpostLayer } from './render/signposts';
import { createStoryWorld } from './story/story-world';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SSAOPass } from 'three/examples/jsm/postprocessing/SSAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { contrastCssFilter, contrastStrength } from './render/contrast-model.ts'; // G170 / G182
import { createContrastPass, setContrastStrength } from './render/contrast-pass.ts';
import type { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
// ==== WORLD begin ====
import { cullVegetation, cullStats } from './render/world2/sector-cull';
import { ensureTerrainVisible } from './render/terrain'; // ==== WORLD ==== W-A2
import { createHeroPhys, physFlag } from './physics/hero-phys'; // ==== WORLD ==== W-A3
import { LogRender } from './physics/logs-render'; // ==== WORLD ==== W-C1 felled trees
import { FallWarnRender } from './physics/fall-warn-render'; // ==== WORLD ==== W33
import { LogRaceRender } from './physics/log-race-render'; // ==== WORLD ==== W41
import { RockBurst } from './physics/rock-burst'; // ==== WORLD ==== W-C3b mined-out rocks burst (three-pinata)
import { setHorseCoatSource } from './render/world2/horse-coat'; // ==== WORLD ==== WQ3 H1a
import { CrocRipples } from './render/world2/croc-ripple'; // ==== WORLD ==== croc dives
import { keepRigBatched } from './render/world2/rig-batch'; // ==== WORLD ==== W10 one draw call per rig
import { StableView } from './render/world2/stables-mesh'; // ==== WORLD ==== WQ3 H1b
import { mountStableUi } from './ui/panels/stable-ui'; // ==== WORLD ==== WQ3 H1c
import { mountHorseTrustUi } from './ui/panels/horse-trust-ui'; // ==== WORLD ==== WQ3 H2a
import { mountHorseLeadUi } from './ui/panels/horse-lead-ui'; // ==== WORLD ==== WQ3 H5a
import { HorseRopes } from './render/world2/horse-rope'; // ==== WORLD ==== WQ3 H5a
import { updateFamilyCameraFade } from './render/gfx/companion-camera-fade'; // ==== LEAD ==== ChatGPT W2-01 non-destructive family fade
import { makeBoatView } from './render/world2/boats-art-live'; // ==== LEAD ==== ChatGPT marine art wraps the WORLD BoatView (WQ3 B1)
import { SnowTracks } from './render/world2/snow-tracks'; // ==== WORLD ==== W87 SNOW-TRACKS (S-2ffc5fb)
import { PuddlesView } from './render/world2/puddles'; // ==== WORLD ==== W103 RAIN-PUDDLES
import { DesireLines } from './render/world2/desire-lines'; // ==== WORLD ==== W110 DESIRE-LINES
import { mountBoatUi } from './ui/panels/boat-ui'; // ==== WORLD ==== WQ3 B1
import { mountTracksChip } from './ui/panels/tracks-chip'; // ==== WORLD ==== W96 TRACKS-CHIP
import { RoadsideView } from './render/world2/roadside-mesh'; import { mountRoadsideUi } from './ui/panels/roadside-ui'; // ==== WORLD ==== WQ4 A2
import { FindsView } from './render/world2/finds-mesh'; import { mountFindsUi } from './ui/panels/finds-ui'; // ==== WORLD ==== T-33 T33a region finds
import { TravellerView } from './render/world2/travellers-mesh'; import { mountTravellerUi } from './ui/panels/traveller-ui'; // ==== WORLD ==== WQ4 A3, A4
import { PastureView } from './render/world2/pasture-mesh'; // ==== WORLD ==== W5a pasture fences
import { WallChunks } from './physics/wall-chunks'; // ==== WORLD ==== W-C3c damaged buildings shed chunks
import { createMapV2 } from './ui/panels/map-v2';
import { applyGolden, goldenRequested } from './render/world2/golden-mode'; // ==== WORLD ==== M1c
import { bootWorldV } from '@shared/migrate/world-version.ts';
import { lastPlayedWorld, newestAutosaveCode, setAutosaveWorld } from './save/idb';
import { craftStyle, craftTool } from './actors/craft-motion'; // ==== ITEMS ==== OD-2c
import { setVillagerScene } from './actors/npc-style'; // N3
import { questSpeaker } from './actors/npc-speaker'; // ==== LEAD ==== D-2b
import { installFilmGrade, filmGradeActive } from './render/film-grade.ts'; // ==== ITEMS ==== GFX-1 film grade
import { installCloudShadows, updateCloudShadows } from './render/cloud-shadows.ts'; // ==== ITEMS ==== GFX-5 cloud shadows
import { installSnowline, updateSnowline } from './render/snowline.ts'; // ==== LIVEOPS ==== GFX-SNOWLINE
import { Snowfall } from './render/snowfall.ts'; // ==== LIVEOPS ==== GFX-SNOWFALL
import { PeakClouds } from './render/peak-clouds.ts'; // ==== LIVEOPS ==== GFX-PEAK-CLOUDS
import { Lighthouse } from './render/lighthouse.ts'; // ==== LIVEOPS ==== GFX-LIGHTHOUSE
import { Rainbow } from './render/rainbow.ts'; // ==== LIVEOPS ==== GFX-RAINBOW
import { createFogBow } from './render/fogbow'; // ==== LIVEOPS ==== GFX-FOGBOW
import { createFogSky } from './render/fogsky'; // ==== LIVEOPS ==== GFX-FOGSKY
import { createFogWalk } from './render/fogwalk'; // ==== LIVEOPS ==== GFX-FOGWALK
import { createCatspaws } from './render/catspaws'; // ==== LIVEOPS ==== GFX-CATSPAWS
import { createShoreMirror } from './render/shoremirror'; // ==== LIVEOPS ==== GFX-SHOREMIRROR
import { createFigureMirror } from './render/figuremirror'; // ==== LIVEOPS ==== GFX-FIGUREMIRROR
import { createRiverMirror } from './render/rivermirror'; // ==== LIVEOPS ==== GFX-RIVERMIRROR
import { createCaustics } from './render/caustics'; // ==== LIVEOPS ==== GFX-CAUSTICS
import { createWetShore } from './render/wetshore'; // ==== LIVEOPS ==== GFX-WETSHORE
import { createWetBanks } from './render/wetbanks'; // ==== LIVEOPS ==== GFX-WETBANKS
import { createRainSoak } from './render/rainsoak'; // ==== LIVEOPS ==== GFX-RAINSOAK
import { createEaveDrips } from './render/eavedrips'; // ==== LIVEOPS ==== GFX-EAVEDRIPS
import { createRoofRain } from './render/roofrain'; // ==== LIVEOPS ==== GFX-ROOFRAIN
import { createCanopyDrip } from './render/canopydrip'; // ==== LIVEOPS ==== GFX-CANOPYDRIP
import { createRainSteam } from './render/rainsteam'; // ==== LIVEOPS ==== GFX-RAINSTEAM
import { createWindowSpill } from './render/windowspill'; // ==== LIVEOPS ==== GFX-WINDOWSPILL
import { createWetGlint } from './render/wetglint'; // ==== LIVEOPS ==== GFX-WETGLINT
import { createLitRain } from './render/litrain'; // ==== LIVEOPS ==== GFX-LITRAIN
import { createNightLights } from './render/nightlights'; // ==== LIVEOPS ==== GFX-NIGHTLIGHTS
import { createZodiacal } from './render/zodiacal'; // ==== LIVEOPS ==== GFX-ZODIACAL
import { Mangroves } from './render/mangroves.ts'; // ==== LIVEOPS ==== GFX-MANGROVES
import { Windmill } from './render/windmill.ts'; // ==== LIVEOPS ==== GFX-WINDMILL
import { Fields } from './render/fields.ts'; // ==== LIVEOPS ==== GFX-FIELDS
import { Places } from './render/places.ts'; // ==== LIVEOPS ==== GFX-PLACES
import { Homesteads } from './render/homesteads.ts'; // ==== LIVEOPS ==== GFX-HOMESTEADS
import { WoodFloor } from './render/woodfloor.ts'; // ==== LIVEOPS ==== GFX-WOODFLOOR
import { Riverbanks } from './render/riverbanks.ts'; // ==== LIVEOPS ==== GFX-RIVERBANKS
import { Crags } from './render/crags.ts'; // ==== LIVEOPS ==== GFX-CRAGS
import { Mist } from './render/mist.ts'; // ==== LIVEOPS ==== GFX-MIST
import { WildSigns } from './render/wildsigns.ts'; // ==== LIVEOPS ==== GFX-WILDSIGNS
import { Falls } from './render/falls.ts'; // ==== LIVEOPS ==== GFX-FALLS
import { Windthrow } from './render/windthrow.ts'; // ==== LIVEOPS ==== GFX-WINDTHROW
import { Marsh } from './render/marsh.ts'; // ==== LIVEOPS ==== GFX-MARSH
import { Hillside } from './render/hillside.ts'; // ==== LIVEOPS ==== GFX-HILLSIDE
import { Steppe } from './render/steppe.ts'; // ==== LIVEOPS ==== GFX-STEPPE
import { Horizon } from './render/horizon.ts'; // ==== LIVEOPS ==== GFX-HORIZON
import { Springs } from './render/springs.ts'; // ==== LIVEOPS ==== GFX-SPRINGS
import { Burns } from './render/burns.ts'; // ==== LIVEOPS ==== GFX-BURNS
import { Woodcraft } from './render/woodcraft.ts'; // ==== LIVEOPS ==== GFX-WOODCRAFT
import { QuarryLayer } from './render/quarry.ts'; // ==== LIVEOPS ==== GFX-QUARRY
import { Riverworks } from './render/riverworks.ts'; // ==== LIVEOPS ==== GFX-RIVERWORKS
import { Shielings } from './render/shielings.ts'; // ==== LIVEOPS ==== GFX-SHIELINGS
import { Haymaking } from './render/haymaking.ts'; // ==== LIVEOPS ==== GFX-HAYMAKING
import { Beacons } from './render/beacons.ts'; // ==== LIVEOPS ==== GFX-BEACONS
import { Ancient } from './render/ancient.ts'; // ==== LIVEOPS ==== GFX-ANCIENT
import { Ruins } from './render/ruins.ts'; // ==== LIVEOPS ==== GFX-RUINS
import { Ponds } from './render/ponds.ts'; // ==== LIVEOPS ==== GFX-PONDS
import { Tarns } from './render/tarns.ts'; // ==== LIVEOPS ==== GFX-TARNS
import { Heather } from './render/heather.ts'; // ==== LIVEOPS ==== GFX-HEATHER
import { StoreGoods } from './world/store-goods.ts'; // ==== ITEMS ==== GFX-7 goods on crates
import { ShopAwning } from './world/shop-awning.ts'; // ==== ITEMS ==== GFX-31 an open stall looks like a shop
import { CarryLoad } from './actors/carry-load.ts'; // ==== ITEMS ==== GFX-9 load on the back
import { RemotePacks } from './actors/remote-packs.ts'; // ==== ITEMS ==== GFX-11 other players' packs
import { CaravanView } from './world/caravan-view.ts'; // ==== ITEMS ==== GFX-13 village caravans
import { CartLoad } from './world/cart-load.ts'; // ==== ITEMS ==== GFX-14 the cart shows its load
import { BuildDamage } from './world/build-damage.ts'; // ==== ITEMS ==== GFX-18 damaged buildings show it
import { WorkTrace } from './world/work-trace.ts'; // ==== ITEMS ==== GFX-21 work leaves a trace
import { ItemMoment } from './fx/item-moment.ts'; // ==== ITEMS ==== GFX-22 item moments in the world
import { FireCook } from './fx/fire-cook.ts'; // ==== ITEMS ==== GFX-29 what cooks on the fire
import { StowedKit } from './actors/stowed-kit.ts'; // ==== ITEMS ==== GFX-23 the kit on the body
import { QuiverLook } from './actors/quiver-look.ts'; // ==== ITEMS ==== GFX-24 a quiver that shows your arrows
import { WorkYard } from './world/work-yard.ts'; // ==== ITEMS ==== GFX-25 the workshop yard shows the job
import { HubStall } from './world/hub-stall.ts'; // ==== ITEMS ==== GFX-26 the exchange hub shows what is for sale
import { HubRack } from './world/hub-rack.ts'; // ==== ITEMS ==== GFX-27 the hub rack: gear for sale
import { HubCrates } from './world/hub-crates.ts'; // ==== ITEMS ==== GFX-28 your goods wait at the hub
import { FreightWait } from './world/freight-wait.ts'; // ==== ITEMS ==== GFX-32 freight waits for a hauler
import { OrderBoard } from './world/order-board.ts'; // ==== ITEMS ==== GFX-33 work orders on the village notice board
import { PriceSlate } from './world/price-slate.ts'; // ==== ITEMS ==== GFX-34 the market price slate
import { TradeLights } from './world/trade-lights.ts'; // ==== ITEMS ==== GFX-35 trade lights at night
import { HomeRack } from './world/home-rack.ts'; // ==== ITEMS ==== GFX-37 your tools on the rack at home
import { GearStand } from './world/gear-stand.ts'; // ==== ITEMS ==== GFX-38 the armour stand at home
import { CrateFull } from './world/crate-full.ts'; // ==== ITEMS ==== GFX-39 a full crate shows it
import { CrateLock } from './world/crate-lock.ts'; // ==== ITEMS ==== GFX-40 a crate shows who can open it
import { StallTill } from './world/stall-till.ts'; // ==== ITEMS ==== GFX-41 the stall till shows its takings
import { StationBroken } from './world/station-broken.ts'; // ==== ITEMS ==== GFX-42b a broken workbench says so
import { RepairFresh } from './world/repair-fresh.ts'; // ==== ITEMS ==== GFX-42c a fresh repair shows, then weathers in
import { HotbarWear } from './ui/panels/items-hotbar-wear.ts'; // ==== ITEMS ==== GFX-47 the hotbar shows tool condition (?hotbarwear=0 off)
import { HubWanted } from './world/hub-wanted.ts'; // ==== ITEMS ==== GFX-30 what the hub buys
import { HeldLook } from './actors/held-look.ts'; // ==== ITEMS ==== GFX-15 held tool quality and wear
import { GearWear } from './actors/gear-wear.ts'; // ==== ITEMS ==== GFX-16 worn gear shows its wear
import { RemoteHeld } from './net/remote-held.ts'; // ==== ITEMS ==== GFX-17 other members' tools and wear
// ==== WORLD end ====

setLocale(getLocale());
installZoomLock(document.body);
const ambience = new Ambience();
const sfx = new Sfx();
sfx.unlockOnGesture();
const audioLabMode = new URLSearchParams(location.search).get('audiolab') === '1'; if (audioLabMode) void import('./audio/lab').then(m => m.mountAudioLab(sfx, ambience, getLocale()));
// AudioLab owns its preview gestures; do not start game music behind it.
if (!audioLabMode) window.addEventListener(
  'pointerdown',
  () => {
    void ambience.ensure().then(() => ambience.startMusic(0));
  },
  { once: true },
);

const stepLast = { x: 0, z: 0 };
let stepClock = 0;
let prevHudAim = false;
const flashEl = document.createElement('div');
flashEl.className = 'lightning-flash';
document.body.appendChild(flashEl);
document.addEventListener(
  'pointerdown',
  (e) => {
    if ((e.target as Element | null)?.closest?.('button, [role="button"]')) ambience.click();
  },
  { passive: true, capture: true },
);

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
const uiRoot = document.querySelector<HTMLElement>('#ui-root')!;
const HERO_LOOK_KEY = 'tf.heroLook.v1';
function storedHeroLook(): Record<string, unknown> | undefined {
  try {
    const raw = localStorage.getItem(HERO_LOOK_KEY);
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}
/** Online play (protocol v2) boots into the server's world: same seed and map, no solo autosave in either direction. */
/** S1: title, who is playing, character creator, new world / join. Automated browsers skip it (see titleWanted). */
const start = titleWanted() ? await runStartFlow() : { profile: null, store: localStorage as Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, online: true };
let startProfile = start.profile;
try { useHintsOf(localStorage, startProfile?.id); } catch { /* blocked storage */ } // ==== LEAD ==== S-e17e9e9 one-time hints belong to the person who starts
let activeAppearance = startProfile ? decodeAppearance(startProfile.app) ?? undefined : undefined;
const netWorld = start.online && typeof localStorage !== 'undefined' && start.store.getItem('tf_room') ? readNetWorld() : null;
// ==== WORLD begin ====
const worldQ = new URLSearchParams(location.search);
const worldV = bootWorldV({ net: netWorld, url: worldQ.get('world') ?? (worldQ.has('golden') ? '2' : null), last: lastPlayedWorld(), hasV1Save: !!(await newestAutosaveCode(1).catch(() => null)), automated: navigator.webdriver || worldQ.has('bench') }); // T-36 A4: new worlds v2, family v1 saves stay v1; M1c ?golden = v2
if (!netWorld && (worldQ.has('world') || !navigator.webdriver)) setAutosaveWorld(worldV); // own save slot per version
// ==== WORLD end ====
{ const j = new URLSearchParams(location.search).get('jac'); setCompanionFeature(j === '1' || (j !== '0' && navigator.webdriver === true)); } // ==== LEAD ==== owner 2026-12-07: Jacqueline off for players (e2e keep her; ?jac=0 / ?jac=1)
let game = createGame({ worldV, seed: netWorld?.seed ?? 42, mapId: netWorld?.mapId ?? 'moontrail', heroLook: startProfile ? lookOf(startProfile) : storedHeroLook() });
/** The chosen player's name, look and controls win over whatever an old save says. */
function applyStartProfile() {
  if (!startProfile) return;
  game.command({ type: 'setHeroLook', look: lookOf(startProfile) });
  game.state.nickname = startProfile.name; // free names (owner decision 2026-12-03); the old catalog only covers quick phrases
  game.command({ type: 'setControlProfile', profile: startProfile.controls });
  if (identityOf(startProfile).profile === 'child') game.command({ type: 'setProfile', profile: 'child' }); else game.state.parental.profile = 'adult'; // ==== LEAD ==== S-235ca06 the age asked at registration decides every child rule (a solo world started as 'child' even for Dad)
}
let bodyScale = startProfile ? BODY_SCALE[bodyKind(decodeAppearance(startProfile.app) ?? { body: 0 } as never)] : 1;
// ==== GROK begin ====
let restored: Promise<unknown> = Promise.resolve(); // online resume waits for the save restore (parental.profile)
const resumeOnline = () => { // online never hangs: wait for the restore, max 4 s
  if (netWorld) { net.resume(); return; }
  void Promise.race([restored.catch(() => {}), new Promise((r) => setTimeout(r, 4000))]).then(() => net.resume());
};
// ==== GROK end ====
if (!netWorld && !benchRequested()) {
  restored = restoreAutosave({ command: (c) => game.command(c) }) // ==== GROK ====
    .catch(() => false)
    .then((loaded) => { if (!loaded && start.companion === false) game.command({ type: 'setCompanion', present: false }); }) // ==== LEAD ==== J1: a new solo world starts without her
    .finally(() => {
      applyStartProfile();
      startAutosave(() => game.state, 15_000);
    });
} else applyStartProfile();
const hud = mountHud(uiRoot, game);
// ==== WORLD begin ====
createMapV2(uiRoot, () => game, { toddler: () => startProfile?.kind === 'toddler' || (navigator.webdriver && worldQ.get('kid') === 'toddler'), canSwitchWorld: () => !netWorld && (startProfile?.kind ?? 'adult') === 'adult' && (!navigator.webdriver || worldQ.has('world')) }); // T-36 A3/A4: world map; host switches v1/v2
if (goldenRequested()) void applyGolden(() => game); // M1c: Golden capture mode (?golden=1&cp=&preset=)
// ==== WORLD end ====
const net = new TfClient({
  url: serverUrl(location, (import.meta.env.VITE_TF_SERVER as string | undefined) ?? ''),
  storage: start.store,
  identity: () => {
    if (startProfile) return identityOf(startProfile);
    if (netWorld) {
      try {
        const saved = JSON.parse(localStorage.getItem('tf_identity') ?? 'null');
        if (saved?.name) return saved;
      } catch {
        /* fall through to the local character */
      }
    }
    return {
      name: game.state.nickname || 'Player',
      profile: game.state.parental.profile === 'child' ? 'child' : 'adult',
      char: game.state.player.id === 'jacqueline' ? 'jacqueline' : 'hero',
    };
  },
});
hud.setNet(net);
const leaveOnlineWorld = () => {
  sessionStorage.removeItem(NET_WORLD_KEY);
  location.reload();
};
const online = new OnlineSim(game, net, {
  hostOnlyToast: () => hud.toast('toast.mp_host_only'),
  accept: (base) => {
    if (netWorld && base.seed === netWorld.seed && base.mapId === netWorld.mapId) return true;
    const tries = Number(sessionStorage.getItem('tf_net_tries') ?? '0');
    if (tries < 2) {
      sessionStorage.setItem('tf_net_tries', String(tries + 1));
      sessionStorage.setItem('tf_open_together', '1');
      sessionStorage.setItem(NET_WORLD_KEY, JSON.stringify({ seed: base.seed, mapId: base.mapId }));
      location.reload();
    }
    return false;
  },
});
net.on((e) => {
  if (e.k === 'snap') sessionStorage.removeItem('tf_net_tries');
  if (e.k === 'kicked' || e.k === 'deleted') {
    sessionStorage.setItem(NOTICE_KEY, e.k);
    start.store.removeItem('tf_world');
  }
  const left = e.k === 'room' && !e.room && !!netWorld;
  const gone = e.k === 'error' && e.code === 'no_room' && !!netWorld;
  if (left || gone) leaveOnlineWorld();
});
/** S1: chat, owner world menu, wardrobe (free, any time). */
const s1 = mountS1Ui({ parent: document.body, net, store: start.store });
async function openWardrobe() {
  const sh = mountShell();
  const cur = (startProfile && decodeAppearance(startProfile.app)) || defaultAppearance();
  const r = await openCreator(sh, { name: startProfile?.name ?? game.state.nickname, app: cur, kind: startProfile?.kind ?? 'adult', mode: 'wardrobe', lockName: true });
  sh.close();
  if (!r) return;
  const code = encodeAppearance(r.app);
  activeAppearance = r.app;
  if (startProfile) {
    const kind = startProfile.kind; // ==== LEAD ==== J1 #10: the wardrobe never changes adult / child (the age decides)
    startProfile = { ...startProfile, app: code, kind };
    saveBook(localStorage, upsertProfile(loadBook(localStorage), startProfile));
  }
  bodyScale = BODY_SCALE[bodyKind(r.app)];
  if (character.id === 'hero') character.root.scale.setScalar(bodyScale);
  game.command({ type: 'setHeroLook', look: toHeroLook(r.app) });
  if (net.room) net.setAppearance(code);
}
window.addEventListener('tf:s1', (e) => {
  const what = (e as CustomEvent<string>).detail;
  if (what === 's1chat') s1.openChat();
  else if (what === 's1world') s1.openWorld();
  else if (what === 'wardrobe') void openWardrobe();
});
registerServiceWorker(__TF_BUILD_SHA__);
// ==== LIVEOPS begin ==== KEEP-1: ask the browser to keep this site's storage (offline worlds, world list, player key)
keepStorageAfterFirstTap();
installBrokenWorn(); // S-fdae4b7: red frame + «Сломано» tag on worn / in-hand slots with a broken piece
watchHotbarBroken(() => game.state); // S-700cfb2: the same tag on a hotbar slot whose tool is broken
installChatFold(); // S-31860ac: chat phrases + emoji above the log at 956x440
mountNoticeToasts(net, () => game as never); // S-279a028: the hub tells a Hardcore room's adults when a child was refused; S-920c501 «🧭 Где это?»
watchAdultsOnly(net, { inNetWorld: () => !!netWorld, panel: () => game.state.panel, store: start.store, noticeKey: NOTICE_KEY, leave: leaveOnlineWorld }); // S-5951608
mountAskBring(net, () => game); // S-679472b: tap a thing in a family member's list → «Папа просит: Топор» on their phone
watchProfileReportNote(() => game.state.parental, (k) => hud.toast(k)); // S-13e2433: profile switch says what it did to QA reports
if (import.meta.env.PROD || (navigator.webdriver && localStorage.getItem('tf_e2e_update_check') === '1')) (window as unknown as { __tfUpdate?: unknown }).__tfUpdate = watchUpdateReady({ fetchHead: headOfPage(), toast: (k) => hud.toast(k) }); // S-45da20b
watchServerBusy(net, (k) => hud.toast(k)); // S-c9aa539: the room server is behind → «Сервер перегружен»
{ const toast0 = hud.toast.bind(hud); hud.toast = (k, a) => toast0(k, localizeVillageArgs(k, a, game.state.villages, getLocale() === 'ru' ? 'ru' : 'en')); } // S-4fa11e9: village names in the phone's language
watchSaveVersionLine(() => (getLocale() === 'ru' ? 'ru' : 'en')); // S-1ae49a1: «· сохранения v4» on the menu's version line
// ==== LIVEOPS end ====
mountInstallHint({
  force: new URLSearchParams(location.search).has('pwahint'),
  busy: () => game.state.panel !== null || game.state.dialog !== null || !document.getElementById('tutorial')?.hidden,
});

/** P8 — global error → tappable report toast */
window.onerror = (message, source, lineno, colno, error) => {
  (window as unknown as { __tfLastError?: unknown }).__tfLastError = {
    message: String(message),
    source: source ? String(source) : '',
    lineno: lineno ?? 0,
    colno: colno ?? 0,
    stack: error?.stack ? String(error.stack).slice(0, 2000) : '',
  };
  hud.showErrorReportToast();
  return false;
};
window.addEventListener('unhandledrejection', (ev) => {
  const reason = (ev as PromiseRejectionEvent).reason;
  (window as unknown as { __tfLastError?: unknown }).__tfLastError = {
    message: reason instanceof Error ? reason.message : String(reason),
    source: 'unhandledrejection',
    lineno: 0,
    colno: 0,
    stack: reason instanceof Error && reason.stack ? reason.stack.slice(0, 2000) : '',
  };
  hud.showErrorReportToast();
});
const deskState = createControlState();
// ==== LEAD begin ==== PC input: keyboard/mouse(pointer lock)/gamepad, remappable (client/src/input/*)
const desktop = new DesktopInput(canvas, deskState, {
  command: (c) => game.command(c),
  panel: () => game.state.panel,
  hotbarIndex: () => game.state.hotbarIndex,
  hotbarCount: () => game.state.hotbar.length,
  mounted: () => !!game.state.player.mounted,
  aiming: () => !!game.state.player.aiming,
});
// ==== LEAD end ====

/** Expose early so headless evidence shots can open panels even if GL init retries. */
(window as unknown as { __tf: { state: typeof game.state; command: (cmd: unknown) => void; tick: typeof game.tick } }).__tf = {
  get state() {
    return game.state;
  },
  command(cmd) {
    game.command(cmd as Parameters<typeof game.command>[0]);
  },
  tick(dt = 1 / 30) {
    game.tick(dt);
  },
};

let renderer: THREE.WebGLRenderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: window.devicePixelRatio < 2, // ==== LEAD ==== perf: MSAA only on low-density screens (phones render at 2× already)
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: false,
    preserveDrawingBuffer: false, // ==== LEAD ==== perf: iOS paid a full-screen copy per frame; captures render a fresh frame (render/capture.ts)
  });
} catch (err) {
  console.warn('WebGL init failed, retrying soft', err);
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'low-power',
    preserveDrawingBuffer: false, // ==== LEAD ==== perf
  });
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18; // warm, juicy Valheim-lite grade
renderer.setClearColor(0xc8daf0, 1);

const gl = renderer.getContext();
if (memRequested()) instrumentGl(gl);
initAssetLoader(renderer);
trackModelLoads();
const forceGpuPath = new URLSearchParams(location.search).has('gpu');
const isSoftware =
  !forceGpuPath &&
  (/swiftshader|llvmpipe|software/i.test(String(gl.getParameter(gl.RENDERER) || '')) ||
    navigator.userAgent.includes('HeadlessChrome'));
installFilmGrade(renderer, location.search); // ==== ITEMS ==== GFX-1: ACES + film grade in the tone mapping (0 passes / draws); ?grade=0 off
installCloudShadows(location.search); // ==== ITEMS ==== GFX-5: cloud shade drifting over the land (sun light only, 0 draws); ?clouds=0 off
installSnowline(location.search); // ==== LIVEOPS ==== GFX-SNOWLINE: snow on the high ridge, line moves with rain/sun (0 draws); ?snow=0 off

let composer: EffectComposer | null = null;
let ssaoPass: SSAOPass | null = null;
let bloomPass: UnrealBloomPass | null = null;
let contrastPass: ShaderPass | null = null;

const drawGov = new DrawGovernor();
const shadowKeep = createShadowKeep(); // ==== LIVEOPS ==== GFX-SHADOW-KEEP: trim cheap shadow casters before the governor kills all shadows
const autoQ = new AutoQuality();
let autoQChanging = false;
let dynLiteOn = false;
let dynLiteSaved: { r: number; b: number; g: number; w: number } | null = null;
const dynRes = new DynRes(Math.min(window.devicePixelRatio, 2));
if (new URLSearchParams(location.search).get('lite') === '0') dynRes.liteAfter = Infinity; // ==== LEAD ==== A/B: stage 2 off // ==== LEAD ==== owner: better quality, not worse — keep High, move only density
let craftFace: number | null = null; // ==== LEAD ==== CRAFT-2
queueMicrotask(() => setCaptureRenderer(() => renderer.render(scene, camRig.camera))); // ==== LEAD ==== perf: screenshots render a fresh frame
queueMicrotask(() => installLanternLights(scene, camRig.camera, () => game.state)); // ==== LEAD ==== S-6376c66 owner: lanterns light the ground on High / Ultra
if (/[?&](probe|census)=1\b/.test(location.search) || navigator.webdriver) queueMicrotask(() => setCensus(scene, camRig.camera)); // ==== LEAD ==== perf census (measurement only) // ==== LEAD ==== owner 2026-12-07: automatic tier changes keep governed shadows off
/** Frame-time auto tiers: not on software GL (already minimal) and not under automation unless asked (?autoq=1). */
const autoQActive = !isSoftware && (!navigator.webdriver || new URLSearchParams(location.search).has('autoq'));
let lastGovQuality = '';

installHeightFog();

/** R5 lighting/atmosphere (valley fog, golden-hour palette, fire glow, softer sun shadows): off on Low and in battery saver. */
const fireWorld = new THREE.Vector3();
function atmosphereOn(): boolean {
  return gfx.p.atmosphere;
}

let baseExposure = 1.16;
let composerActive = false;
const sunScreen = new THREE.Vector3();
function applyQuality() {
  const q = game.state.quality;
  if (q !== lastGovQuality) {
    if (!autoQChanging) drawGov.resetShadows(); // ==== LEAD ==== an automatic step down must not switch shadows back on (recompile hitch)
    autoQ.reset(performance.now());
  }
  lastGovQuality = q;
  const p = profileFor(q, { software: isSoftware, saver: game.state.batterySaver, dpr: window.devicePixelRatio });
  gfx.p = p;
  fx.groundDetail.value = p.groundDetail;
  setGrassDensity(grass, p.grassDensity);
  setGrassFade(p.grassFade, p.grassFade + 25);
  fx.waterQ.value = p.water;
  atmosphere.heightFog.value = p.atmosphere ? 1 : 0;
  renderer.shadowMap.enabled = p.shadows && !drawGov.shadowGoverned;
  // Three r16x+: PCFSoftShadowMap removed — PCFShadowMap is the soft-filtered path
  if (renderer.shadowMap.enabled) renderer.shadowMap.type = THREE.PCFShadowMap;
  sky.sun.shadow.radius = p.atmosphere ? 4.5 : 2.5;
  sky.sun.shadow.blurSamples = p.atmosphere ? 16 : 8;
  { // ==== LEAD ==== owner bench 2026-12-07: Medium p95 27 ms — the shadow pass redraws the scene; Medium gets a 1024 map
    const want = p.q === 'medium' ? 1024 : 2048;
    if (sky.sun.shadow.mapSize.x !== want) { sky.sun.shadow.mapSize.set(want, want); sky.sun.shadow.map?.dispose(); (sky.sun.shadow as { map: unknown }).map = null; }
  }
  baseExposure = q === 'low' ? 1.12 : q === 'medium' ? 1.16 : q === 'ultra' ? 1.22 : 1.2;
  const tierKey = (p.soft ? 'low' : q) as keyof typeof artDirection.tiers;
  const artTier = artDirection.tiers[tierKey] ?? artDirection.tiers.high;
  const pixelRatio = graphicsRequested(location.search) ? Math.min(p.pixelRatio, artTier.dpr) : p.pixelRatio;
  dynRes.setCap(pixelRatio); // ==== LEAD ==== dynamic resolution: the tier's ratio is the ceiling
  renderer.setPixelRatio(dynRes.current);
  if (graphicsRequested(location.search)) composer?.setPixelRatio(dynRes.current);
  if (ssaoPass) ssaoPass.enabled = p.bloom && !!composer && !!bloomPass;
  if (bloomPass) bloomPass.enabled = p.bloom && !!composer && !!ssaoPass;
  // G170: mild contrast on medium+ (independent of bloom spam)
  setContrastStrength(contrastPass, contrastStrength(q, p.soft));
  ambience.setEnabled(!game.state.audio.muted);
  ambience.setMaster(game.state.audio.master);
}

const scene = new THREE.Scene();
const questSiteMarkers = new QuestSiteMarkers();
scene.add(questSiteMarkers.group);
const sky = createSky(scene);
const nightVision = createNightVision(sky); // ==== LIVEOPS ==== GFX-NIGHTVISION: moonlight by phase, the starless night panorama
const weather = new WeatherFx();
scene.add(weather.group);
const snowfall = new Snowfall(scene, location.search); // ==== LIVEOPS ==== GFX-SNOWFALL: rain falls as snow above the snowline (1 instanced draw while it does); ?snowfall=0 off
const rainbow = new Rainbow(scene, location.search, weather.rainbow); // ==== LIVEOPS ==== GFX-RAINBOW: optical bow round the anti-solar point after rain (replaces the torus look); ?rainbow=0 = old torus
const fogBow = createFogBow(scene); // ==== LIVEOPS ==== GFX-FOGBOW: the white bow in the morning fog / dawn mist (1 draw while it shows)
const fogSky = createFogSky(scene); // ==== LIVEOPS ==== GFX-FOGSKY: in fog the sky is the fog (veil + pale sun), dawn mist on the horizon (1 draw while shown)
const fogWalk = createFogWalk(scene); // ==== LIVEOPS ==== GFX-FOGWALK: fog billows drifting past across the ground in fog / dawn mist (1 draw while shown)
const catspaws = createCatspaws(); // ==== LIVEOPS ==== GFX-CATSPAWS: wind on the lake (gust patches, whitecaps, glassy dawn calm; 1 overlay draw)
const shoreMirror = createShoreMirror(catspaws); // ==== LIVEOPS ==== GFX-SHOREMIRROR: the banks mirrored in the lake (1 overlay draw + a top-down bake near the lake at most every 90 s)
const figureMirror = createFigureMirror(catspaws); // ==== LIVEOPS ==== GFX-FIGUREMIRROR: people, animals and boats near the water mirrored in the lake (1 draw + a figures-only mirrored pass while near)
const riverMirror = createRiverMirror(); // ==== LIVEOPS ==== GFX-RIVERMIRROR: the rivers mirror their banks, trees and bridges (1 overlay draw + a bake round the player near a river)
const caustics = createCaustics(); // ==== LIVEOPS ==== GFX-CAUSTICS: sunlight nets on the shallow lake and river beds (a layer of the one lake overlay, 0 draws)
const wetShore = createWetShore(); // ==== LIVEOPS ==== GFX-WETSHORE: damp sand, swash sheets and drying at the lake's edge (1 draw)
const wetBanks = createWetBanks(); // ==== LIVEOPS ==== GFX-WETBANKS: damp, lapped river banks along the v2 rivers and brooks (1 draw)
const rainSoak = createRainSoak(); // ==== LIVEOPS ==== GFX-RAINSOAK: houses, fences, rocks and trees darken and gloss in rain (material values only, 0 draws)
const eaveDrips = createEaveDrips(); // ==== LIVEOPS ==== GFX-EAVEDRIPS: drops falling from roof eaves in and after rain, splashing below (1 instanced draw)
const roofRain = createRoofRain(); // ==== LIVEOPS ==== GFX-ROOFRAIN: rain bouncing on roofs, storm spray haze, dark drip lines under eaves (2 instanced draws)
const canopyDrip = createCanopyDrip(); // ==== LIVEOPS ==== GFX-CANOPYDRIP: big drops fall from tree crowns in rain and long after it (1 instanced draw)
const rainSteam = createRainSteam(); // ==== LIVEOPS ==== GFX-RAINSTEAM: steam rises from wet roofs, crowns and ground when the sun comes out after rain (1 instanced draw)
const windowSpill = createWindowSpill(); // ==== LIVEOPS ==== GFX-WINDOWSPILL: lit windows glow and throw warm light on the ground at night (2 instanced draws)
const wetGlint = createWetGlint(); // ==== LIVEOPS ==== GFX-WETGLINT: lit windows reflect as long streaks on wet ground at night (1 instanced draw)
const litRain = createLitRain(); // ==== LIVEOPS ==== GFX-LITRAIN: rain shines warm where it falls through a lit window's light at night (1 instanced draw)
const nightLights = createNightLights(); // ==== LIVEOPS ==== GFX-NIGHTLIGHTS: fires and carried lanterns join the windows for wet glints and lit rain (0 draws)
const zodiacal = createZodiacal(scene); // ==== LIVEOPS ==== GFX-ZODIACAL: the zodiacal light on dark moonless nights (1 draw while shown)
const peakClouds = new PeakClouds(scene, location.search); // ==== LIVEOPS ==== GFX-PEAK-CLOUDS: cap/banner clouds on the mountain tops (1 instanced draw, none without high land); ?peakclouds=0 off
const lighthouse = new Lighthouse(scene, location.search); // ==== LIVEOPS ==== GFX-LIGHTHOUSE: Warm Coast lighthouse + rotating beams at night/in bad weather (Florida only); ?lighthouse=0 off
const mangroves = new Mangroves(scene, location.search); // ==== LIVEOPS ==== GFX-MANGROVES: mangroves on the Warm Coast river banks + sea end (Florida v2, 1 instanced draw); ?mangroves=0 off
const windmill = new Windmill(scene, location.search); // ==== LIVEOPS ==== GFX-WINDMILL: Meadow tower mill by windmill_view, sails turn with the wind (Moontrail v2, 3 draws near); ?windmill=0 off
const fields = new Fields(scene, location.search); // ==== LIVEOPS ==== GFX-FIELDS: crop-field patchwork round the Meadow village, wind gusts over the wheat (Moontrail v2, 1 draw); ?fields=0 off
const places = new Places(scene, location.search); // ==== LIVEOPS ==== GFX-PLACES: the named discoveries get their landmark (jetty, reed hide, Marta's table…; v2, 0–2 draws); ?places=0 off
const homesteads = new Homesteads(scene, location.search); // ==== LIVEOPS ==== GFX-HOMESTEADS: kitchen gardens and washing lines round the villages (v2); ?homesteads=0 off
const woodfloor = new WoodFloor(scene, location.search); // ==== LIVEOPS ==== GFX-WOODFLOOR: litter, ferns, stumps, branches under the v2 woods (≤ 7 draws); ?woodfloor=0 off
const riverbanks = new Riverbanks(scene, location.search); // ==== LIVEOPS ==== GFX-RIVERBANKS: boulders with foam and wakes, gravel bars in the v2 rivers (3 draws); ?riverbanks=0 off
const crags = new Crags(scene, location.search); // ==== LIVEOPS ==== GFX-CRAGS: rock outcrops on the steep v2 slopes (2 draws); ?crags=0 off
const mist = new Mist(scene, location.search); // ==== LIVEOPS ==== GFX-MIST: mist on the v2 water at dawn / in fog (1 draw); ?mist=0 off
const wildsigns = new WildSigns(scene, location.search); // ==== LIVEOPS ==== GFX-WILDSIGNS: beaver works on the calm streams; ?wildsigns=0 off
const falls = new Falls(scene, location.search); // ==== LIVEOPS ==== GFX-FALLS: white water and falls on the steep streams; ?falls=0 off
const windthrow = new Windthrow(scene, location.search); // ==== LIVEOPS ==== GFX-WINDTHROW: fallen trees with their root plates in the dense woods; ?windthrow=0 off
const marsh = new Marsh(scene, location.search); // ==== LIVEOPS ==== GFX-MARSH: sedge, pools and wet moss on the low ground by the water; ?marsh=0 off
const hillside = new Hillside(scene, location.search); // ==== LIVEOPS ==== GFX-HILLSIDE: terracettes and slips on the open grassy slopes; ?hillside=0 off
const steppe = new Steppe(scene, location.search); // ==== LIVEOPS ==== GFX-STEPPE: feather grass and wind waves on the dry plain (1 draw); ?steppe=0 off
const horizon = new Horizon(scene, location.search); // ==== LIVEOPS ==== GFX-HORIZON: distant hills and snowy mountains on the horizon (3 draws); ?horizon=0 off
const farLights = createFarLights(scene); // ==== LIVEOPS ==== GFX-FARLIGHTS: hamlet and farm lights on the horizon hills at night (1 draw)
const farSmoke = createFarSmoke(scene); // ==== LIVEOPS ==== GFX-FARSMOKE: hearth smoke over the distant hamlets by day (1 draw)
const springs = new Springs(scene, location.search); // ==== LIVEOPS ==== GFX-SPRINGS: hillside springs, pools and rills (3 draws); ?springs=0 off
const burns = new Burns(scene, location.search); // ==== LIVEOPS ==== GFX-BURNS: old fire scars in the woods (4 draws); ?burns=0 off
const woodcraft = new Woodcraft(scene, location.search); // ==== LIVEOPS ==== GFX-WOODCRAFT: charcoal hearths out of the villages; ?woodcraft=0 off
const quarry = new QuarryLayer(scene, location.search); // ==== LIVEOPS ==== GFX-QUARRY: stone quarries in the hills by the villages; ?quarry=0 off
const riverworks = new Riverworks(scene, location.search); // ==== LIVEOPS ==== GFX-RIVERWORKS: watermills on the rivers; ?riverworks=0 off
const shielings = new Shielings(scene, location.search); // ==== LIVEOPS ==== GFX-SHIELINGS: summer huts on the high pastures; ?shielings=0 off
const haymaking = new Haymaking(scene, location.search); // ==== LIVEOPS ==== GFX-HAYMAKING: hay meadows by the villages; ?haymaking=0 off
const beacons = new Beacons(scene, location.search); // ==== LIVEOPS ==== GFX-BEACONS: hill beacons above the villages; ?beacons=0 off
const ancient = new Ancient(scene, location.search); // ==== LIVEOPS ==== GFX-ANCIENT: stone circles, standing stones, barrows, dolmens; ?ancient=0 off
const ruinsLayer = new Ruins(scene, location.search); // ==== LIVEOPS ==== GFX-RUINS: deserted steadings, ruined towers; ?ruins=0 off
const pondsLayer = new Ponds(scene, location.search); // ==== LIVEOPS ==== GFX-PONDS: village ponds, stock ponds; ?ponds=0 off
const tarnsLayer = new Tarns(scene, location.search); // ==== LIVEOPS ==== GFX-TARNS: mountain tarns in the high hollows; ?tarns=0 off
const heatherLayer = new Heather(scene, location.search); // ==== LIVEOPS ==== GFX-HEATHER: the heather moor on the high ground; ?heather=0 off

let terrain = createTerrain(game, game.state.quality);
let water = createWater(game, sky);
const heroPhys = createHeroPhys(() => game, physFlag(location.search)); // ==== WORLD ==== W-A3 (off without ?phys=1)
(window as unknown as { __tfPhys?: unknown }).__tfPhys = heroPhys.stats; // ==== WORLD ==== W-A3
const logRender = new LogRender(scene); // ==== WORLD ==== W-C1
const fallWarn = new FallWarnRender(scene, (x, z) => game.heightAt(x, z)); (window as unknown as { __tfFallWarn?: FallWarnRender }).__tfFallWarn = fallWarn; // ==== WORLD ==== W33
const logRace = new LogRaceRender(scene, (x, z) => game.heightAt(x, z)); (window as unknown as { __tfLogRace?: LogRaceRender }).__tfLogRace = logRace; // ==== WORLD ==== W41
const contactAO = createContactAO(scene); // ==== LIVEOPS ==== GFX-CONTACT-AO: soft ground shade under trees/rocks/nodes (1 instanced draw)
const canopy = createCanopy(scene); // ==== LIVEOPS ==== GFX-CANOPY: sun shafts between crowns + falling leaves (2 draws)
const skyLife = createSkyLife(scene); // ==== LIVEOPS ==== GFX-SKYLIFE: skeins of geese + dusk murmuration (≤2 draws)
const dryAir = createDryAir(scene); // ==== LIVEOPS ==== GFX-DRY-AIR: dust devils on the steppe + thistledown (≤2 draws)
const meteors = createMeteors(scene); // ==== LIVEOPS ==== GFX-METEORS: shooting stars on clear nights (1 draw while one flies)
const farShowers = createFarShowers(scene); // ==== LIVEOPS ==== GFX-FAR-SHOWERS: rain curtains on the horizon + silent night flashes (1 draw)
const twilight = createTwilight(scene); // ==== LIVEOPS ==== GFX-TWILIGHT: Earth's shadow, Belt of Venus, afterglow (1 draw at dusk/dawn)
const waterLife = createWaterLife(scene); // ==== LIVEOPS ==== GFX-WATERLIFE: rise rings, a leaping fish, dragonflies by the shore (1 draw while alive)
const sunrays = createSunrays(scene); // ==== LIVEOPS ==== GFX-SUNRAYS: crepuscular / antisolar rays at low sun, the mirage on hot afternoons (≤2 draws)
const stormBolts = createStormBolts(scene); // ==== LIVEOPS ==== GFX-STORMBOLTS: the forked channel for each lightning strike (1 draw while lit)
const rainwater = createRainwater(scene); // ==== LIVEOPS ==== GFX-RAINWATER: raindrop rings on water, ground splashes, storm spray (≤2 draws while it rains)
const halos = createHalos(scene); // ==== LIVEOPS ==== GFX-HALOS: 22° halo, sun dogs, the moon's corona on thin-cloud days/nights (1 draw)
const nightsky = createNightsky(scene); // ==== LIVEOPS ==== GFX-NIGHTSKY: crisp real-colour stars, the Milky Way, the sky turning (2 draws at night)
const moon = createMoon(scene); // ==== LIVEOPS ==== GFX-MOON: phases, the real maria and ray craters, earthshine (1 draw at night)
const starfinder = createStarfinder(scene); // ==== LIVEOPS ==== GFX-STARFINDER: constellation figures + RU/EN names when you look up at a clear night (1 draw)
const nightclouds = createNightclouds(scene); // ==== LIVEOPS ==== GFX-NIGHTCLOUDS: moonlit / silhouette clouds at night, passing over the moon (1 draw at night)
const glitter = createGlitter(scene); // ==== LIVEOPS ==== GFX-GLITTER: the sun road / moon road on open water (Cox–Munk glints, 1 draw)
const dewWebs = createDewWebs(scene); // ==== LIVEOPS ==== GFX-DEWWEBS: dew-covered orb webs in the grass at dawn (1 draw)
const dewGrass = createDewGrass(scene); // ==== LIVEOPS ==== GFX-DEWGRASS: dew sheen on the meadow at dawn + the walkers' dark dew trail (1 draw)
setHorseCoatSource(() => game.state); // ==== WORLD ==== WQ3 H1a: horses look like their identity
const crocRipples = new CrocRipples(); scene.add(crocRipples.group); (window as unknown as { __tfCrocRipples?: unknown }).__tfCrocRipples = crocRipples.stats; // ==== WORLD ==== croc dives
const stableView = new StableView(); scene.add(stableView.group); (window as unknown as { __tfStables?: unknown }).__tfStables = stableView.stats; // ==== WORLD ==== WQ3 H1b
const stableUi = mountStableUi(uiRoot, () => game); // ==== WORLD ==== WQ3 H1c stable panel
const horseTrustUi = mountHorseTrustUi(uiRoot); // ==== WORLD ==== WQ3 H2a wild horse trust card
const horseLeadUi = mountHorseLeadUi(uiRoot, () => game); // ==== WORLD ==== WQ3 H5a rope chips
const horseRopes = new HorseRopes(); scene.add(horseRopes.group); (window as unknown as { __tfRopes?: unknown }).__tfRopes = horseRopes.stats; // ==== WORLD ==== WQ3 H5a
const boatView = makeBoatView(() => camRig.camera.position); scene.add(boatView.group); /* ==== LEAD ==== ChatGPT marine art, ?marine16=0 off */ (window as unknown as { __tfBoats?: unknown }).__tfBoats = boatView.stats; // ==== WORLD ==== WQ3 B1
const snowTracks = new SnowTracks(location.search); scene.add(snowTracks.group); // ==== WORLD ==== W87 footprints / hoof prints in the snow, ?tracks=0 off
const puddles = new PuddlesView(location.search); scene.add(puddles.group); // ==== WORLD ==== W103 rain puddles on the v2 roads, ?puddles=0 off
const desireLines = new DesireLines(location.search); // ==== WORLD ==== W110 the family's own worn paths on v1, ?desire=0 off
const boatUi = mountBoatUi(uiRoot, () => game); // ==== WORLD ==== WQ3 B1 boat chips
const tracksChip = mountTracksChip(uiRoot); // ==== WORLD ==== W96 TRACKS-CHIP «whose tracks?»
const roadsideView = new RoadsideView(); scene.add(roadsideView.group); (window as unknown as { __tfRoadside?: unknown }).__tfRoadside = roadsideView.stats; const roadsideUi = mountRoadsideUi(uiRoot, () => game); // ==== WORLD ==== WQ4 A2
const findsView = new FindsView(); scene.add(findsView.group); (window as unknown as { __tfFinds?: unknown }).__tfFinds = findsView.stats; const findsUi = mountFindsUi(uiRoot, () => game); // ==== WORLD ==== T-33 T33a
const travellerView = new TravellerView(); scene.add(travellerView.group); (window as unknown as { __tfTravel?: unknown }).__tfTravel = travellerView.stats; const travellerUi = mountTravellerUi(uiRoot, () => game); // ==== WORLD ==== WQ4 A3, A4
const pastureView = new PastureView(); scene.add(pastureView.group); (window as unknown as { __tfPasture?: unknown }).__tfPasture = pastureView.stats; // ==== WORLD ==== W5a
const rockBurst = new RockBurst(); scene.add(rockBurst.group); (window as unknown as { __tfRockBurst?: unknown }).__tfRockBurst = rockBurst.stats; // ==== WORLD ==== W-C3b
const wallChunks = new WallChunks(); scene.add(wallChunks.group); (window as unknown as { __tfWallChunks?: unknown }).__tfWallChunks = wallChunks.stats; // ==== WORLD ==== W-C3c
let grass = createGrass(
  game,
  isSoftware ? 5000 : game.state.quality === 'ultra' ? 130000 : game.state.quality === 'high' ? 85000 : game.state.quality === 'medium' ? 28000 : 10000,
);
applyGrassArt(grass); // ==== LEAD ==== ChatGPT grass blade art
let trees = createTrees(game, isSoftware ? 40 : 80); // procedural placeholder until Quaternius GLB loads
let reeds = createReeds(game, isSoftware ? 180 : game.state.quality === 'ultra' ? 1100 : game.state.quality === 'high' ? 700 : 400);
let undergrowth = createUndergrowth(game, isSoftware ? 'low' : game.state.quality);
let camp = createCampProps(game);
scene.add(terrain, water, grass, trees, reeds, undergrowth, camp);
const forestAir = new ForestAirLive(scene); // ==== LEAD ==== ChatGPT forest air
const habitat = new HabitatLive(scene); // ==== LEAD ==== ChatGPT habitat plants
const artGfx = new GraphicsArt({ scene, sky, renderer, game, software: isSoftware, enabled: graphicsRequested(location.search) });
const heroBlob = createBlobShadow();
const adamBlob = createBlobShadow();
const jacBlob = createBlobShadow();
scene.add(heroBlob, adamBlob, jacBlob);

function treeColliderRoot(): THREE.Object3D {
  return trees.getObjectByName('tree-colliders') ?? trees.children[0] ?? trees;
}

async function upgradeForest() {
  // Volumetric GLB crowns on every quality tier; only the instance count scales (draw calls stay constant).
  const count = isSoftware ? 70 : game.state.quality === 'ultra' ? 220 : game.state.quality === 'high' ? 160 : game.state.quality === 'medium' ? 120 : 90;
  try {
    const next = await createGlbForest(game, count, renderer);
    scene.remove(trees);
    trees = next;
    scene.add(trees);
    colliders = [terrain, treeColliderRoot(), builds.group, camp];
  } catch (e) {
    console.warn('glb forest', e);
  }
}
upgradeForest();

declare const __TF_BUILD_SHA__: string;

const fauna = new FaunaView();
const builds = new BuildView();
const resources = new ResourceView();
scene.add(fauna.group, builds.group, resources.group);
const storeGoods = new StoreGoods(scene); // ==== ITEMS ==== GFX-7: a crate shows what it holds (4 instanced draws, ?goods=0 off)
const shopAwning = new ShopAwning(scene); // ==== ITEMS ==== GFX-31: a canvas awning over every open player stall, growing with its G-5 tier (4 instanced draws, ?awning=0 off)
const workYard = new WorkYard(scene); // ==== ITEMS ==== GFX-25: inputs held by village jobs and output waiting to be claimed, piled by the workshop (4 instanced draws, ?workyard=0 off)
const hubStall = new HubStall(scene); // ==== ITEMS ==== GFX-26: a trestle table at each exchange hub with the goods of the resting sell orders (5 instanced draws, ?hubstall=0 off)
const hubRack = new HubRack(scene, hubStall); // ==== ITEMS ==== GFX-27: gear lots for sale hang on a rack by the hub table, real tool meshes with their grade / wear (?hubrack=0 off)
const homeRack = new HomeRack(scene); // ==== ITEMS ==== GFX-37: tools in your nearest crate hang on a small rack beside it, broken ones with a red repair tag (?toolrack=0 off)
const gearStand = new GearStand(scene, homeRack); // ==== ITEMS ==== GFX-38: worn gear in your nearest crate dresses a wooden dummy beside it, with its wear look (?gearstand=0 off)
const crateFull = new CrateFull(scene); // ==== ITEMS ==== GFX-39: goods lean and spill around a crate with no free slot (4 instanced draws, ?cratefull=0 off)
const crateLock = new CrateLock(scene); // ==== ITEMS ==== GFX-40: padlock (personal), wooden peg (family) or an open hasp (public) on each crate front (3 instanced draws, ?cratelock=0 off)
const stallTill = new StallTill(scene); // ==== ITEMS ==== GFX-41: a cash box before each open stall, shut when empty, open with coins by the till (3 instanced draws, ?till=0 off)
const stationBroken = new StationBroken(scene); // ==== ITEMS ==== GFX-42b: red repair tag, a split-off board and splinters at each broken bench (2 instanced draws, ?brokenbench=0 off)
const repairFresh = new RepairFresh(scene); // ==== ITEMS ==== GFX-42c: pale new boards on a just-mended bench / wooden wall, darkening over 4 min (1 instanced draw, ?freshwood=0 off)
const hotbarWear = new HotbarWear(); // ==== ITEMS ==== GFX-47
const hubCrates = new HubCrates(scene, hubStall); // ==== ITEMS ==== GFX-28: a crate per member with goods / gear waiting at the hub, tagged in their colour (6 instanced draws, ?hubcrates=0 off)
const freightWait = new FreightWait(scene, hubStall); // ==== ITEMS ==== GFX-32: open freight offers wait by the hearth as pallets with a signpost to the destination (7 instanced draws, ?freight3d=0 off)
const orderBoard = new OrderBoard(scene, hubStall, freightWait); // ==== ITEMS ==== GFX-33: a roofed notice board with a sheet per open work order, seal in the poster's colour, delivery strip, sample (8 instanced draws, ?orderboard=0 off)
const priceSlate = new PriceSlate(scene, hubStall, freightWait, orderBoard); // ==== ITEMS ==== GFX-34: an A-frame chalk slate by every village market, red up / green down / dash per trade good (7 instanced draws, ?slate=0 off)
const tradeLights = new TradeLights(scene, { awning: shopAwning, stall: hubStall, board: orderBoard, slate: priceSlate }); // ==== ITEMS ==== GFX-35: lit lanterns at the trade places dusk→dawn (≤4 instanced draws, none by day, ?tradelights=0 off)
const hubWanted = new HubWanted(scene, hubStall); // ==== ITEMS ==== GFX-30: empty wicker baskets with a sample of each good wanted by the hub's resting buy orders, in front of the table (5 instanced draws, ?hubwanted=0 off)
const carryLoad = new CarryLoad(); // ==== ITEMS ==== GFX-9: what the player carries shows on the back (1 merged mesh, ?load=0 off)
const remotePacks = new RemotePacks(); // ==== ITEMS ==== GFX-11: other players' trade packs show on their avatars
const caravanView = new CaravanView(scene); // ==== ITEMS ==== GFX-13: village caravans walk the world (?caravans=0 off)
const cartLoad = new CartLoad(scene); // ==== ITEMS ==== GFX-14: the cart's goods lie in its bed (1 merged mesh, ?load=0 off)
const buildDamage = new BuildDamage(scene); // ==== ITEMS ==== GFX-18: weathering / cracks / holes over damaged pieces (≤3 instanced draws, ?bdamage=0 off)
const workTrace = new WorkTrace(scene); // ==== ITEMS ==== GFX-21: chips / flakes / stems around worked nodes (≤3 instanced draws, ?worktrace=0 off)
const itemMoment = new ItemMoment(scene, () => character?.root); // ==== ITEMS ==== GFX-22: repair glint + sparks, break chips + puff at the hands (?itemfx=0 off)
const fireCook = new FireCook(scene); // ==== ITEMS ==== GFX-29: a spit / a loaf on a hot stone / a pot on the campfire while a campfire recipe cooks, browning (?firecook=0 off)
const stowedKit = new StowedKit(); // ==== ITEMS ==== GFX-23: hotbar tools not in hand hang at the hip / across the back (?stowkit=0 off)
const quiverLook = new QuiverLook(); // ==== ITEMS ==== GFX-24: a back-left quiver filling with the arrows you carry (?quiver3d=0 off)
const heldLook = new HeldLook(); // ==== ITEMS ==== GFX-15: the held tool's metal shows its grade and wear (?toollook=0 off)
const gearWear = new GearWear(); // ==== ITEMS ==== GFX-16: worn gear fades / scuffs / rusts with its condition (?gearwear=0 off)
const remoteHeld = new RemoteHeld(); // ==== ITEMS ==== GFX-17: other members hold their real tool; their tools and gear show grade and wear (?remoteheld=0 off)
const storyWorld = createStoryWorld(scene, game);
/** Test API (P2): window.__tf — state / command / sceneInfo */
function refreshTfApi() {
  (window as unknown as { __tf: Record<string, unknown> }).__tf = {
    get state() {
      return game.state;
    },
    net,
    online,
    remotePlayers: () => remotePlayers.snapshot(),
    jacRigsVisible: () =>
      (jacq.root.visible ? 1 : 0) + remotePlayers.snapshot().filter((r) => r.char === 'jacqueline').length,
    command(cmd: unknown) {
      const c = cmd as { type: string; x?: number; z?: number; sprint?: boolean };
      // Sticky test moves — main loop otherwise overwrites stick=0 each frame
      if (c.type === 'move') {
        deskState.moveX = c.x ?? 0;
        deskState.moveZ = c.z ?? 0;
        deskState.sprint = !!c.sprint;
      }
      game.command(cmd as Parameters<typeof game.command>[0]);
    },
    tick(dt = 1 / 30) {
      game.tick(dt);
    },
    turnHeroAround(on: boolean) {
      flipHero = on;
      showcaseShot = on;
      camRig.showcase = on ? { dist: 4.0, shift: 0 } : null;
    },
    rigInfo() {
      const describe = (root: THREE.Object3D) => {
        const names: string[] = [];
        const colors = new Set<string>();
        const maps: string[] = [];
        let meshes = 0;
        root.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (o.name) names.push(o.name);
          if (!mesh.isMesh) return;
          meshes++;
          for (const mm of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
            const std = mm as THREE.MeshStandardMaterial;
            if (std.color) colors.add(std.color.getHexString());
            for (const hx of (std.userData?.palette as string[] | undefined) ?? []) colors.add(hx);
            if (std.map) maps.push(mesh.name || 'map');
          }
        });
        return { meshes, names, colors: [...colors].sort(), maps };
      };
      return { hero: describe(character.root), jacqueline: describe(jacq.root), heroId: character.id };
    },
    joints(who: string) {
      const rig = who === 'adam' ? adam : who === 'jacqueline' ? jacq : character;
      return { anim: rig.poser?.anim, speed: rig.poser?.speed ?? 0, angles: rig.poser?.jointAngles() ?? null };
    },
    villagerClips() {
      return game.state.npcs
        .map((n) => ({ id: n.id, clip: npcClip(n), x: n.x, z: n.z, profession: n.profession, cargo: n.cargo?.resource ?? null }))
        .filter((x) => x.clip && x.clip !== 'idle');
    },
    villagerJoints(id: string) {
      const p = fauna.poserOf(id);
      return p ? { anim: p.anim, speed: p.speed, phase: p.phase, angles: p.jointAngles() } : null;
    },
    signposts() {
      return signposts(game.state);
    },
    fxStats() {
      return { ...actionFx.stats, sounds: sfx.log.slice(), strips: { ...strips.stats, byName: { ...strips.stats.byName } } };
    },
    spawnStrip(name: StripName, x: number, y: number, z: number, scale = 1) {
      strips.spawn(name, x, y, z, scale);
    },
    heightAt(x: number, z: number) {
      return game.heightAt(x, z);
    },
    /** G1 shots: pin the camera on one of the five bench spots (camp, forest, lake, village, hill); null releases it. */
    weatherSnap() {
      const rainy = game.state.weather === 'rain' || game.state.weather === 'storm';
      fx.rain.value = game.state.weather === 'storm' ? 1 : rainy ? 0.65 : 0;
      fx.wet.value = rainy ? 1 : 0;
    },
    strike() {
      weather.strike();
    },
    flashLevel: () => weather.flash,
    shotSpot(name: string | null) {
      shotSpot = name ? (pickSpots(game).find((s) => s.name === name) ?? null) : null;
    },
    // ==== LEAD begin ==== e2e free camera: camAt([ex,ey,ez],[tx,ty,tz]) pins the render camera, camAt(null) releases it
    camAt(eye: number[] | null, at?: number[]) { freeCam = eye && at ? { eye, at } : null; },
    // ==== LEAD end ====
    audio() {
      return { ...ambience.probe(), log: ambience.log.slice() };
    },
    screenOf(x: number, y: number, z: number) {
      camRig.camera.updateMatrixWorld();
      const v = new THREE.Vector3(x, y, z).project(camRig.camera);
      return { left: (v.x * 0.5 + 0.5) * window.innerWidth, top: (-v.y * 0.5 + 0.5) * window.innerHeight, inFront: v.z > -1 && v.z < 1 };
    },
    signpostGhosts() {
      return signpostLayer.group.children.filter((c) => c.children.some((g) => g.name === 'signpost-ghost')).length;
    },
    sceneInfo() {
      const info = renderer.info;
      info.reset();
      renderer.render(scene, camRig.camera);
      return {
        shadows: renderer.shadowMap.enabled,
        heightFog: atmosphere.heightFog.value,
        ...gradeState(),
        exposure: renderer.toneMappingExposure,
        groundCover: artGfx.coverStats,
        rain: +fx.rain.value.toFixed(3),
        wet: +fx.wet.value.toFixed(3),
        rainVisible: weather.rain.visible,
        wStorm: sky.uniforms.wStorm?.value,
        wDay: sky.uniforms.wDay?.value,
        skyPanorama: sky.panoramaActive(),
        shadowRadius: sky.sun.shadow.radius,
        fireGlow: fireGlowVisible(),
        toneMapping: renderer.toneMapping,
        pressure: fauna.pressure,
        drawCalls: info.render.calls,
        triangles: info.render.triangles,
        geometries: info.memory.geometries,
        textures: info.memory.textures,
        mapId: game.state.mapId,
        treeBatches: trees.children.filter((c) => (c as THREE.InstancedMesh).isInstancedMesh).length,
      };
    },
    /** P1: GPU memory — GL allocations (with ?mem / ?bench) and the scene's textures/geometries. */
    gpuMem() {
      return gpuMemory(scene, renderer);
    },
    /** P1: texture loader counters (KTX2 / fallbacks / failures / bytes, queue length) */
    assets() {
      return { ...loaderStats, pending: loaderStats.pending(), activeKeys: [...loaderStats.activeKeys] };
    },
    stats() {
      const info = renderer.info;
      return {
        fps: lastFps,
        groundCover: artGfx.coverStats,
        drawCalls: info.render.calls,
        triangles: info.render.triangles,
        geometries: info.memory.geometries,
        textures: info.memory.textures,
        quality: game.state.quality,
      };
    },
    fastForward(days = 1) {
      game.fastForward(days);
    },
    villageHash() {
      return game.villageHash();
    },
    /** distance from the camera to the hero's head (CRAFT-2 lean spec) */ // ==== LEAD begin ====
    cameraHeroDist() {
      const p = game.state.player.position;
      return camRig.camera.position.distanceTo(new THREE.Vector3(p.x, p.y + 1.5, p.z));
    }, // ==== LEAD end ====
    cameraMinCharDist() {
      const cam = camRig.camera.position;
      let best = Infinity;
      for (const b of cameraBodies()) best = Math.min(best, distToBody(cam, b));
      return best;
    },
    goVillageCenter(id = 'lakeside') {
      const v = game.state.villages.find((x) => x.id === id) ?? game.state.villages[0];
      if (!v) return null;
      game.state.player.position.x = v.center.x + 4;
      game.state.player.position.z = v.center.z + 4;
      game.state.player.position.y = game.heightAt(v.center.x, v.center.z) + 1;
      game.state.selectedVillageId = v.id;
      return v.id;
    },
    /** Camera basis from matrixWorld: column 0 = right, −column 2 = forward (Three.js). */
    cameraBasis() {
      // Sync subject + snap boom so probes after __tf.command({look}) match yaw basis
      const p = game.state.player;
      const foot = 0.05;
      character.root.position.set(p.position.x, p.position.y - foot, p.position.z);
      character.root.rotation.y = p.yaw + (character.facingOffset ?? 0);
      character.root.updateMatrixWorld(true);
      camRig.snap(game, character.root, colliders, cameraBodies());
      camRig.camera.updateMatrixWorld(true);
      const e = camRig.camera.matrixWorld.elements;
      const right = new THREE.Vector3(e[0], e[1], e[2]);
      const forward = new THREE.Vector3(-e[8], -e[9], -e[10]);
      right.y = 0;
      forward.y = 0;
      if (right.lengthSq() > 1e-8) right.normalize();
      if (forward.lengthSq() > 1e-8) forward.normalize();
      return {
        right: [right.x, right.y, right.z] as [number, number, number],
        forward: [forward.x, forward.y, forward.z] as [number, number, number],
      };
    },
    /** Inject look delta in screen pixels (swipe right = positive dx). */
    injectLook(dxPx: number, dyPx = 0) {
      hud.controls.lookDx += dxPx * 0.0075;
      hud.controls.lookDy += dyPx * 0.0075;
    },
    tutorialStep(n: number) {
      hud.setTutorialStep(n);
    },
    buildSha() {
      return typeof __TF_BUILD_SHA__ !== 'undefined' ? __TF_BUILD_SHA__ : 'dev';
    },
    game,
    scene,
    counts: () => ({
      animals: game.state.animals.length,
      birds: game.state.animals.filter((a) =>
        ['bird', 'ibis', 'heron', 'pelican', 'flamingo', 'peacock'].includes(a.kind),
      ).length,
      natives: game.state.npcs.length,
      horses: game.state.horses.length,
      trees: trees.children.reduce(
        (n, c) => n + ((c as THREE.InstancedMesh).isInstancedMesh ? (c as THREE.InstancedMesh).count : 0),
        0,
      ),
      resources: game.state.resources.length,
      byKind: game.state.resources.reduce(
        (acc, n) => {
          acc[n.kind] = (acc[n.kind] ?? 0) + 1;
          return acc;
        },
        {} as Record<string, number>,
      ),
    }),
    goNear(kind?: string) {
      const n = game.state.resources.find((r) => r.hp > 0 && (!kind || r.kind === kind));
      if (!n) return null;
      game.state.player.position.x = n.x + 1.2;
      game.state.player.position.z = n.z + 1.2;
      game.state.player.position.y = game.heightAt(n.x, n.z) + 1;
      game.state.player.yaw = Math.atan2(n.x - game.state.player.position.x, n.z - game.state.player.position.z);
      return n.id;
    },
    goLake() {
      const a = game.state.animals.find((x) => x.kind === 'crocodile' || x.kind === 'alligator');
      if (!a) return null;
    game.state.player.position.x = a.x - 6;
    game.state.player.position.z = a.z - 4;
    game.state.player.position.y = game.heightAt(a.x, a.z) + 1;
    game.state.player.yaw = Math.atan2(a.x - game.state.player.position.x, a.z - game.state.player.position.z);
    return a.id;
  },
  goCamp() {
    const c = game.state.camp;
    // Stand just outside the A-frame tent (tent is ~2m deep on pad) so canvas walls
    // don't fill the third-person camera and look like "exploded" brown shards.
    game.state.player.position.x = c.x + 3.4;
    game.state.player.position.z = c.z + 3.2;
    game.state.player.position.y = game.heightAt(game.state.player.position.x, game.state.player.position.z) + 1;
    game.state.player.yaw = Math.atan2(c.x - game.state.player.position.x, c.z - game.state.player.position.z);
    game.state.player.pitch = -0.12;
    game.state.companion.carried = false;
    game.state.companion.x = c.x + 4.2;
    game.state.companion.z = c.z + 2.4;
    game.state.companion.y = game.heightAt(game.state.companion.x, game.state.companion.z);
    game.state.companion.yaw = game.state.player.yaw;
    const jac = game.state.companions.jacqueline;
    if (jac.controller === 'ai') {
      jac.x = c.x + 2.2;
      jac.z = c.z + 4.6;
      jac.y = game.heightAt(jac.x, jac.z);
      jac.yaw = game.state.player.yaw;
      jac.mode = 'follow';
    }
    return true;
  },
  /** Stand in camp facing the showcase grove so green crowns sit above trunks. */
  lookTrees() {
    const c = game.state.camp;
    const ang = 1.05;
    game.state.player.position.x = c.x + Math.sin(ang) * 3.6;
    game.state.player.position.z = c.z + Math.cos(ang) * 3.6;
    game.state.player.position.y = game.heightAt(game.state.player.position.x, game.state.player.position.z) + 1;
    game.state.player.yaw = ang;
    game.state.player.pitch = -0.05; // slight down; short bright crowns fill mid-frame
    return true;
  },
    goVillage(id = 'lakeside') {
      const n = game.state.npcs.find((x) => x.villageId === id) ?? game.state.npcs[0];
      if (!n) return null;
      game.state.player.position.x = n.homeX + 6;
      game.state.player.position.z = n.homeZ + 4;
      game.state.player.position.y = game.heightAt(n.homeX, n.homeZ) + 1;
      game.state.player.yaw = Math.atan2(n.homeX - game.state.player.position.x, n.homeZ - game.state.player.position.z);
      game.state.player.pitch = -0.1;
      return n.villageId;
    },
  };
}
refreshTfApi();

const camRig = new CameraRig();
const mobRender = new MobRender(scene, (x, z) => game.heightAt(x, z));
const dropRender = new DropRender(scene);
const bossRender = new BossRender(scene, (x, z) => game.heightAt(x, z));
// ==== COMBAT begin ====
bossRender.strike.bind((c) => game.command(c));
bossRender.squireChip.bind((c) => game.command(c)); // ==== COMBAT ==== SQ3 the child's Hand over chip
bossRender.bindShake((amp, dur) => camRig.shake(amp, dur));
bossRender.bindDust((kind, x, y, z, n, k) => actionFx.burst(kind, x, y, z, n, k));
bossRender.bindSteps((name, pos) => sfx.play(name as Parameters<Sfx['play']>[0], pos), () => game.waterLevel);
bossRender.sling.bind((c) => game.command(c), () => hud.controls.fireHeld); // RANGED-1 R1 hold Fire = spin
bossRender.bindBody(() => (net.room ? null : startProfile?.kind)); // J1 audit #6 child safety by the chosen player, not by Jacqueline
setPileNames((id) => net.room?.members.find((m) => m.id === id)?.name ?? null); // S-03cb5b1 owner tag on another member's boss pile
// ==== COMBAT end ====
const actionFx = new ActionFx(scene, camRig, sfx);
const strips = new SpriteStrips(scene);
const animalFear = new Map<string, number>();
const signpostLayer = new SignpostLayer();
scene.add(signpostLayer.group);
{
  const tmpV = new THREE.Vector3();
  setHudProjector((x, y, z) => {
    tmpV.set(x, y, z).project(camRig.camera);
    return {
      left: (tmpV.x * 0.5 + 0.5) * window.innerWidth,
      top: (-tmpV.y * 0.5 + 0.5) * window.innerHeight,
      inFront: tmpV.z > -1 && tmpV.z < 1,
    };
  });
}
const projVec = new THREE.Vector3();
const reinPalmTmp = new THREE.Vector3();
const reinPalmTmp2 = new THREE.Vector3();
hud.setProjector((x, y, z) => {
  const cam = camRig.camera;
  cam.updateMatrixWorld();
  projVec.set(x, y, z).applyMatrix4(cam.matrixWorldInverse);
  const behind = projVec.z >= 0;
  projVec.applyMatrix4(cam.projectionMatrix);
  return {
    sx: (projVec.x * 0.5 + 0.5) * window.innerWidth,
    sy: (-projVec.y * 0.5 + 0.5) * window.innerHeight,
    behind,
  };
});
const tapRay = new THREE.Raycaster();
const groundHitAt = (sx: number, sy: number): { x: number; z: number } | null => {
  const cam = camRig.camera;
  cam.updateMatrixWorld();
  tapRay.setFromCamera(
    new THREE.Vector2((sx / window.innerWidth) * 2 - 1, -(sy / window.innerHeight) * 2 + 1),
    cam,
  );
  const o = tapRay.ray.origin;
  const d = tapRay.ray.direction;
  if (d.y > -0.02) return null;
  let prev = 0;
  for (let t = 1; t < 140; t += 1) {
    const x = o.x + d.x * t;
    const z = o.z + d.z * t;
    if (o.y + d.y * t <= game.heightAt(x, z)) {
      const tt = prev + (t - prev) * 0.5;
      return { x: o.x + d.x * tt, z: o.z + d.z * tt };
    }
    prev = t;
  }
  return null;
};
hud.setGroundHit(groundHitAt);
hud.setGroundTap((sx, sy) => {
  const hit = groundHitAt(sx, sy);
  if (!hit) return;
  game.command({ type: 'walkTo', x: hit.x, z: hit.z });
});
composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camRig.camera));
ssaoPass = new SSAOPass(scene, camRig.camera, window.innerWidth, window.innerHeight);
ssaoPass.kernelRadius = 8;
ssaoPass.minDistance = 0.001;
ssaoPass.maxDistance = 0.1;
ssaoPass.enabled = false;
composer.addPass(ssaoPass);
bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.22, 0.4, 0.85);
bloomPass.enabled = false;
composer.addPass(bloomPass);
contrastPass = createContrastPass();
composer.addPass(contrastPass);
composer.addPass(new OutputPass());
applyQuality();


let heroTextures: HeroTextures | undefined;
let adamTextures: AdamTextures | undefined;
const makeHero = () => attachHeroArt(createHeroAdult(game.state.heroLook, activeAppearance), game.state.heroLook); // ==== LEAD ==== ChatGPT hero full-body pilot (?heroart=0 off)
const appearanceKey = () => activeAppearance ? encodeAppearance(activeAppearance) : '';
let flipHero = false;
let showcaseShot = false;
let heroLookKey = JSON.stringify(game.state.heroLook);
let heroAppearanceKey = appearanceKey();
const makeAdam = (tex?: AdamTextures) => (isSoftware ? createAdamCompact(tex) : createAdamCompanion(tex));
let character: CharacterRig = makeHero();
character.root.scale.multiplyScalar(bodyScale);
character.setSlots?.(game.state.player.slots);
scene.add(character.root);
let adam: CharacterRig = makeAdam();
scene.add(adam.root);
/** Jacqueline AI companion mesh (same stylized cast look as player Jacqueline). */
let jacq: CharacterRig = isSoftware ? createHeroCompact(heroTextures) : createHeroStylized(heroTextures);
jacq.root.name = 'char-jacqueline-ai';
scene.add(jacq.root);

const remotePlayers = new RemotePlayers({
  scene,
  makeRig: (char, app) =>
    char === 'jacqueline'
      ? isSoftware
        ? createHeroCompact(heroTextures)
        : createHeroStylized(heroTextures)
      : char === 'adam'
        ? makeAdam(adamTextures)
        : createHeroAdult(app ? toHeroLook(app) : defaultHeroLook(), app ?? undefined),
  makeBlob: createBlobShadow,
});
let jacClaimSent = '';
let jacSyncT = 0;
function handleRoomJacqueline() {
  const room = net.room;
  if (!room) return;
  const meId = net.playerId;
  const ctl = room.companions.jacqueline;
  const mem = room.members.find((m) => m.id === meId);
  if (ctl.controller === 'ai') {
    if (mem && mem.profile === 'child' && mem.char === 'jacqueline' && jacClaimSent !== room.code) {
      jacClaimSent = room.code;
      net.claimJacqueline();
    }
    return;
  }
  if (net.version === 2) return;
  if (ctl.playerId === meId) {
    if (game.state.companions.jacqueline.controller === 'ai') game.command({ type: 'claimJacqueline' });
    return;
  }
  const owner = room.members.find((m) => m.id === ctl.playerId);
  const pose = owner ? net.poseOf(owner.id) : null;
  game.command({
    type: 'serverJacqueline',
    online: !!owner?.online,
    x: pose?.x,
    y: pose ? pose.y - 1 : undefined,
    z: pose?.z,
    yaw: pose?.yaw,
  });
}
net.on((e) => {
  if (e.k === 'room' || e.k === 'claimed') handleRoomJacqueline();
  if (e.k === 'said') {
    const text = phraseFromKey(e.key, getLocale() === 'en' ? 'en' : 'ru');
    if (text && e.id !== net.playerId) hud.remoteSay(e.id, text);
  }
});
/** After the one-time reload into the server's world the player lands on the Together panel (code, Share, members). */
if (netWorld && sessionStorage.getItem('tf_open_together')) {
  sessionStorage.removeItem('tf_open_together');
  game.command({ type: 'openPanel', panel: 'together' });
}
/** Invite link ?room=CODE: enter that room at once, then clean the address so a reload does not join twice. */
const inviteCode = roomFromSearch(location.search);
if (new URLSearchParams(location.search).has('room')) {
  const u = new URL(location.href);
  u.searchParams.delete('room');
  history.replaceState(null, '', u.pathname + (u.search || '') + u.hash);
}
if (inviteCode && !(netWorld && start.store.getItem('tf_room') === inviteCode)) {
  net.joinRoom(inviteCode);
  game.command({ type: 'openPanel', panel: 'together' });
} else if (start.online) resumeOnline(); // ==== GROK ====
setInterval(() => net.heartbeat(), 10_000);
setInterval(() => {
  if (!net.room) return;
  const pp = game.state.player;
  net.sendPose({ x: pp.position.x, y: pp.position.y, z: pp.position.z, yaw: pp.yaw, anim: pp.anim, mounted: pp.mounted });
}, 100);

let heroEpoch = 0;
// companions stand next to the hero at start: part of the start scene
const charTex = (file: string) => loadTexture(`./assets/characters/${file}`, { priority: 'core' });
// Stylized procedural rigs (Quaternius GLB skins fragment with armature×100 — keep loaders in actors/ for later).
Promise.all([
  charTex('jacqueline-portrait.png'),
  charTex('jacqueline-shirt.jpg'),
  charTex('jacqueline-jeans.jpg'),
  charTex('jacqueline-cast.jpg'),
])
  .then(([face, shirt, jeans, cast]) => {
    heroTextures = { face, shirt, jeans, cast };
    scene.remove(jacq.root);
    jacq = isSoftware ? createHeroCompact(heroTextures) : createHeroStylized(heroTextures);
    jacq.root.name = 'char-jacqueline-ai';
    scene.add(jacq.root);
  })
  .catch((err) => console.warn('hero textures', err));

Promise.all([
  charTex('adam-portrait.png'),
  charTex('companion-tee.jpg'),
  charTex('companion-trousers.jpg'),
])
  .then(([face, shirt, pants]) => {
    adamTextures = { face, shirt, pants };
    scene.remove(adam.root);
    adam = makeAdam(adamTextures);
    scene.add(adam.root);
  })
  .catch((err) => console.warn('adam textures', err));

// Collide camera with trunks / terrain / buildings — crowns stay translucent & non-blocking
let colliders: THREE.Object3D[] = [terrain, treeColliderRoot(), builds.group, camp];
let mapEpoch = `${game.state.mapId}-${game.state.quality}`;

function rebuildWorld() {
  scene.remove(terrain, water, grass, trees, reeds, undergrowth, camp);
  terrain.geometry.dispose();
  terrain = createTerrain(game, game.state.quality);
  water = createWater(game, sky);
  grass = createGrass(
    game,
    isSoftware ? 5000 : game.state.quality === 'ultra' ? 130000 : game.state.quality === 'high' ? 85000 : game.state.quality === 'medium' ? 28000 : 10000,
  );
  applyGrassArt(grass); // ==== LEAD ====
  trees = createTrees(game, isSoftware ? 40 : 80);
  reeds = createReeds(game, isSoftware ? 180 : game.state.quality === 'ultra' ? 1100 : game.state.quality === 'high' ? 700 : 400);
  undergrowth = createUndergrowth(game, isSoftware ? 'low' : game.state.quality);
  camp = createCampProps(game);
  scene.add(terrain, water, grass, trees, reeds, undergrowth, camp);
  colliders = [terrain, treeColliderRoot(), builds.group, camp];
  mapEpoch = `${game.state.mapId}-${game.state.quality}`;
  applyQuality();
  if (isSoftware) sky.sun.castShadow = false;
  upgradeForest();
}

function rebuildHero() {
  heroEpoch++;
  scene.remove(character.root);
  releaseHeroArt(character); // ==== LEAD ====
  disposeRig(character);
  if (game.state.player.id === 'hero') {
    character = makeHero();
    heroLookKey = JSON.stringify(game.state.heroLook);
    heroAppearanceKey = appearanceKey();
  } else {
    character = isSoftware ? createHeroCompact(heroTextures) : createCharacter('jacqueline', heroTextures);
  }
  character.id = game.state.player.id;
  if (game.state.player.id === 'hero') character.root.scale.multiplyScalar(bodyScale);
  character.setSlots?.(game.state.player.slots);
  gearPulse = '';
  toolPulse = '';
  offhandPulse = '';
  scene.add(character.root);
}

/** Soft-fade a companion when they sit between the camera and the hero. */
function cameraBodies(): CameraBody[] {
  const st = game.state;
  const out: CameraBody[] = [];
  for (const n of st.npcs) out.push({ x: n.x, y: n.y, z: n.z, h: n.role === 'child' || n.profession === 'child' ? 1.15 : 1.85 });
  for (const h of st.horses) if (!h.mounted) out.push({ x: h.x, y: h.y, z: h.z, h: 1.9 });
  const px = st.player.position.x;
  const pz = st.player.position.z;
  for (const a of st.animals) {
    if (['bird', 'ibis', 'heron', 'pelican', 'flamingo', 'peacock'].includes(a.kind)) continue;
    if (Math.hypot(a.x - px, a.z - pz) < 14) out.push({ x: a.x, y: a.y, z: a.z, h: 1.0 });
  }
  const c = st.companion;
  if (!c.carried) out.push({ x: c.x, y: c.y, z: c.z, h: 1.2 });
  const jac = st.companions.jacqueline;
  if (jac.present !== false && (jac.controller === 'ai' || (jac.controller === 'player' && !jac.online))) out.push({ x: jac.x, y: jac.y, z: jac.z, h: 1.8 });
  return out;
}

const FADE_START = 3.0;
const shotDir = new THREE.Vector3();
function fadeNearBodies(cam: THREE.Vector3) {
  const tmp: CameraBody = { x: 0, y: 0, z: 0, h: 0 };
  const ride = fauna.riddenMesh();
  fauna.eachBody((g, x, y, z, h) => {
    // H16: ridden horse stays opaque so seat/rein contact frames are readable
    if (ride && g === ride) {
      setBodyOpacity(g, 1);
      return;
    }
    tmp.x = x;
    tmp.y = y;
    tmp.z = z;
    tmp.h = h;
    const d = distToBody(cam, tmp);
    const op = d >= FADE_START ? 1 : Math.max(0.28, 0.28 + 0.72 * ((d - MIN_CHARACTER_DIST) / (FADE_START - MIN_CHARACTER_DIST)));
    setBodyOpacity(g, op);
  });
}


/**
 * Fit the game to the real visible screen (Claude fix — owner: "only part of the screen is visible").
 * iOS Safari reports stale innerWidth/innerHeight right after rotation and can leave the page scrolled,
 * so we measure the #app box itself, re-measure a few times after rotation, and reset any scroll offset.
 */
function resize() {
  const app = document.getElementById('app');
  const r = app?.getBoundingClientRect();
  const w = Math.max(1, Math.round(r && r.width > 0 ? r.width : window.innerWidth));
  const h = Math.max(1, Math.round(r && r.height > 0 ? r.height : window.innerHeight));
  renderer.setSize(w, h, false);
  camRig.resize(w, h);
  composer?.setSize(w, h);
  ssaoPass?.setSize(w, h);
  bloomPass?.resolution.set(w, h);
  if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
}
let fitTimers: number[] = [];
function fitSoon() {
  resize();
  fitTimers.forEach((id) => clearTimeout(id));
  fitTimers = [120, 350, 800].map((ms) => window.setTimeout(resize, ms));
}
window.addEventListener('resize', fitSoon);
window.addEventListener('orientationchange', fitSoon);
window.visualViewport?.addEventListener('resize', fitSoon);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) fitSoon();
});
fitSoon();
applyQuality();

// (hotkeys moved to client/src/input: bindings.ts / dispatch.ts / controls.ts)

let yaw = game.state.player.yaw;
let pitch = game.state.player.pitch;
let frames = 0;
let fpsWall = performance.now();
let lastFps = 0;
let last = performance.now();
let toolPulse = '';
let adamGestureToolBusy = false; // ==== L2 review: tracked actual prop assignment, conservative after remount ====
let gearPulse = '';
let offhandPulse = '';
let lastAudioMuted = game.state.audio.muted;
let lastAudioMaster = game.state.audio.master;
let lastFrameAt = 0;
const TARGET_SAVER_MS = 1000 / 30;

// ==== LEAD begin ==== BUG (found in the owner's iPhone bench, 2026-12-09: 20 FPS flat, render scale 1, grass 40 %, music off): the page going to the
// background (a notification, another tab, a lock-screen blink) switched Battery Saver ON and NOTHING ever switched it off again, so one glance away
// left the whole session at 30 FPS cap / density 1 / soft profile. Now the saver follows its two reasons and ends with them: hidden -> on, visible again
// -> off (unless the battery is low), battery < 20 % and not charging -> on, recovered or charging -> off.
let saverHidden = false;
let saverLow = false;
const saverSync = (): void => {
  const want = saverHidden || saverLow;
  if (game.state.batterySaver !== want) game.command({ type: 'setBatterySaver', on: want });
};
document.addEventListener('visibilitychange', () => {
  saverHidden = document.hidden;
  saverSync();
});

if ('getBattery' in navigator) {
  void (navigator as Navigator & { getBattery?: () => Promise<{ level: number; charging: boolean; addEventListener: Function }> })
    .getBattery?.()
    .then((bat) => {
      const check = () => {
        saverLow = bat.level < 0.2 && !bat.charging;
        saverSync();
      };
      check();
      bat.addEventListener('levelchange', check);
      bat.addEventListener('chargingchange', check);
    })
    .catch(() => undefined);
}
// ==== LEAD end ====

let bootDismissed = false;
let shotSpot: Spot | null = null;
let freeCam: { eye: number[]; at: number[] } | null = null; // ==== LEAD ==== e2e free camera (__tf.camAt)
const benchDyn = typeof location !== 'undefined' && new URLSearchParams(location.search).get('dyn') === '1'; // ==== LEAD ==== WD-1: measure WITH dynamic resolution (what play does)
// ==== LEAD begin ==== WD-1 A/B: ?bench=1&off=shadow,grass,undergrowth,trees,reeds,water,chars hides one cost at a time so the phone shows which one the frame pays for; ?bench=1&ab=1 runs the whole comparison by itself (bench.ts)
let benchOff = typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('off') ?? '').split(',').filter(Boolean) : [];
const shadowLights = new Set<THREE.Light>();
let benchKey = '\u0000';
function applyBenchOff(): void {
  const names = ['grass', 'undergrowth', 'trees', 'reeds', 'lake'];
  scene.children.forEach((o) => { if (names.includes(o.name)) o.visible = true; }); // every top-level group of that name (two 'trees' groups can exist)
  scene.children.forEach((o) => { if (o.name.startsWith('char-') || o.name === 'fauna') o.visible = true; });
  const key = benchOff.join(',');
  if (key !== benchKey) { try { applyQuality(); } catch (e) { console.warn('BENCHOFF applyQuality', String(e)); } } // back to the tier's own values before a new variant's overrides (round 2 changes pixel ratio, shaders, fog, shadow filter)
  if (benchOff.includes('groundfx')) fx.groundDetail.value = 0;
  if (benchOff.includes('waterfx')) fx.waterQ.value = 0;
  if (benchOff.includes('fog')) atmosphere.heightFog.value = 0;
  if (benchOff.includes('shadowlite')) { sky.sun.shadow.radius = 1; sky.sun.shadow.blurSamples = 4; if (sky.sun.shadow.mapSize.x !== 1024) { sky.sun.shadow.mapSize.set(1024, 1024); sky.sun.shadow.map?.dispose(); (sky.sun.shadow as { map: unknown }).map = null; } }
  for (const k of benchOff) { const m = /^px([0-9.]+)$/.exec(k); if (m) renderer.setPixelRatio(Number(m[1])); }
  if (key !== benchKey) { // lights only when the variant changes (a whole-scene traverse every frame would itself cost CPU)
    benchKey = key;
    scene.traverse((o) => { const l = o as THREE.Light; if (l.isLight && (l.castShadow || shadowLights.has(l))) { shadowLights.add(l); l.castShadow = !benchOff.includes('shadow'); } });
  }
  const hide = (n: string) => scene.children.forEach((o) => { if (o.name === n) o.visible = false; });
  for (const k of benchOff) {
    if (k === 'grass' || k === 'undergrowth' || k === 'trees' || k === 'reeds') hide(k);
    else if (k === 'water') hide('lake');
    else if (k === 'chars') scene.children.forEach((o) => { if (o.name.startsWith('char-') || o.name === 'fauna') o.visible = false; });
  }
}
// ==== LEAD end ====
const bench = benchRequested()
  ? new Bench(
      game,
      (q) => {
        game.command({ type: 'setQuality', q });
        applyQuality();
      },
      {
        build: typeof __TF_BUILD_SHA__ === 'string' ? __TF_BUILD_SHA__ : 'dev',
        renderer: String(gl.getParameter(gl.RENDERER) || ''),
        mem: () => gpuMemory(scene, renderer),
        setOff: (o) => { benchOff = o; }, // ==== LEAD ==== WD-1b auto A/B
        applyOff: () => applyBenchOff(), // ==== LEAD ==== WD-1b micro-bench
        renderOnce: () => { applyBenchOff(); renderer.render(scene, camRig.camera); gl.finish(); return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; }, // ==== LEAD ==== WD-1b micro-bench: one render waited for
      },
    )
  : null;
applyScreenArt();


// ==== LEAD begin ==== bounding box of the visible meshes only (no sprites, helpers, hidden gear)
function visibleBox(root: THREE.Object3D): THREE.Box3 | null {
  const out = new THREE.Box3();
  const b = new THREE.Box3();
  let any = false;
  root.updateMatrixWorld(true);
  root.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    b.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
    out.union(b);
    any = true;
  });
  return any ? out : null;
}
// ==== LEAD end ====
function frame(now: number) {
  const cpu0 = performance.now(); // ==== LEAD ==== WD-1: JS time of this frame (bench: CPU- vs GPU-bound)
  if (audioLabMode) return;
  if ((window as unknown as { __tfIdle?: boolean }).__tfIdle) {
    requestAnimationFrame(frame);
    return;
  }
  if (game.state.batterySaver && now - lastFrameAt < TARGET_SAVER_MS) {
    requestAnimationFrame(frame);
    return;
  }
  lastFrameAt = now;
  last = frameStart(now, last); // ==== COMBAT ==== S-e9a221b: a frame stamped before `last` gets dt 0, never negative (first-frame hop)
  const rawMs = now - last;
  const dt = Math.min(0.05, rawMs / 1000);
  last = now;

  if (autoQActive && (!bench || benchDyn) && !game.state.batterySaver) { const nr = dynRes.frame(now, rawMs); if (nr !== null) { renderer.setPixelRatio(nr); if (graphicsRequested(location.search)) composer?.setPixelRatio(nr); } } // ==== LEAD ==== dynamic resolution
  // ==== LEAD begin ==== dynamic resolution stage 2: at the density floor and still slow -> lite shadow filter + ground/water shaders. Owner bench 2026-12-09 (build 8acb421): two
  // hitches of 562 / 841 ms appeared with it (camp, forest), none before: the way back no longer calls applyQuality (a full re-apply) but puts the four values back; ?lite=0 switches stage 2 off for an A/B.
  if (autoQActive && (!bench || benchDyn) && dynRes.lite !== dynLiteOn) {
    dynLiteOn = dynRes.lite;
    const ev = ((window as unknown as { __tfDynLite?: { t: number; on: boolean; ms: number }[] }).__tfDynLite ??= []);
    const t0 = performance.now();
    if (dynLiteOn) {
      dynLiteSaved = { r: sky.sun.shadow.radius, b: sky.sun.shadow.blurSamples, g: fx.groundDetail.value, w: fx.waterQ.value };
      sky.sun.shadow.radius = 2; sky.sun.shadow.blurSamples = 6; fx.groundDetail.value = Math.min(fx.groundDetail.value, 1); fx.waterQ.value = Math.min(fx.waterQ.value, 1);
    } else if (dynLiteSaved) {
      sky.sun.shadow.radius = dynLiteSaved.r; sky.sun.shadow.blurSamples = dynLiteSaved.b; fx.groundDetail.value = dynLiteSaved.g; fx.waterQ.value = dynLiteSaved.w; dynLiteSaved = null;
    }
    ev.push({ t: Math.round(t0), on: dynLiteOn, ms: Math.round((performance.now() - t0) * 10) / 10 });
  }
  // ==== LEAD end ====
  if (autoQActive && !bench && game.state.panel !== 'menu' && !game.state.batterySaver && getGfxMode() === 'auto') {
    const next = autoQ.frame(now, rawMs, game.state.quality);
    if (next) {
      game.command({ type: 'setQuality', q: next });
      autoQChanging = true; applyQuality(); autoQChanging = false; // ==== LEAD ====
    }
  }
  if (game.state.audio.muted !== lastAudioMuted || game.state.audio.master !== lastAudioMaster) {
    lastAudioMuted = game.state.audio.muted;
    lastAudioMaster = game.state.audio.master;
    applyQuality();
  }

  if (`${game.state.mapId}-${game.state.quality}` !== mapEpoch) rebuildWorld();

  desktop.sample();
  // Pull look from sim first so goCamp / __tf.look aren't overwritten by a stale local yaw.
  yaw = game.state.player.yaw;
  pitch = game.state.player.pitch;
  // Swipe right → look turns right
  const lookSense = (game.state.controls?.lookSense ?? 1) * (game.state.player.aiming ? ADS_SENS : 1);
  const lookInvertY = game.state.controls?.invertY ? -1 : 1;
  // ==== LEAD begin ==== touch look: buffered and eased by time so uneven touch events do not twitch the camera
  touchLook.add(hud.controls.lookDx, hud.controls.lookDy);
  const tl = touchLook.take(dt, game.state.player.aiming ? 0.05 : 0.035);
  // ==== LEAD end ====
  { const fr = bossRender.sling.friction(game.state); tl.dx *= fr; tl.dy *= fr; } // ==== COMBAT ==== RANGED-1 R3 touch aim friction (x0.6 near a target)
  yaw -= (tl.dx + deskState.lookDx) * lookSense;
  pitch = Math.max(
    game.state.player.aiming ? -ADS_PITCH : -1.1,
    Math.min(game.state.player.aiming ? ADS_PITCH : 1.1, pitch + (tl.dy + deskState.lookDy) * lookSense * lookInvertY),
  );
  hud.controls.lookDx = deskState.lookDx = 0;
  hud.controls.lookDy = deskState.lookDy = 0;

  let moveX = deskState.moveX;
  let moveZ = deskState.moveZ;
  const stickLive = Math.hypot(hud.controls.stickX, hud.controls.stickZ) > 0.05;
  if (stickLive) {
    moveX = hud.controls.stickX;
    moveZ = hud.controls.stickZ;
  }
  const sprint = hud.controls.sprint || deskState.sprint || hud.controls.autoRun;

  // Soft auto-yaw behind when running mostly forward (disable via controls.autoCam)
  if (game.state.controls?.autoCam && sprint && moveZ > 0.55 && Math.abs(moveX) < 0.25) {
    /* boom already tracks yaw; keep facing travel — no extra yaw yank while strafing */
  }

  const paused = game.state.panel === 'menu' || game.state.panel === 'pause';
  if (!paused) {
    game.command({ type: 'look', yaw, pitch });
    game.command({ type: 'move', x: moveX, z: moveZ, sprint });
    game.command({ type: 'crouch', on: hud.controls.crouch || deskState.crouch });
    if (hud.controls.jump || deskState.jump) {
      game.command({ type: 'jump' });
      hud.controls.jump = deskState.jump = false;
    }
    // A window opened by Action (signpost, dialog...) hides the orb under the finger; the browser may never send pointerup, and a stuck hold re-opened the window every frame.
    if (game.state.panel) hud.controls.actionHold = false;
    if (hud.controls.action || hud.controls.actionHold || deskState.action) {
      game.command({ type: 'action' });
      hud.controls.action = deskState.action = false;
    }
    if (hud.controls.toggleView || deskState.toggleView) {
      const mode = game.state.cameraMode === 'third' ? 'first' : 'third';
      game.command({ type: 'setCameraMode', mode });
      hud.setMode(mode);
      hud.controls.toggleView = deskState.toggleView = false;
    }
    if (hud.controls.swapChar || deskState.swapChar) {
      // Q / swap now toggles carrying Adam
      game.command({ type: 'toggleCarryAdam' });
      hud.controls.swapChar = deskState.swapChar = false;
    }
    if (hud.controls.mount) {
      if (game.state.player.mounted) game.command({ type: 'dismount' });
      else game.command({ type: 'mount' });
      hud.controls.mount = false;
    }
    if (hud.controls.aim) game.command({ type: 'aim', on: true });
    else if (prevHudAim) game.command({ type: 'aim', on: false });
    prevHudAim = hud.controls.aim;
    game.tick(dt);
    heroPhys.update(dt); // ==== WORLD ==== W-A3 ?phys=1: Jolt keeps the hero out of walls, trunks and rocks
  }

  deskState.moveX = deskState.moveZ = 0;
  deskState.sprint = deskState.crouch = false;

  sfx.sync(game.state, camRig.camera.position, camRig.camera.matrixWorld.elements, dt);
  for (const ev of game.drainEvents()) {
    if (!ev.pid || ev.pid === game.state.activeId) character.poser?.impact(ev, game.state.hotbar[game.state.hotbarIndex]);
    sfx.handle(ev, game.state);
    if (ev.type === 'toast') hud.toast(ev.key, ev.args);
    if (ev.type === 'capture') hud.setScore(game.state.captureScore);
    actionFx.handle(ev, game);
    itemMoment.handle(ev, game.state.activeId, (k, x, y, z, n) => actionFx.burst(k, x, y, z, n)); // ==== ITEMS ==== GFX-22
    craftReveal(ev as never); // ==== LEAD ==== CRAFT-2 crafted item moment
    storyWorld.handle(ev);
    rockBurst.handle(ev, (x, z) => game.state.resources.find((r) => r.hp <= 0 && Math.hypot(r.x - x, r.z - z) < 0.5)?.id ?? null); // ==== WORLD ==== W-C3b
    mobRender.handle(ev, game.state);
    { const wt = wire.toastFor(ev); if (wt) hud.toast(wt.key, wt.args); }
    bossRender.handle(ev, game.state);
    strips.handle(ev, game.state.player.position);
    stormBolts.handle(ev, game.state, (x, z) => game.heightAt(x, z)); // ==== LIVEOPS ==== GFX-STORMBOLTS
    if (ev.type === 'fx' && ev.name === 'lightning') {
      weather.strike();
      ambience.thunder(Math.hypot(ev.x - game.state.player.position.x, ev.z - game.state.player.position.z));
    }
  }

  const p = game.state.player;
  camRig.showcase =
    game.state.panel === 'hero' || game.state.panel === 'craft'
      ? game.state.panel === 'craft'
        ? { dist: 4.4, shift: -3.4 } // craft menu covers the right 2/3: hero works in the left third
        : { dist: 3.1, shift: -1.0 }
      : showcaseShot ? { dist: 4.0, shift: 0 } : null;
  if (character.id !== p.id) rebuildHero();
  else if (p.id === 'hero' && (JSON.stringify(game.state.heroLook) !== heroLookKey || appearanceKey() !== heroAppearanceKey)) {
    rebuildHero();
    try {
      localStorage.setItem(HERO_LOOK_KEY, heroLookKey);
    } catch {
      /* storage unavailable */
    }
  }

  // Player.position.y is eye/hip height (ground + 1). Plant feet on terrain.
  const foot = p.crouching ? 0.7 : 1.0;
  // Guard against NaN scales (broken GLB bounds) which black-screen the whole renderer
  const hs = character.root.scale;
  if (![hs.x, hs.y, hs.z].every((v) => Number.isFinite(v) && v > 0)) {
    character.root.scale.set(1, 1, 1);
  }
  character.root.position.set(p.position.x, p.position.y - foot, p.position.z);
  if (p.mounted) character.root.position.y += fauna.riderLift(character.root.scale.y); // ==== LEAD ==== hips on the saddle, not inside the horse
  character.root.rotation.y = p.yaw + (character.facingOffset ?? 0) + (flipHero || game.state.panel === 'hero' ? Math.PI : 0);
  heroBlob.position.set(p.position.x, game.heightAt(p.position.x, p.position.z) + 0.03, p.position.z);
  if (!p.mounted) { const gf = groundFix(terrain, game.heightAt, p.position.x, p.position.z); character.root.position.y += gf; heroBlob.position.y += gf; } // ==== LEAD ==== feet on the DRAWN ground (owner: hero sank into hills)
  camRig.craftLean = p.anim === 'craft' && game.state.cameraMode !== 'first' ? 1 : 0; // ==== LEAD ==== CRAFT-2 camera craft lean
  if (p.anim === 'craft') { const sy = stationYaw(game.state, game.state.craftQueue[0]?.recipeId); if (sy !== null) { craftFace = turnToward(craftFace ?? character.root.rotation.y, sy + (character.facingOffset ?? 0), dt * 6); character.root.rotation.y = craftFace; } else craftFace = null; } else craftFace = null; // ==== LEAD ==== CRAFT-2 work AT the station
  character.setAnim(p.anim);
  character.poser?.setWork(p.work?.t ?? -1, p.work?.cycle ?? 1, game.state.craftQueue[0]?.progress ?? -1);
  { const cj = game.state.craftQueue[0]; character.poser?.setCraft(p.anim === 'craft' && cj ? craftStyle(cj.recipeId) : null, cj?.progress, cj?.duration); character.poser?.setGather(p.work?.kind); } // ==== ITEMS ==== OD-2c
  character.setSlots?.(p.slots);
  carryLoad.update(character.root, game.state.inventory, !!game.state.equipment?.bag, game.state.market?.packs?.[game.state.activeId]?.key); // ==== ITEMS ==== GFX-9/10
  // crafting: the hero holds a hammer while the craft queue runs
  const toolHeld = p.anim === 'craft' ? craftTool(craftStyle(game.state.craftQueue[0]?.recipeId)) : character.poser?.flashTool() ?? game.state.hotbar[game.state.hotbarIndex]; // ==== ITEMS ==== OD-2c tool per craft / repair gesture
  const tool = p.mounted && toolHeld && !MOUNTED_TOOLS.has(toolHeld) ? null : toolHeld; // ==== LEAD ==== a rider does not hold an axe out in front of the horse (acceptance frame 05); weapons stay
  heldLook.update(character.root, game.state, tool); // ==== ITEMS ==== GFX-15
  if (tool !== toolPulse) {
    toolPulse = tool || '';
    character.holdTool(tool);
    adam.holdTool(game.state.companion.helping ? tool : null);
    adamGestureToolBusy = !!(game.state.companion.helping && tool);
  }
  // G178/G189: off-hand lantern at night (adult hero); lantern_week extends dusk
  const liveopsBias = seasonalBias(Date.now(), game.state.mapId);
  if (character.holdOffhand) {
    const wantLantern = shouldHoldOffhandLantern({
      timeOfDay: game.state.timeOfDay,
      rightTool: tool,
      lanternWeek: liveopsBias.lanternWeek,
    });
    const nextOff = wantLantern ? OFFHAND_LANTERN : '';
    if (nextOff !== offhandPulse) {
      offhandPulse = nextOff;
      character.holdOffhand(wantLantern ? OFFHAND_LANTERN : null);
    }
  }
  // G161: worn clothes / bag on the adult hero body
  if (character.wearGear) {
    const eq = game.state.equipment;
    const q = game.state.equipQ;
    const nextGear = [
      eq?.head ?? '',
      eq?.chest ?? '',
      eq?.legs ?? '',
      eq?.hands ?? '',
      eq?.feet ?? '',
      eq?.bag ?? '',
      q?.head?.g ?? '',
      q?.chest?.g ?? '',
      q?.legs?.g ?? '',
      q?.hands?.g ?? '',
      q?.feet?.g ?? '',
      q?.bag?.g ?? '',
    ].join('|');
    if (nextGear !== gearPulse) {
      gearPulse = nextGear;
      const grades = {
        head: q?.head?.g,
        chest: q?.chest?.g,
        legs: q?.legs?.g,
        hands: q?.hands?.g,
        feet: q?.feet?.g,
        bag: q?.bag?.g,
      };
      character.wearGear(eq, grades);
      // G179: Jac AI + Adam show the same wardrobe meshes on their sockets
      jacq.wearGear?.(eq, grades);
      adam.wearGear?.(eq, grades);
    }
  }
  gearWear.update([character.root, jacq.root, adam.root], game.state); // ==== ITEMS ==== GFX-16
  // ==== L2 review: local full-rig cast only, actual simulation positions, no root or gameplay changes ====
  if (cinematicOwnsSpeech()) {
    const cast: CinematicActor[] = [];
    if (character.poser && !p.mounted && game.state.cameraMode !== 'first')
      cast.push({ key: p.id, root: character.root, x: p.position.x, z: p.position.z,
        handsFree: !tool && !toolPulse && !offhandPulse && !game.state.companion.carried });
    const ac = game.state.companion;
    if (adam.poser && !ac.carried)
      cast.push({ key: 'adam', root: adam.root, x: ac.x, z: ac.z, handsFree: !adamGestureToolBusy && !ac.helping });
    const jc = game.state.companions.jacqueline;
    if (jacq.poser && p.id !== 'jacqueline' && jc.controller === 'ai' && jc.claimedBy !== 'server' && jc.present !== false)
      cast.push({ key: 'jacqueline', root: jacq.root, x: jc.x, z: jc.z, handsFree: true }); // current local AI rig receives no holdTool assignment
    setCinematicCast(cast);
  }
  character.update(dt, camRig.camera);
  setArtLite(isSoftware || game.state.quality === 'low' || !!game.state.batterySaver); // ==== LEAD ==== LITE tier: mid-detail ChatGPT art
  syncHeroArt(character, dt); // ==== LEAD ====
  syncHeroV2(character, dt); // ==== LEAD ==== HERO v2 (opt-in) + H13 life layer
  character.setVisibleBody(game.state.cameraMode !== 'first');
  character.root.updateMatrixWorld(true);

  // Adam: follow or ride on shoulders
  const c = game.state.companion;
  adam.setCarried?.(c.carried);
  adam.setAnim(c.anim);
  const as = adam.root.scale;
  if (![as.x, as.y, as.z].every((v) => Number.isFinite(v) && v > 0)) {
    adam.root.scale.set(1, 1, 1);
  }
  if (c.carried) {
    adam.root.position.set(p.position.x, p.position.y + 0.35, p.position.z);
    // ==== LEAD begin ==== Adam sits on the shoulders: half Dad's height, hips at his shoulders, a bit behind the neck
    {
      const key = `${character.root.uuid}|${adam.root.uuid}`;
      if (carryKey !== key && carryRetry-- <= 0) {
        carryRetry = 20; // models may still be loading: measure again in a few frames until the numbers make sense
        adam.root.updateMatrixWorld(true);
        const dad = visibleBox(character.root);
        const kid = visibleBox(adam.root);
        const dadH = dad ? dad.max.y - dad.min.y : 0;
        const sc = adam.root.scale.x;
        const perScale = kid ? (kid.max.y - kid.min.y) / Math.max(1e-3, sc) : 0;
        const feet = kid ? (kid.min.y - adam.root.position.y) / Math.max(1e-3, sc) : 0;
        const dadBase = dad ? dad.min.y - p.position.y : 0;
        const fit = carryFit(dadH, perScale, feet, dadBase);
        (window as unknown as { __tfCarry?: unknown }).__tfCarry = { dadH, perScale, feet, dadBase, sc, fit };
        if (fit) {
          carryKey = key;
          carryFitCache = fit;
          if (carryNatural <= 0) carryNatural = sc;
        }
      }
      if (carryFitCache) {
        adam.root.scale.setScalar(carryFitCache.scale);
        carryLastScale = carryFitCache.scale;
        adam.root.position.set(
          p.position.x - Math.sin(p.yaw) * carryFitCache.back,
          p.position.y + carryFitCache.lift,
          p.position.z - Math.cos(p.yaw) * carryFitCache.back,
        );
      }
    }
    // ==== LEAD end ====
    adam.root.rotation.y = p.yaw + (adam.facingOffset ?? 0);
    adamBlob.position.set(p.position.x, game.heightAt(p.position.x, p.position.z) + 0.03, p.position.z);
    adamBlob.visible = false;
  } else {
    // ==== LEAD begin ==== after the ride put his own scale back (the GLB rig resets it itself, the others do not)
    if (carryLastScale > 0 && Math.abs(adam.root.scale.x - carryLastScale) < 1e-6 && carryNatural > 0) adam.root.scale.setScalar(carryNatural);
    else if (carryLastScale === 0) carryNatural = adam.root.scale.x;
    // ==== LEAD end ====
    // Companion y is already ground height from sim
    adam.root.position.set(c.x, c.y, c.z);
    adam.root.rotation.y = c.yaw + (adam.facingOffset ?? 0);
    adamBlob.visible = true;
    adamBlob.position.set(c.x, c.y + 0.03, c.z);
  }
  adam.update(dt, camRig.camera);
  adam.setVisibleBody(true);
  // G188: companion gear LOD vs camera (local hero stays full)
  {
    const cam = camRig.camera.position;
    const ax = adam.root.position.x;
    const az = adam.root.position.z;
    applyGearLodRoot(adam.root, gearLodLevel(Math.hypot(ax - cam.x, az - cam.z)));
  }
  adam.root.updateMatrixWorld(true);

  // Jacqueline: AI companion until first login; then hidden while she is the player body
  const jac = game.state.companions.jacqueline;
  const jacIsAi = jac.controller === 'ai';
  const jacSleeping = jac.controller === 'player' && !jac.online;
  jacq.root.visible = (jacIsAi || jacSleeping) && jac.claimedBy !== 'server' && jac.present !== false; // ==== LEAD ==== J1
  if (jacq.root.visible) {
    const js = jacq.root.scale;
    if (![js.x, js.y, js.z].every((v) => Number.isFinite(v) && v > 0)) jacq.root.scale.set(1, 1, 1);
    jacq.root.position.set(jac.x, jac.y, jac.z);
    jacq.root.rotation.y = jac.yaw + (jacq.facingOffset ?? 0);
    jacq.setAnim(jacSleeping ? 'idle' : jac.anim);
    jacq.update(dt, camRig.camera);
    jacq.setVisibleBody(true);
    {
      const cam = camRig.camera.position;
      applyGearLodRoot(jacq.root, gearLodLevel(Math.hypot(jac.x - cam.x, jac.z - cam.z)));
    }
    jacq.root.updateMatrixWorld(true);
    jacBlob.visible = true;
    jacBlob.position.set(jac.x, jac.y + 0.03, jac.z);
  } else {
    jacBlob.visible = false;
  }

  if (net.room) {
    jacSyncT += dt;
    if (jacSyncT > 0.5) {
      jacSyncT = 0;
      handleRoomJacqueline();
    }
  }
  // G194: remotes wear the same wardrobe as their state slice
  remotePlayers.sync(net, dt, camRig.camera, (x, z) => game.heightAt(x, z), (id) => remoteGearOf(game.state, id));
  remotePacks.update(scene, remotePlayers.ids, game.state.market?.packs, (id) => !!remoteGearOf(game.state, id)?.equipment?.bag); // ==== ITEMS ==== GFX-11
  remoteHeld.update(scene, remotePlayers.snapshot(), game.state); // ==== ITEMS ==== GFX-17
  stowedKit.update(scene, character.root, remotePlayers.snapshot(), game.state); // ==== ITEMS ==== GFX-23
  quiverLook.update(scene, character.root, remotePlayers.snapshot(), game.state); // ==== ITEMS ==== GFX-24

  // Fade companions that occlude the hero (between camera and player)

  // ==== WORLD begin ==== N3: who the player talks to, night (villagers gesture / sit / doze)
  setVillagerScene(game.state.panel === 'dialog' ? game.state.dialog?.npcId : questSpeaker(), game.state.timeOfDay); // ==== LEAD ==== D-2b the quest line's speaker gestures too
  // ==== WORLD end ====
  // ==== GROK:horseAa begin ==== hide dismissed (unsummoned) mounts like ArcheAge
  fauna.sync(game.state.animals, game.state.horses.filter((h) => h.summoned !== false), game.state.npcs, dt, p.position);
  caravanView.sync(game.state, dt, p.position, game.heightAt); // ==== ITEMS ==== GFX-13
  cartLoad.sync(game.state, p.position); // ==== ITEMS ==== GFX-14
  buildDamage.sync(game.state, p.position); // ==== ITEMS ==== GFX-18
  workTrace.sync(game.state.resources, p.position, (x, z) => game.heightAt(x, z)); // ==== ITEMS ==== GFX-21
  // G207: soft hello when a villager starts waving (Claude N3 ask)
  for (const g of fauna.drainGreetPings()) sfx.play('npc-greet', g);
  // ==== GROK:horseAa end ====
  storyWorld.update(dt, game, camRig.camera, scene);
  for (const a of game.state.animals) {
    const before = animalFear.get(a.id) ?? 0;
    if (a.fear > 2 && before <= 1 && !a.dead) strips.spawn('scare_lines', a.x, a.y + 1.4, a.z);
    animalFear.set(a.id, a.fear);
  }
  resources.sync(game.state.resources, dt, p.position, game.state.nearResourceId);
  forestAir.update(game, performance.now() / 1000, renderer.getPixelRatio(), game.heightAt); // ==== LEAD ====
  habitat.update(game); // ==== LEAD ====
  builds.setGhost(
    game.state.build.selected,
    game.state.build.ghostX,
    game.state.build.ghostY,
    game.state.build.ghostZ,
    game.state.build.rot,
    game.state.build.canPlace,
    game.state.build.mat,
  );
  builds.sync(game.state.builds, game.state.ward.on, game.state.camp, game.state.ward.radius, p.position, game.state, game.heightAt, renderer.info.render.calls);
  storeGoods.sync(game.state, p.position, renderer.info.render.calls, game.heightAt); // ==== ITEMS ==== GFX-7/8
  shopAwning.sync(game.state, p.position, renderer.info.render.calls); // ==== ITEMS ==== GFX-31
  workYard.sync(game.state, p.position, renderer.info.render.calls, game.heightAt); // ==== ITEMS ==== GFX-25
  hubStall.sync(game.state, p.position, renderer.info.render.calls, game.heightAt); // ==== ITEMS ==== GFX-26
  hubRack.sync(game.state, p.position, renderer.info.render.calls, game.heightAt); // ==== ITEMS ==== GFX-27
  homeRack.sync(game.state, p.position, renderer.info.render.calls, game.heightAt); // ==== ITEMS ==== GFX-37
  gearStand.sync(game.state, p.position, renderer.info.render.calls, game.heightAt); // ==== ITEMS ==== GFX-38
  crateFull.sync(game.state, p.position, renderer.info.render.calls, game.heightAt); // ==== ITEMS ==== GFX-39
  crateLock.sync(game.state, p.position, renderer.info.render.calls); // ==== ITEMS ==== GFX-40
  stallTill.sync(game.state, p.position, renderer.info.render.calls, game.heightAt); // ==== ITEMS ==== GFX-41
  stationBroken.sync(game.state, p.position, renderer.info.render.calls); // ==== ITEMS ==== GFX-42b
  repairFresh.sync(game.state, renderer.info.render.calls); // ==== ITEMS ==== GFX-42c
  hotbarWear.sync(game.state); // ==== ITEMS ==== GFX-47 wear look + condition strip on the tool slots (DOM only on a band change)
  hubCrates.sync(game.state, renderer.info.render.calls, game.heightAt); // ==== ITEMS ==== GFX-28
  freightWait.sync(game.state, p.position, renderer.info.render.calls, game.heightAt, game.waterLevel); // ==== ITEMS ==== GFX-32
  orderBoard.sync(game.state, p.position, renderer.info.render.calls, game.heightAt, game.waterLevel); // ==== ITEMS ==== GFX-33
  priceSlate.sync(game.state, p.position, renderer.info.render.calls, game.heightAt, game.waterLevel); // ==== ITEMS ==== GFX-34
  tradeLights.update(game.state, game.heightAt); // ==== ITEMS ==== GFX-35
  hubWanted.sync(game.state, renderer.info.render.calls, game.heightAt); // ==== ITEMS ==== GFX-30

  sky.update(game.state.timeOfDay, character.root.position, atmosphereOn() ? game.state.quality : 'low', game.state.weather);
  nightVision.update(game.state); // ==== LIVEOPS ==== GFX-NIGHTVISION
  updateCloudShadows(dt, game.state.weather, game.state.timeOfDay, game.state.wind); // ==== ITEMS ==== GFX-5
  updateSnowline(dt, game.state.weather, game.state.timeOfDay); // ==== LIVEOPS ==== GFX-SNOWLINE
  weather.update(dt, game.state.weather, character.root.position, game.state.wind, game.state.rainbowT, gfx.p.rainStreaks);
  snowfall.update(weather.rain, game.state.weather, character.root.position, camRig.camera.position, game.state.wind, gfx.p.rainStreaks); // ==== LIVEOPS ==== GFX-SNOWFALL
  rainbow.update(dt, game.state.timeOfDay, game.state.weather, game.state.rainbowT, camRig.camera.position); // ==== LIVEOPS ==== GFX-RAINBOW
  fogBow.update(game.state, camRig.camera.position); // ==== LIVEOPS ==== GFX-FOGBOW
  peakClouds.update(dt, game.state.weather, game.state.quality, `${game.state.seed}|${game.state.mapId}|${game.state.worldV ?? 1}`, (x, z) => game.heightAt(x, z)); // ==== LIVEOPS ==== GFX-PEAK-CLOUDS
  lighthouse.update(dt, game, camRig.camera.position); // ==== LIVEOPS ==== GFX-LIGHTHOUSE
  mangroves.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-MANGROVES
  windmill.update(dt, game); // ==== LIVEOPS ==== GFX-WINDMILL
  fields.update(game); // ==== LIVEOPS ==== GFX-FIELDS
  places.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-PLACES
  homesteads.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-HOMESTEADS
  woodfloor.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-WOODFLOOR
  riverbanks.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-RIVERBANKS
  crags.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-CRAGS
  mist.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-MIST
  wildsigns.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-WILDSIGNS
  falls.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-FALLS
  windthrow.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-WINDTHROW
  marsh.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-MARSH
  hillside.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-HILLSIDE
  steppe.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-STEPPE
  horizon.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-HORIZON
  farLights.update(game.state, horizon.info, camRig.camera.position); // ==== LIVEOPS ==== GFX-FARLIGHTS
  farSmoke.update(game.state, horizon.info, camRig.camera.position); // ==== LIVEOPS ==== GFX-FARSMOKE
  springs.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-SPRINGS
  burns.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-BURNS
  woodcraft.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-WOODCRAFT
  quarry.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-QUARRY
  riverworks.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-RIVERWORKS
  shielings.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-SHIELINGS
  haymaking.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-HAYMAKING
  beacons.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-BEACONS
  ancient.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-ANCIENT
  ruinsLayer.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-RUINS
  pondsLayer.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-PONDS
  tarnsLayer.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-TARNS
  heatherLayer.update(game, camRig.camera.position); // ==== LIVEOPS ==== GFX-HEATHER
  fx.time.value = now / 1000;
  sky.hemi.intensity += weather.flash * 1.8;
  {
    const g = timeGrade(game.state.timeOfDay, game.state.weather);
    renderer.toneMappingExposure = baseExposure * (atmosphereOn() ? g.exposure : 1);
    updateGrade(renderer.domElement, atmosphereOn(), g);
    let glow: { x: number; y: number } | null = null;
    let glowK = 0;
    if (gfx.p.bloom && game.state.weather !== 'storm') {
      sunScreen.copy(sky.celestial).project(camRig.camera);
      if (sunScreen.z < 1 && Math.abs(sunScreen.x) < 1.6 && Math.abs(sunScreen.y) < 1.6) {
        glow = { x: (sunScreen.x * 0.5 + 0.5) * window.innerWidth, y: (-sunScreen.y * 0.5 + 0.5) * window.innerHeight };
        const day = Math.max(0, Math.sin((game.state.timeOfDay - 0.25) * Math.PI * 2));
        glowK = (g.night > 0.5 ? 0.45 * g.night : Math.min(1, 0.25 + day * 0.9)) * (1 - 0.8 * g.gloom);
      }
    }
    updateSunGlow(renderer.domElement, gfx.p.bloom && !composerActive, glow, glowK, g.night);
  }
  fx.day.value = Math.min(1, Math.max(0, Math.sin((game.state.timeOfDay - 0.25) * Math.PI * 2) * 1.6 + 0.15));
  // Fog density by weather
  if (scene.fog && (scene.fog as THREE.FogExp2).isFogExp2) {
    const f = scene.fog as THREE.FogExp2;
    // Lighter fog so mid/far forest isn't clipped to black mush on phone
    f.density = game.state.weather === 'fog' ? 0.0032 : game.state.weather === 'storm' ? 0.0018 : game.state.weather === 'rain' ? 0.0013 : 0.00085;
    // G167: dawn mist + blue hour + wet air via timeGrade.fogMul
    if (atmosphereOn()) f.density *= timeGrade(game.state.timeOfDay, game.state.weather).fogMul;
  }
  updateWind(now / 1000, game.state.wind, game.state.weather, gfx.p.windSway);
  {
    const r = gfx.p.trample ? 0.95 : 0;
    const hp = character.root.position;
    setTrample(0, hp.x, hp.y, hp.z, r);
    setTrample(1, adam.root.position.x, adam.root.position.y, adam.root.position.z, adam.root.visible ? r * 0.75 : 0);
    setTrample(2, jacq.root.position.x, jacq.root.position.y, jacq.root.position.z, jacq.root.visible ? r : 0);
  }
  camRig.update(dt, game, character.root, colliders, false, cameraBodies());
  bossRender.kick(camRig.camera, dt); // ==== COMBAT ==== K5 Hardcore melee camera kick (feel.ts MELEE_FEEL)
  wire.update(dt);
  updateForestLod(trees, camRig.camera.position, gfx.p.treeNear);
  bench?.update(now, camRig.camera);
  if (bench) applyBenchOff(); // ==== LEAD ==== WD-1 A/B switches
  if (shotSpot) placeOnSpot(game, shotSpot, camRig.camera);
  if (freeCam) { camRig.camera.position.set(freeCam.eye[0]!, freeCam.eye[1]!, freeCam.eye[2]!); camRig.camera.lookAt(freeCam.at[0]!, freeCam.at[1]!, freeCam.at[2]!); camRig.camera.updateMatrixWorld(); } // ==== LEAD ====
  ambience.updateFrame(game, character.poser, dt);
  sfx.master = game.state.audio.master;
  sfx.muted = game.state.audio.muted;
  actionFx.update(dt, game, character.poser, renderer.info.render.calls);
  itemMoment.update(dt); // ==== ITEMS ==== GFX-22
  fireCook.update(game.state, dt); // ==== ITEMS ==== GFX-29
  mobRender.update(game.state, dt, camRig.camera);
  craftFocusUi(game); // ==== LEAD ==== CRAFT-2 6 focus ring
  bossRender.update(game.state, dt, camRig.camera);
  dropRender.update(game.state, now / 1000);
  logRender.update(game.state); // ==== WORLD ==== W-C1
  fallWarn.update(game.state, dt, startProfile?.kind === 'child' || startProfile?.kind === 'toddler' || !!game.state.childMode); // ==== WORLD ==== W33 S-7a91b78: where a tree will fall (kids)
  logRace.update(game.state, dt, startProfile?.kind === 'child' || startProfile?.kind === 'toddler' || !!game.state.childMode, startProfile?.kind === 'toddler'); // ==== WORLD ==== W41 S-fbf81c2: race the log (kids); W62 toddler: no numbers
  rockBurst.update(dt, (x, z) => game.heightAt(x, z)); // ==== WORLD ==== W-C3b
  wallChunks.update(game.state, dt, (x, z) => game.heightAt(x, z), game.state.player.position); // ==== WORLD ==== W-C3c
  crocRipples.update(game.state.animals, game.waterLevel, dt, game.state); // ==== WORLD ==== a ring on the water where a croc slips in; W66 hero / log entries too
  stableView.update(game.state, (x, z) => game.heightAt(x, z)); // ==== WORLD ==== WQ3 H1b village stables
  stableUi.update(game); // ==== WORLD ==== WQ3 H1c
  horseTrustUi.update(game); // ==== WORLD ==== WQ3 H2a
  horseLeadUi.update(game); // ==== WORLD ==== WQ3 H5a
  { // ==== LEAD ==== H16 mounted reins from live MH palm (middle↔thumb) when available
    let reinHands: { l: { x: number; y: number; z: number }; r: { x: number; y: number; z: number } } | null = null;
    if (game.state.player.mounted) {
      const palm = (side: 'l' | 'r') => {
        const mid = character.root.getObjectByName(`middle_01_${side}`);
        const th = character.root.getObjectByName(`thumb_01_${side}`) ?? character.root.getObjectByName(`thumb_02_${side}`);
        const hand = character.root.getObjectByName(`hand_${side}`);
        if (mid && th) {
          mid.getWorldPosition(reinPalmTmp);
          th.getWorldPosition(reinPalmTmp2);
          return {
            x: reinPalmTmp.x * 0.55 + reinPalmTmp2.x * 0.45,
            y: reinPalmTmp.y * 0.55 + reinPalmTmp2.y * 0.45,
            z: reinPalmTmp.z * 0.55 + reinPalmTmp2.z * 0.45,
          };
        }
        if (!hand) return null;
        hand.getWorldPosition(reinPalmTmp);
        return { x: reinPalmTmp.x, y: reinPalmTmp.y, z: reinPalmTmp.z };
      };
      const l = palm('l');
      const r = palm('r');
      if (l && r) reinHands = { l, r };
    }
    horseRopes.update(game.state, reinHands);
  } // ==== WORLD ==== WQ3 H5a lead ropes + mounted reins
  boatView.update(game.state, game.waterLevel, 1 / 60); boatUi.update(game); // ==== WORLD ==== WQ3 B1
  tracksChip.update(game); // ==== WORLD ==== W96 TRACKS-CHIP
  snowTracks.update(game, camRig.camera, dt, terrain); // ==== WORLD ==== W87 SNOW-TRACKS + W88 shores (prints on the drawn ground)
  puddles.update(game, camRig.camera, dt, scene, terrain); // ==== WORLD ==== W103 RAIN-PUDDLES (+ W105 v1 on the drawn ground)
  desireLines.update(game, dt); // ==== WORLD ==== W110 DESIRE-LINES
  roadsideView.update(game); roadsideUi.update(game); // ==== WORLD ==== WQ4 A2 roadside sights
  findsView.update(game); findsUi.update(game); // ==== WORLD ==== T-33 T33a region finds
  travellerView.update(game, dt); travellerUi.update(game); // ==== WORLD ==== WQ4 A3 road travellers, A4 talk
  pastureView.update(game); // ==== WORLD ==== W5a pasture fences
  strips.update(dt);
  signpostLayer.update(game.state, (x, z) => game.heightAt(x, z));
  fadeNearBodies(camRig.camera.position);
  {
    // Shooter stance: whoever stands on the line of the centre dot (kids, Adam, the hero's own back) turns see-through.
    const tool = String(game.state.hotbar[game.state.hotbarIndex] ?? '');
    if (!(p.aiming || tool === 'dart_rifle' || tool === 'net_gun')) setAimTunnel(false, camRig.camera.position, shotDir);
    if (p.aiming || tool === 'dart_rifle' || tool === 'net_gun') {
      camRig.camera.getWorldDirection(shotDir);
      const cam = camRig.camera.position;
      setAimTunnel(true, cam, shotDir);
    }
  }
  // ==== LEAD begin: ChatGPT W2-01 family camera fade: one non-destructive fade per actor per frame (copies the materials of that actor only; the
  // old code mutated shared materials, which also unbatched the rigs). aiming = the shot line, otherwise the companion corridor ====
  {
    const t = String(game.state.hotbar[game.state.hotbarIndex] ?? '');
    updateFamilyCameraFade(
      character.root,
      adam.root,
      jacq.root,
      camRig.camera.position,
      p.aiming || t === 'dart_rifle' || t === 'net_gun' ? shotDir : null,
      { adamCarried: !!game.state.companion.carried },
    );
  }
  // ==== LEAD end ====
  if (p.aiming) camRig.camera.fov = THREE.MathUtils.lerp(camRig.camera.fov, ADS_FOV, 0.14);
  else camRig.camera.fov = THREE.MathUtils.lerp(camRig.camera.fov, 60, 0.1);
  camRig.camera.updateProjectionMatrix();

  // Campfire flicker + rising smoke
  const fire = camp.getObjectByName('campfire');
  if (fire) {
    const flame = fire.getObjectByName('flame');
    if (flame) {
      const flick = 0.92 + Math.sin(now * 0.012) * 0.08 + Math.sin(now * 0.031) * 0.05;
      flame.scale.set(flick, 0.85 + flick * 0.3, flick);
      const tod = game.state.timeOfDay;
      const duskK = tod < 0.22 || tod > 0.78 ? 1 : tod < 0.32 || tod > 0.68 ? 0.5 : 0;
      let glowScreen: { x: number; y: number; scale: number } | null = null;
      if (atmosphereOn()) {
        fire.getWorldPosition(fireWorld);
        fireWorld.y += 0.8;
        const dist = fireWorld.distanceTo(camRig.camera.position);
        fireWorld.project(camRig.camera);
        if (fireWorld.z < 1 && Math.abs(fireWorld.x) < 1.4 && Math.abs(fireWorld.y) < 1.4 && dist < 60) {
          glowScreen = {
            x: (fireWorld.x * 0.5 + 0.5) * window.innerWidth,
            y: (-fireWorld.y * 0.5 + 0.5) * window.innerHeight,
            scale: Math.min(1.6, 14 / Math.max(dist, 3)),
          };
        }
      }
      updateFireGlow(renderer.domElement, atmosphereOn(), duskK, flick, glowScreen);
      const light = fire.children.find((ch) => (ch as THREE.PointLight).isPointLight) as THREE.PointLight | undefined;
      if (light) {
        light.intensity = (game.state.timeOfDay < 0.22 || game.state.timeOfDay > 0.78 ? 2.4 : 1.35) * flick;
      }
    }
    for (let i = 0; i < 4; i++) {
      const puff = fire.getObjectByName(`smoke-${i}`);
      if (!puff) continue;
      puff.position.y = 0.9 + i * 0.35 + ((now * 0.00035 + i * 0.2) % 1.2);
      const sm = (puff as THREE.Mesh).material as THREE.MeshBasicMaterial;
      sm.opacity = 0.18 * (1 - ((now * 0.00035 + i * 0.2) % 1.2) / 1.2);
    }
  }

  // SSAO/bloom can paint a black frame on many mobile GPUs — only use on desktop high.
  // G170: mild contrast may run on desktop medium+ without bloom.
  questSiteMarkers.update(game);
  const mobileUa = /mobile|android|iphone|ipad/i.test(navigator.userAgent);
  const wantBloomStack = !!(
    (game.state.quality === 'high' || game.state.quality === 'ultra') &&
    !isSoftware &&
    !game.state.batterySaver &&
    ssaoPass?.enabled &&
    !mobileUa
  );
  const cStr = contrastStrength(game.state.quality, gfx.p.soft) * (filmGradeActive() ? 0 : 1); // ==== ITEMS ==== GFX-1: the grade's S-curve replaces the linear contrast (magenta shade)
  const wantContrast = cStr > 0 && !isSoftware && !game.state.batterySaver && !mobileUa;
  // G182: phone skips ShaderPass — CSS contrast on the canvas instead
  const phoneContrast = mobileUa && cStr > 0 && !game.state.batterySaver;
  const canvasEl = renderer.domElement;
  if (phoneContrast) {
    canvasEl.style.filter = `contrast(${contrastCssFilter(cStr)})`;
    canvasEl.classList.add('tf-phone-contrast');
  } else {
    canvasEl.style.filter = '';
    canvasEl.classList.remove('tf-phone-contrast');
  }
  const useComposer = !!(
    !graphicsRequested(location.search) &&
    composer &&
    !bench &&
    (wantBloomStack || wantContrast)
  );
  artGfx.frame(terrain, water, character.root.position, game.state.quality, gfx.p.soft, grass);
  composerActive = useComposer;
  // ==== WORLD begin ====
  cullVegetation(camRig.camera, [grass, trees, undergrowth, reeds]);
  for (const o of scene.children) if (o.name.startsWith('char-')) keepRigBatched(o); // W10: heroes, Adam, Jacqueline, remote players
  for (const o of fauna.group.children) if (o.userData.motionParts) keepRigBatched(o); // W10: deer, horses, birds… 1-2 calls each
  (window as unknown as { __tfCull?: typeof cullStats }).__tfCull = cullStats;
  ensureTerrainVisible(renderer, terrain); // W-A2: a terrain shader that failed to compile falls back to plain ground
  // ==== WORLD end ====
  if (useComposer && composer) composer.render();
  else renderer.render(scene, camRig.camera);
  frameProbe(now, game.state.player.position, character.root.position, camRig.camera.position, game.heightAt(game.state.player.position.x, game.state.player.position.z), !!game.state.player.mounted); // ==== LEAD ==== ?probe=1 measurement only
  bench?.sample(now, renderer.info, performance.now() - cpu0, renderer.getPixelRatio()); // ==== LEAD ==== WD-1
  {
    contactAO.update(now, scene, camRig.camera.position, (x, z) => game.heightAt(x, z), game.state.quality, renderer.shadowMap.enabled); // ==== LIVEOPS ==== GFX-CONTACT-AO
    canopy.update(now, scene, camRig.camera.position, (x, z) => game.heightAt(x, z), game.state); // ==== LIVEOPS ==== GFX-CANOPY
    skyLife.update(now, scene, camRig.camera.position, (x, z) => game.heightAt(x, z), game.state); // ==== LIVEOPS ==== GFX-SKYLIFE
    dryAir.update(now, camRig.camera.position, (x, z) => game.heightAt(x, z), game.state, canopy.stats.woods); // ==== LIVEOPS ==== GFX-DRY-AIR
    meteors.update(now, game.state); // ==== LIVEOPS ==== GFX-METEORS
    farShowers.update(now, scene, game.state); // ==== LIVEOPS ==== GFX-FAR-SHOWERS
    twilight.update(game.state); // ==== LIVEOPS ==== GFX-TWILIGHT
    waterLife.update(now, camRig.camera, game.state); // ==== LIVEOPS ==== GFX-WATERLIFE
    sunrays.update(now, camRig.camera, (x, z) => game.heightAt(x, z), game.state); // ==== LIVEOPS ==== GFX-SUNRAYS
    rainwater.update(now, camRig.camera, (x, z) => game.heightAt(x, z), game.state); // ==== LIVEOPS ==== GFX-RAINWATER
    halos.update(game.state, character.root.position); // ==== LIVEOPS ==== GFX-HALOS
    nightsky.update(game.state); // ==== LIVEOPS ==== GFX-NIGHTSKY
    moon.update(game.state); // ==== LIVEOPS ==== GFX-MOON
    glitter.update(game.state); // ==== LIVEOPS ==== GFX-GLITTER
    dewWebs.update(game.state, camRig.camera.position, now); // ==== LIVEOPS ==== GFX-DEWWEBS
    dewGrass.update(game.state, camRig.camera, scene, now); // ==== LIVEOPS ==== GFX-DEWGRASS
    nightclouds.update(game.state, camRig.camera, moon.stats.illum); // ==== LIVEOPS ==== GFX-NIGHTCLOUDS (after moon.update: dims its disc)
    zodiacal.update(game.state, moon.stats.illum); // ==== LIVEOPS ==== GFX-ZODIACAL
    fogSky.update(game.state, camRig.camera, scene); // ==== LIVEOPS ==== GFX-FOGSKY (after sky / moon: pales the sun disc, dims the moon)
    fogWalk.update(game.state, camRig.camera, scene, (x, z) => game.heightAt(x, z)); // ==== LIVEOPS ==== GFX-FOGWALK
    catspaws.update(game.state, scene); // ==== LIVEOPS ==== GFX-CATSPAWS
    shoreMirror.update(game.state, scene, renderer); // ==== LIVEOPS ==== GFX-SHOREMIRROR
    figureMirror.update(game.state, scene, camRig.camera); // ==== LIVEOPS ==== GFX-FIGUREMIRROR
    riverMirror.update(game.state, scene, renderer); // ==== LIVEOPS ==== GFX-RIVERMIRROR
    caustics.update(game.state, scene); // ==== LIVEOPS ==== GFX-CAUSTICS
    wetShore.update(game.state, scene); // ==== LIVEOPS ==== GFX-WETSHORE
    wetBanks.update(game.state, scene); // ==== LIVEOPS ==== GFX-WETBANKS
    rainSoak.update(game.state, scene); // ==== LIVEOPS ==== GFX-RAINSOAK
    eaveDrips.update(game.state, scene, camRig.camera); // ==== LIVEOPS ==== GFX-EAVEDRIPS
    roofRain.update(game.state, scene, camRig.camera); // ==== LIVEOPS ==== GFX-ROOFRAIN
    canopyDrip.update(game.state, scene, camRig.camera); // ==== LIVEOPS ==== GFX-CANOPYDRIP
    rainSteam.update(game.state, scene, camRig.camera); // ==== LIVEOPS ==== GFX-RAINSTEAM
    windowSpill.update(game.state, scene, camRig.camera); // ==== LIVEOPS ==== GFX-WINDOWSPILL
    nightLights.update(game.state, scene, camRig.camera); // ==== LIVEOPS ==== GFX-NIGHTLIGHTS
    wetGlint.update(game.state, scene, windowSpill, nightLights); // ==== LIVEOPS ==== GFX-WETGLINT
    litRain.update(game.state, scene, windowSpill, nightLights); // ==== LIVEOPS ==== GFX-LITRAIN
    starfinder.update(game.state, camRig.camera, renderer.domElement, game.heightAt); // ==== LIVEOPS ==== GFX-STARFINDER
    const keptCalls = shadowKeep.frame(now, rawMs, renderer.info.render.calls, renderer.shadowMap.enabled, scene as never, camRig.camera.position); // ==== LIVEOPS ==== GFX-SHADOW-KEEP
    const g = drawGov.update(now, keptCalls, { // ==== LIVEOPS ==== was renderer.info.render.calls (shadow-keep returns it unchanged unless the shadows are held)
      shadowsOn: renderer.shadowMap.enabled,
      composer: useComposer,
      pressure: fauna.pressure,
    });
    fauna.pressure = g.pressure;
    if (g.shadowsOff) {
      renderer.shadowMap.enabled = false;
      scene.traverse((o) => {
        const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        for (const mm of Array.isArray(mat) ? mat : mat ? [mat] : []) mm.needsUpdate = true;
      });
    }
  }
  flashEl.style.opacity = weather.flash > 0 ? (weather.flash * 0.5).toFixed(2) : '0';
  {
    const st = game.state;
    const sp = st.player.position;
    {
      const bias = seasonalBias(Date.now(), st.mapId);
      ambience.sync({
        mapId: st.mapId,
        weather: st.weather,
        timeOfDay: st.timeOfDay,
        season: st.season,
        nearWater: game.heightAt(sp.x, sp.z) < game.waterLevel + 4,
        stormBias: bias.stormBias,
        lanternWeek: bias.lanternWeek,
      });
      // G189: one-shot seasonal headline toast per browser session
      if (bias.headline && !sessionStorage.getItem('tf_seasonal_toast')) {
        sessionStorage.setItem('tf_seasonal_toast', bias.headline.id);
        hud.toast('toast.seasonal', {
          title: seasonalHeadlineText(bias.headline, getLocale() === 'ru' ? 'ru' : 'en'),
        });
      }
    }
    const moved = Math.hypot(sp.x - stepLast.x, sp.z - stepLast.z);
    stepLast.x = sp.x;
    stepLast.z = sp.z;
    const speed = dt > 0 ? Math.min(12, moved / dt) : 0;
    const gap = stepInterval(speed, st.player.crouching);
    stepClock += dt;
    if (gap && st.player.grounded && stepClock >= gap) {
      stepClock = 0;
      const h = game.heightAt(sp.x, sp.z);
      const slope = Math.max(
        Math.abs(game.heightAt(sp.x + 1, sp.z) - h),
        Math.abs(game.heightAt(sp.x, sp.z + 1) - h),
      );
      const surface = surfaceAt({ x: sp.x, z: sp.z, inWater: st.player.inWater, height: h, waterLevel: game.waterLevel, slope, builds: st.builds });
      ambience.footstep(surface);
    }
  }
  hud.render(game);

  frames++;
  if (now - fpsWall >= 500) {
    const fps = Math.round((frames * 1000) / (now - fpsWall));
    lastFps = fps;
    hud.setFps(fps);
    const info = renderer.info;
    hud.setPerf({
      fps,
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      quality: game.state.quality,
    });
    frames = 0;
    fpsWall = now;
  }
  hud.setPos(p.position.x, p.position.z);
  hud.setMode(game.state.cameraMode);
  hud.setCharacter(p.id);
  hud.setScore(game.state.captureScore);

  // hot-reload game reference after newGame keeps same object — map rebuild via epoch
  yaw = p.yaw;
  pitch = p.pitch;

  if (!bootDismissed) {
    bootDismissed = true;
    dismissBoot();
    afterFirstFrame(); // P1: background textures start now; window.__tfLoad.coreReady when the start scene is in
  }
  requestAnimationFrame(frame);
}

hud.setMode(game.state.cameraMode);
hud.setCharacter(game.state.player.id);
(window as unknown as { __TF: { game: typeof game } }).__TF = { game };
setAnimationGround(gameGround(game));
const wire = wireWorld({ ambience, camera: camRig.camera, drawCalls: () => renderer.info.render.calls, get game() { return game; }, parent: canvas.parentElement ?? document.body, scene });
if (new URLSearchParams(location.search).get('animlab') === '1') void import('./actors/anim-lab').then(m => m.mountAnimLab());
if (new URLSearchParams(location.search).get('moblab') === '1') void import('./mobs/mob-lab').then(m => m.mountMobLab());
// ==== LEAD ==== WD-1: device run showed a 4.5 s freeze in the first seconds at camp (shaders compiled on first use). Compile what the scene already holds in parallel (KHR_parallel_shader_compile) before the first frames; never blocks, never throws.
try { void (renderer as unknown as { compileAsync?: (o: THREE.Object3D, c: THREE.Camera) => Promise<unknown> }).compileAsync?.(scene, camRig.camera)?.catch(() => undefined); } catch { /* old driver: first-use compile as before */ }
requestAnimationFrame(frame);

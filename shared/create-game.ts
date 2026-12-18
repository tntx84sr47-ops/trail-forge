/** Shared game core — no DOM. */
import { followStep } from './companion-follow.ts'; // ==== LEAD ==== S-7c11316
import { npcHoldCommand } from './npc-hold.ts'; // ==== STORY-SUBS L2 ====
import { grantByproduct } from './byproduct.ts'; // ==== ITEMS ==== C2-5
import { benchGrowsMul } from './bench-grows.ts'; // ==== ITEMS ==== C2-4
import { applyCompanionFeature } from './companion-feature.ts'; // ==== LEAD ====
import { startChain, chainTick } from './craft-chain.ts'; // ==== LEAD ====
import { gearOn, gearOff, gearTick, gearSpeedMul } from './horse-gear-play.ts'; // ==== LEAD ====
import { startMove } from './horse-skills.ts'; // ==== LEAD ==== HORSE-2 4b
import { focusTick, focusTap, focusBonus } from './craft-focus.ts'; // ==== LEAD ==== CRAFT-2 6
import { bondCallMax } from './horse-bond.ts'; // ==== LEAD ==== HORSE-2 4c
import { riddenHorse as riddenHorseL } from './horse-aa.ts'; // ==== LEAD ====
import { bagCarryKg, carryCapacity, inventoryWeight, loadSpeedMul } from './weight.ts';
import { statMult } from './quality.ts';
import { armorHit, craftOutput, itemsCommand, itemsTick, sliceWorn, toolCycle, weaponHit } from './repair.ts'; // ==== ITEMS ====
import { reattachNativeStores } from './npc-storage.ts'; // ==== ITEMS ==== I-C2
import { economyHooks } from './economy-hooks.ts'; // ==== ITEMS ==== I-C8
import { pickupDrops } from './drop-pickup.ts'; // ==== ITEMS ==== room pickup for every online member
import { gainXpP2, levelPower, normalizeAllExperience } from './progression.ts'; // ==== ITEMS ====
import { tickQuestSites } from './quest-sites.ts';
import { spawnWorld2Animals, spawnWorld2Resources } from './world2-spawn.ts';
import { tickQuests, onGameEvent as questOnEvent, emitSignal as questEmit, questCommand, ensureQuests } from './quests.ts';
import { moveIn, moveOut, spillTo, migrateBuilds } from './container.ts';
import { placeKit } from './blueprints.ts';
import { upgradeBlock } from './block-upgrade.ts';
import { aimCamera } from './aim.ts';
import { can as rightsCan, logChange, isAccess, nearLandmark, tickLandmarks, markVillageLandmarks, LANDMARK_HP_MUL } from './rights.ts';
import { tickMobs, hitMobAt } from './combat/mobs.ts';
import { tickBosses } from './combat/bosses.ts';
import { tickArenas } from './combat/arenas.ts';
// ==== COMBAT begin ====
import { meleeStrike } from './combat/strike.ts';
import { tickDungeons } from './combat/dungeons.ts';
import { captureHit, tickCapture } from './combat/capture.ts';
import { hardcoreGate, noteKnockOut, shielded, tickHardcore } from './combat/hardcore.ts';
import { pinChangeGate, profileGate } from './combat/hardcore.ts'; // ==== COMBAT ==== L15
import { shotReady, shotWear, throwUse } from './combat/use-wear.ts'; // ==== COMBAT ==== use-wear (sling/lasso; S-a3f9d80 bow/crossbow)
import { rangedAim, rangedCanFire, rangedShot, rangedSpeed } from './combat/ranged.ts'; // ==== COMBAT ==== P0-4 ranged use time
import { aimVelocity, ballisticOf, stepFlight, trunkHit } from './combat/ballistics.ts'; // ==== COMBAT ==== C-B3, C-B2a
import { aimFoeAt } from './combat/aim-target.ts'; // ==== COMBAT ==== P0-5 reticle on every foe
import { slingStone } from './combat/sling.ts'; // ==== COMBAT ==== sling stones
import { slingHasStone, slingSpread, slingThrow } from './combat/sling-spin.ts'; // ==== COMBAT ==== RANGED-1 R1 sling spin
import { bowArrow, bowLoose, isBow } from './combat/bow-draw.ts'; // ==== COMBAT ==== RANGED-1 R2 bow
import { crossbowBolt, crossbowLive, crossbowLoose, isCrossbow, offeredHere } from './combat/crossbow.ts'; // ==== COMBAT ==== K8c crossbow (Hardcore); K15 lists
import { orderGuard, tickCompanions } from './combat/companions.ts';
import { applyLead } from './combat/aim-lead.ts'; // ==== COMBAT ==== K2 touch lead on a moving target
import { squireGive } from './combat/squire.ts'; // ==== COMBAT ==== SQ2 hand over
import { breakRaidedCrate, gentleNativeSwing, raidAllowed, RAID_REFUSED_KEY } from './combat/native-raid.ts'; // ==== COMBAT ==== S-1e31130, S-99d50b1
import { villagerCalm } from './combat/villager-calm.ts'; // ==== COMBAT ==== S-0c499a1
import { strawHit } from './combat/straw-target.ts'; // ==== COMBAT ==== S-fbd6b06
// ==== COMBAT end ====
import {
  ITEMS,
  HOTBAR_TOOLS,
  RECIPES,
  BUILDABLES,
  ANIMALS,
  FARM_CFG,
  TOOL_FOR,
  DROP_FOR,
  PLANTS,
  GEAR,
  ANIM_FOR,
  type ItemId,
  type BuildId,
  type ResourceKind,
} from './data.ts';
import { addItem, takeItem, itemQty } from './inventory.ts';
import { tradeQty, takeTrade, giveTrade } from './market-take.ts'; // ==== ITEMS ==== W2-07 s3, I-H2
import { courierExplored } from './courier.ts'; // ==== LEAD ==== G-8c
import { journalCrafted } from './craft-journal.ts'; // ==== LEAD ==== CRAFT-2 §6.2
import { nearestSignpost, discoveredPosts, updateDiscovery, HORSE_BY_SECONDS } from './travel.ts';
import { aaRideMul, ensureHorseAa, feedHorse, horseBagPut, horseBagTake, horseTakeDamage, startHorseDash, summonHorseNear, tickHorseAa } from './horse-aa.ts'; // ==== GROK:horseAa ====
import { claimNearestSpawn, claimSpawnFromBuild, clearSpawnIfBuild, respawnAt } from './spawn-bed.ts'; // ==== GROK:spawnBed ====
import { defaultParental, hashPin, verifyPin, needsPinFor, shouldRemindBreak, inQuietHours } from './parental.ts';
import { validateChatMessage, validateNickname } from './chat.ts';
import { nearStation, nextPinnedGoal } from './hints.ts';
import { recipeIcon, recipeOutputId, recipeSingle, recipeTime, CRAFT_QUEUE_MAX, CRAFT_BATCH_MAX } from './craft.ts';
import { BALANCE, levelStats } from './balance.ts';
import type { GearSlot } from './types.ts';
import { cycleSeconds, cycleOutput, upgradeCost, GATHER_TOOLS, type WorkState } from './gather.ts';
import { nodeCycle } from './gather.ts'; // ==== ITEMS ==== B3
import { forwardOf, rightOf, wishFromInput } from './math.ts';
import { createHeightContext, hash } from './terrain.ts';
import { createRng } from './rng.ts';
import { seasonFor, stormBoost, photoTarget } from './seasons.ts';
import { advanceSkyClock, normalizeSkyClock, nextWorldWeather, WEATHER_INTERVAL_SECONDS } from './world-climate.ts'; // ==== LEAD ==== owner climate request (ChatGPT #365): 3 h day / 1 h night, rare short bad weather
import { traderQuote, traderSold } from './economy.ts'; // ==== ITEMS ==== E12
import { saveErrorKey } from './migrate/items-save-guard.ts'; // ==== ITEMS ==== I10
import { sgEffect, sgStamina } from './sidegrade.ts'; // ==== ITEMS ==== I5b
import { profGather, profGatherMul } from './professions.ts'; // ==== ITEMS ==== I8
import { stepDrops } from './drop-physics.ts'; // ==== ITEMS ==== I-B1 physical drops
import { cropHarvest } from './crops.ts'; // ==== ITEMS ==== I9
import { preferItemsToast } from './items-toasts.ts'; // ==== ITEMS ==== I-B2e
import {
  GATHER_LP,
  CART_CAPACITY,
  CART_REACH,
  CARAVAN_BONUS,
  cargoCount,
  traderWish,
} from './trade-route.ts';
import { ROAD_ON, caravanSpeedMul } from './caravan.ts'; // ==== LEAD ==== G-8a
import {
  DAY_SEC,
  UPKEEP_COST,
  UPKEEP_DAYS_PER_PAYMENT,
  UPKEEP_MAX_DAYS,
  LOCKABLE,
  OPENABLE,
  buildCost,
  decayRate,
  hpOf,
  inTerritory,
  isPlayerBuilt,
  maxHp,
  placementSupported,
  unsupported,
} from './building.ts';
import { validateForPlayer, TICK_DT, diffJson, hashJson, type Json } from './multi.ts';
import { serializeState, deserializeSave, applySaveBlob } from './save.ts';
import { skillEffects, defaultSkills, skillPointsFree, ranksOf, SKILL_BRANCHES, SKILL_MAX_RANK } from './skills.ts';
import { AWAY_CAP_SEC, AWAY_MIN_SEC, sumVillageStock } from './away.ts';
import {
  seedVillages,
  tickVillages,
  catchUpVillages,
  hashVillages,
  fastForwardDays,
  deliverToProject,
  makeVillageSeqs,
  type StockKey,
  type VillageSeqs,
} from './villages/index.ts';
import {
  defaultJacqueline,
  tickJacquelineAi,
  claimJacqueline,
  repairAccidentalJacquelineClaim,
  playAsJacqueline,
  parkJacquelineOffline,
  reactCaptureJoy,
  applyJacquelineBodyDamage,
  assaultOfflineJacquelineBody,
} from './jacqueline.ts';
import {
  openDialog,
  relationOf,
  setRelation,
  isElder,
  hireCostFor,
  applyGift,
  applyPeace,
  applyAlliance,
  declareWar,
  acceptQuest,
  turnInQuest,
} from './dialog.ts';
import { applyTrade, executeTrade } from './economy.ts';
import type {
  MapId,
  Game,
  GameState,
  GameEvent,
  CreateGameOpts,
  AnimalState,
  NpcState,
  PlacedBuild,
  ResourceNode,
  CharId,
  PlayerSlice,
} from './types.ts';
import { SLICE_KEYS } from './types.ts';
import { loadoutCommand, autoJobSwitch } from './loadout.ts'; // ==== LEAD ====
import {
  computeStorySites,
  ensureStory,
  initialStory,
  storyAction,
  storyCommand,
  tickStoryPlayer,
  tickStoryWorld,
} from './story.ts';

import { defaultHeroLook, sanitizeHeroLook } from './hero-look.ts';
import {
  STOCK_ITEM,
  exchangeCancel,
  exchangeConfirm,
  exchangeOffer,
  exchangeOpen,
  familyMove,
  initialMarket,
  packBuy,
  packDeliver,
  packCancel, // ==== GROK ==== G138
  packSpeedMul,
  packSteal,
  parcelClaim,
  parcelSend,
  tickMarket,
  villageTrade as marketVillageTrade,
} from './market.ts';
// ==== WORLD begin ====
import { setSpawnProvider } from './combat/spawn-provider.ts';
import { WORLD2_SPAWN_PROVIDER } from './world/spawn-provider-v2.ts';
setSpawnProvider(WORLD2_SPAWN_PROVIDER); // T-36 A3: delegates by state.worldV (v1 worlds keep V1_PROVIDER as is)
import { setSpaceProvider } from './combat/space-provider.ts';
import { WORLD2_SPACES } from './world/spaces.ts';
import { groundNode, keepAnimalInPlay } from './world/step-v2.ts';
import { applyWater2 } from './world/water.ts';
import { pushOutOfSolids } from './world/player-solids.ts'; // ==== LEAD ====
import { landmarkSolids, pushOutOfLandmarks } from './world/landmark-solids.ts'; // ==== WORLD ==== W98 S-57fb35b
import { stepCroc } from './croc-flee.ts'; // ==== LEAD ====
import { coinGift } from './coin-gift.ts'; // ==== LEAD ==== S-e8a914e
import { familyGoalCommand } from './family-goal.ts'; // ==== LEAD ==== S-7480564
import { grantStartCapital, regrantVillages } from './start-capital.ts'; // ==== LEAD ==== starting capital
import { keeperStep } from './shop-keeper.ts'; // ==== LEAD ==== G-5b shopkeeper stands at the shop
import { benchSpeed, benchXp } from './bench-mentor.ts'; // ==== LEAD ==== CRAFT-2 child at the bench with a higher-ranked adult
import { walkPathTick } from './world/walk-v2.ts';
import { animalResting } from './world/animal-lod.ts'; // ==== WORLD ==== W30
import { faceClearView } from './world/spawn-view.ts'; // ==== WORLD ==== W32
import { jacFollowPre, jacFollowPost, keepHorsesOnLand } from './world/follow-v2.ts';
import { nearResources } from './world/resource-index.ts';
setSpaceProvider(WORLD2_SPACES); // T-36 W8: dungeon spaces of v2 (docs/world/SPACES.md); v1 keeps V1_SPACES
// ==== WORLD end ====
// ==== WORLD begin ====
import { saveFitsWorld, snapshotFitsWorld } from './migrate/world-version.ts';
import { createLiveTerrain } from './world/terrain-live.ts'; // T-36 WE10b
import { runEarthRestore, runEarthwork, syncLiveTerrain } from './world/earthworks-hook.ts'; // T-36 WE10c, WE10d, W16
import { decayFloor, keepCollapsePiles, settleBuilds, spillToGround } from './world/collapse-rules.ts'; // ==== WORLD ==== W18
import { isAbed } from './world/village-day.ts'; // T-36 WQ2
import { villagerWet } from './world/npc-water.ts'; // T-36 villagers keep dry feet
import { unstickTick } from './world/unstick.ts'; // W-A4 auto-unstick
import { fellTree, stepLogs, logWalkers, pickLog, logPile } from './world/logs-game.ts'; // W-C1 tree felling
import { tickHorseLife } from './world/horse-life.ts'; // WQ3 H1a horse identities
import { stableAction, stableCommand, tickStables } from './world/stables.ts'; // WQ3 H1b village stables (H1c panel command)
import { horseTreat, tickHorseTrust } from './world/horse-trust.ts'; // WQ3 H2a wild horses won by trust
import { tickHorseTrain } from './world/horse-train.ts'; // WQ3 H2b horses learn by doing
import { breedHorses, tickHorseBreed } from './world/horse-breed.ts'; // WQ3 H3 breeding, foals
import { horseMarketCommand } from './world/horse-market.ts'; // WQ3 H4a horse market
import { horseLead, tickHorseLead } from './world/horse-lead.ts'; // WQ3 H5a lead a string of horses
import { horseCare, tickHorseCare } from './world/horse-care.ts'; // WQ3 H6a vet + farrier
import { horseRetire, tickHorseRetire } from './world/horse-retire.ts'; // WQ3 H6b retirement
import { hitchRider, horseHitch, tickHorseHitch } from './world/horse-hitch.ts'; // WQ3 H7 hitching rails
import { roadsideUse } from './world/roadside.ts'; // WQ4 A2 roadside sights
import { rumourKept, travellerTalkCmd } from './world/travellers.ts'; // ==== WORLD ==== WQ4 A6 traveller talk, A8 rumour kept
import { regionFindClaim } from './world/region-packs.ts'; // ==== WORLD ==== T-33 T33a region finds
import { cartUnhitch, tickCartTow } from './world/cart-tow.ts'; // ==== WORLD ==== WQ3 H8 cart towing
import { boatCommand, boatRide } from './world/boats.ts'; // WQ3 B1 rowing boats
import { tickFerry } from './world/docks.ts'; // WQ3 B2 dock + ferry
import { crocBed, keepOnBank, shoreR } from './world/croc-shore.ts'; // crocs on the real bank (LEAD request)
// ==== WORLD end ====

const FAMILY_CAPTURE_TOOLS: ItemId[] = ['dart_rifle', 'net_gun', 'lasso'];

const HIRE_WORK_PERIOD = 6;

export function createGame(opts: CreateGameOpts = {}): Game {
  const skyClock = normalizeSkyClock(opts.skyClock); // ==== LEAD ====
  const seed = opts.seed ?? 42;
  let mapId: MapId = opts.mapId ?? 'moontrail';
  const worldV: 1 | 2 = opts.worldV === 2 ? 2 : 1;
  let rng = createRng(seed);
  /** Isolated village PRNG so living-economy stays decoupled from world gameplay RNG. */
  let villageRng = createRng(seed ^ 0x51a11a6e);
  const terrainBase = createHeightContext(seed, mapId, worldV); // ==== WORLD ==== T-36 WE10c: kept for the earthworks bill
  const terrainLive = createLiveTerrain(terrainBase); // ==== WORLD ==== T-36 WE10b: base + earthworks
  const terrainCtx = terrainLive.ctx; // ==== WORLD ==== heightAt is one stable function; exactly the base without earthworks
  const villagerWetAt = villagerWet(terrainCtx); // ==== WORLD ==== T-36 villagers keep dry feet (v2)
  let { heightAt, waterLevel, lake, camp } = terrainCtx;

  const mapAnimals = ANIMALS[mapId];
  const kindsMoon = [...mapAnimals.land, ...mapAnimals.bird, ...mapAnimals.water, ...mapAnimals.land];
  const kindsFla = [...ANIMALS.florida.land, ...ANIMALS.florida.bird, ...ANIMALS.florida.water, ...ANIMALS.florida.land];

  const isBirdKind = (k: string) => (ANIMALS.birdKinds as string[]).includes(k);
  const isWaterKind = (k: string) => (ANIMALS.waterKinds as string[]).includes(k);
  const isCrocKind = (k: string) => (ANIMALS.crocKinds as string[]).includes(k);

  function spawnFauna(mid: MapId): AnimalState[] {
    const kinds = mid === 'florida' ? kindsFla : kindsMoon;
    const landKinds = kinds.filter((k) => !isBirdKind(k) && !isWaterKind(k));
    const birdKinds = kinds.filter((k) => isBirdKind(k));
    const out: AnimalState[] = [];
    let id = 0;
    const push = (kind: string, x: number, z: number, yOff = 0, anim = 'walk') => {
      out.push({
        id: `a${id++}`,
        kind,
        x,
        y: heightAt(x, z) + yOff,
        z,
        yaw: rng.next() * Math.PI * 2,
        anim,
        fear: 0,
      });
    };

    // Land fauna around camp — ~1/3 of the old dense herds
    const landCount = 24;
    const faceLake = Math.atan2(lake.x - camp.x, lake.z - camp.z);
    for (let i = 0; i < landCount; i++) {
      // Bias ~65% into the lake-facing cone (what the spawn camera sees)
      const ang =
        i % 3 !== 0
          ? faceLake + (rng.next() - 0.5) * 1.6
          : (i / landCount) * Math.PI * 2 + (i % 5) * 0.17;
      const r = 10 + (i % 8) * 7 + (i % 3) * 3;
      const x = camp.x + Math.sin(ang) * r + ((i * 19) % 9) - 4;
      const z = camp.z + Math.cos(ang) * r + ((i * 23) % 7) - 3;
      push(landKinds[i % landKinds.length], x, z);
    }

    // Outer meadow herds
    for (let i = 0; i < 12; i++) {
      const ang = rng.next() * Math.PI * 2;
      const r = 90 + rng.next() * 110;
      push(landKinds[i % landKinds.length], camp.x + Math.cos(ang) * r, camp.z + Math.sin(ang) * r);
    }

    // Bird flocks — fewer birds, still readable against the sky
    const flockCenters = [
      { x: camp.x + Math.sin(faceLake) * 22, z: camp.z + Math.cos(faceLake) * 22, n: 7 },
      { x: camp.x + Math.sin(faceLake + 0.8) * 30, z: camp.z + Math.cos(faceLake + 0.8) * 30, n: 6 },
      { x: camp.x + Math.sin(faceLake - 0.7) * 26, z: camp.z + Math.cos(faceLake - 0.7) * 26, n: 6 },
      { x: lake.x - 50, z: lake.z + 15, n: 7 },
    ];
    for (const flock of flockCenters) {
      for (let i = 0; i < flock.n; i++) {
        const ang = (i / flock.n) * Math.PI * 2;
        const r = 4 + (i % 5) * 2.2;
        const kind = birdKinds.length ? birdKinds[i % birdKinds.length] : mid === 'florida' ? 'ibis' : 'bird';
        push(kind, flock.x + Math.cos(ang) * r, flock.z + Math.sin(ang) * r, 2.2 + (i % 4) * 0.7, 'fly');
      }
    }

    // Lake fish / manatee school
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const r = 22 + (i % 5) * 10;
      const lx = lake.x + Math.cos(ang) * r;
      const lz = lake.z + Math.sin(ang) * r;
      const kind = mid === 'florida' && i % 5 === 0 ? 'manatee' : 'fish';
      out.push({
        id: `a${id++}`,
        kind,
        x: lx,
        y: heightAt(lx, lz) - 0.5,
        z: lz,
        yaw: ang,
        anim: 'swim',
        fear: 0,
      });
    }

    // Crocodiles lounging in a few reed-side shore pockets
    const crocBeds = [
      { ang: 0.35, n: 1 },
      { ang: 1.9, n: 1 },
      { ang: 3.4, n: 2 },
      { ang: 4.85, n: 1 },
    ];
    for (const bed of crocBeds) {
      for (let i = 0; i < bed.n; i++) {
        const ang = bed.ang + (i - bed.n / 2) * 0.12;
        const { x, z } = crocBed({ lake, lakeRadius: terrainCtx.lakeRadius, waterLevel, heightAt }, ang, i % 3); // ==== WORLD ==== crocs sun right at the waterline
        out.push({
          id: `a${id++}`,
          kind: mid === 'florida' && i % 2 === 0 ? 'alligator' : 'crocodile',
          x,
          y: heightAt(x, z),
          z,
          yaw: ang + Math.PI,
          anim: 'idle',
          fear: 0,
        });
      }
    }
    return out;
  }

  let villageSeqs: VillageSeqs = makeVillageSeqs(0, 0);

  function spawnLivingWorld(): { npcs: NpcState[]; villages: ReturnType<typeof seedVillages>['villages'] } {
    villageRng = createRng(seed ^ 0x51a11a6e);
    const seeded = seedVillages(camp, lake, heightAt, villageRng, worldV, { level: waterLevel, radius: terrainCtx.lakeRadius }); // ==== WORLD ==== W21 dry Lakeside in new v1 worlds
    markVillageLandmarks(seeded.villages);
    villageSeqs = makeVillageSeqs(
      seeded.npcs.length,
      seeded.villages.reduce((n, v) => n + v.buildings.length, 0),
    );
    return seeded;
  }

  /** World v2 only: resources and wildlife over the whole 2.2 km map (T-26 / Grok world2-spawn). No-op for v1. */
  function addWorld2Content(villages: GameState['villages']): void {
    if (worldV !== 2) return;
    const ctx = { seed, mapId, heightAt, camp, lake, villages };
    state.resources.push(...spawnWorld2Resources(ctx));
    state.animals.push(...spawnWorld2Animals(ctx));
  }

  // ==== LIVEOPS begin ==== W2-02: low-lying v1 seeds (dry land 2-4 m above water ~1.7) had no ground above 5.2 m near camp:
  // 0-20 trees in 26 % of room seeds, none in 7.5 %. Such a world is generated again with the floor at water + 1 m; every other
  // world is byte-identical (same floor, same rng draws: the state is restored).
  function spawnResources(): ResourceNode[] {
    const r0 = rng.getState();
    const out = spawnResourcesAt(5.2);
    const n = (k: string) => out.filter((x) => x.kind === k).length;
    if ((n('tree') >= 20 && n('stone') >= 20) || waterLevel + 1 >= 5.2) return out;
    const end = rng.getState();
    rng.setState(r0);
    const low = spawnResourcesAt(Math.min(5.2, waterLevel + 1));
    rng.setState(end);
    return low;
  }
  // ==== LIVEOPS end ====
  function spawnResourcesAt(groundMin: number): ResourceNode[] { // ==== LIVEOPS ==== W2-02: was spawnResources()
    const out: ResourceNode[] = [];
    let id = 0;
    const padR = 14; // keep spawn pad clear of stone / fiber / scrap piles
    const lakeR = 98;
    const add = (kind: ResourceKind, x: number, z: number, legacyHp: number) => {
      // Node content in units from data/plants.json (timed gathering); legacy per-call numbers ignored.
      const maxHp = PLANTS.resources[kind]?.maxHp ?? legacyHp;
      out.push({
        id: `r${id++}`,
        kind,
        x,
        y: heightAt(x, z),
        z,
        hp: maxHp,
        maxHp,
        respawn: 0,
      });
    };
    const okGround = (x: number, z: number, allowNearCamp = false) => {
      if (Math.hypot(x - lake.x, z - lake.z) < lakeR) return false;
      if (!allowNearCamp && Math.hypot(x - camp.x, z - camp.z) < padR) return false;
      const y = heightAt(x, z);
      return y > groundMin && y < 22; // ==== LIVEOPS ==== W2-02: groundMin (was the literal 5.2)
    };
    /** Small scatter patch — like usual survival resource nodes, not one mountain. */
    const patch = (
      kind: ResourceKind,
      cx: number,
      cz: number,
      count: number,
      spread: number,
      maxHp: number,
      allowNearCamp = false,
    ) => {
      for (let i = 0; i < count; i++) {
        const a = (i / Math.max(1, count)) * Math.PI * 2 + i * 0.37;
        const d = (i % 3) * (spread * 0.35) + (i * 17) % 10 * 0.08;
        const x = cx + Math.cos(a) * d + (((i * 13) % 7) - 3) * 0.15;
        const z = cz + Math.sin(a) * d + (((i * 19) % 7) - 3) * 0.15;
        if (okGround(x, z, allowNearCamp)) add(kind, x, z, maxHp);
      }
    };

    const face = Math.atan2(lake.x - camp.x, lake.z - camp.z);

    // Trees near camp for early axe loop — half the old density
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const x = camp.x + Math.sin(ang) * 6.2;
      const z = camp.z + Math.cos(ang) * 6.2;
      if (okGround(x, z, true)) add('tree', x, z, 3);
    }
    for (let ring = 0; ring < 5; ring++) {
      const r = 12 + ring * 8;
      const n = Math.max(4, Math.floor((9 + ring * 3) / 2));
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + ring * 0.17;
        const jitter = ((i * 13) % 5) - 2;
        const x = camp.x + Math.sin(ang) * (r + jitter);
        const z = camp.z + Math.cos(ang) * (r + jitter);
        if (okGround(x, z, true)) add('tree', x, z, 3);
      }
    }
    for (let i = 0; i < 12; i++) {
      const ang = face + (rng.next() - 0.5) * 1.5;
      const r = 16 + rng.next() * 42;
      const x = camp.x + Math.sin(ang) * r;
      const z = camp.z + Math.cos(ang) * r;
      if (okGround(x, z, true)) add('tree', x, z, 3);
    }

    // Stone: many small boulder fields away from spawn (typical game layout)
    const stoneCenters: { x: number; z: number; n: number }[] = [];
    for (let ring = 0; ring < 5; ring++) {
      const r = 18 + ring * 14;
      const patches = 5 + ring;
      for (let i = 0; i < patches; i++) {
        const ang = (i / patches) * Math.PI * 2 + ring * 0.35;
        stoneCenters.push({
          x: camp.x + Math.cos(ang) * r + (((i * 11) % 5) - 2),
          z: camp.z + Math.sin(ang) * r + (((i * 7) % 5) - 2),
          n: 3 + (i % 3),
        });
      }
    }
    // Extra fields toward lake ridge + flanks + far wild
    for (let i = 0; i < 8; i++) {
      const ang = face + (i - 3.5) * 0.22;
      stoneCenters.push({
        x: camp.x + Math.sin(ang) * (32 + i * 5),
        z: camp.z + Math.cos(ang) * (32 + i * 5),
        n: 4 + (i % 2),
      });
    }
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + 0.4;
      stoneCenters.push({
        x: camp.x + Math.cos(ang) * (70 + (i % 4) * 8),
        z: camp.z + Math.sin(ang) * (70 + (i % 4) * 8),
        n: 4,
      });
    }
    for (const c of stoneCenters) patch('stone', c.x, c.z, c.n, 2.4, 3);

    // Fiber meadows — scattered clumps (not on spawn pad)
    for (let c = 0; c < 14; c++) {
      const ang = face + c * 0.55 + (c % 3) * 0.2;
      const r = 16 + (c % 5) * 11 + (c > 8 ? 18 : 0);
      patch(
        'fiber',
        camp.x + Math.sin(ang) * r,
        camp.z + Math.cos(ang) * r,
        5 + (c % 3),
        2.8,
        2,
      );
    }
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      patch(
        'fiber',
        lake.x + Math.cos(ang) * 110,
        lake.z + Math.sin(ang) * 110,
        6,
        3.2,
        2,
      );
    }

    // Scrap wreck sites farther out — mixed loot points, not camp clutter
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + 0.15;
      const r = 28 + (i % 5) * 9;
      patch(
        'scrap',
        camp.x + Math.cos(ang) * r,
        camp.z + Math.sin(ang) * r,
        2 + (i % 3),
        2.0,
        2,
      );
    }
    for (let i = 0; i < 6; i++) {
      patch(
        'scrap',
        camp.x + Math.sin(face + (i - 2.5) * 0.25) * (45 + i * 6),
        camp.z + Math.cos(face + (i - 2.5) * 0.25) * (45 + i * 6),
        3,
        2.2,
        2,
      );
    }

    // Mixed far nodes so the map has enough gather loops of every kind
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + 1.1;
      const r = 55 + (i % 6) * 10;
      const cx = camp.x + Math.cos(ang) * r;
      const cz = camp.z + Math.sin(ang) * r;
      const kinds: ResourceKind[] = ['stone', 'fiber', 'scrap', 'tree'];
      const kind = kinds[i % kinds.length];
      patch(kind, cx, cz, kind === 'tree' ? 3 : 4, kind === 'stone' ? 2.6 : 3.0, kind === 'stone' ? 4 : 3, true);
    }

    return out;
  }

  const state: GameState = {
    players: { p1: { id: 'p1', profile: 'adult', char: 'hero', online: true, host: true } },
    activeId: 'p1',
    slices: {},
    tickNo: 0,
    seed,
    mapId,
    worldV,
    timeOfDay: 0.38,
    weather: 'clear',
    wind: 0.4,
    quality: 'high',
    familyMode: false,
    localeReady: true,
    player: {
      id: 'hero',
      // Outside A-frame tent footprint so third-person cam isn't filled by canvas walls
      position: { x: camp.x + 3.2, y: camp.y + 1, z: camp.z + 3.6 },
      velocity: { x: 0, y: 0, z: 0 },
      yaw: Math.atan2(lake.x, lake.z - 4),
      pitch: 0.12,
      grounded: true,
      crouching: false,
      sprinting: false,
      inWater: false,
      anim: 'idle',
      aiming: false,
      mounted: false,
      work: null,
      slots: {
        shirt: '#9eb6d4',
        pants: '#7aa0c8',
        hair: '#1c1410',
        accent: '#e8b8c8',
      },
    },
    companion: {
      id: 'adam',
      x: camp.x + 1.2,
      y: camp.y,
      z: camp.z + 5.2,
      yaw: 0,
      carried: false,
      anim: 'idle',
      helping: false,
    },
    companions: {
      jacqueline: defaultJacqueline(camp),
    },
    cameraMode: 'third',
    camp: { ...camp },
    lake: { ...lake },
    hotbar: [...HOTBAR_TOOLS],
    hotbarIndex: 0,
    activeSlot: 0,
    inventory: [
      { id: 'wood', qty: 24 },
      { id: 'stone', qty: 12 },
      { id: 'fiber', qty: 16 },
      { id: 'hide', qty: 2 },
      { id: 'scrap', qty: 4 },
      { id: 'hammer', qty: 1 },
    ],
    animals: spawnFauna(mapId),
    resources: spawnResources(),
    horses: [
      { id: 'h1', x: camp.x + 12, y: heightAt(camp.x + 12, camp.z + 8), z: camp.z + 8, yaw: 0.5, mounted: false, tamed: true },
      { id: 'h2', x: camp.x - 14, y: heightAt(camp.x - 14, camp.z + 16), z: camp.z + 16, yaw: -0.7, mounted: false, tamed: false },
      { id: 'h3', x: camp.x + 22, y: heightAt(camp.x + 22, camp.z - 6), z: camp.z - 6, yaw: 1.1, mounted: false, tamed: false },
      { id: 'h4', x: camp.x - 8, y: heightAt(camp.x - 8, camp.z - 18), z: camp.z - 18, yaw: -0.2, mounted: false, tamed: false },
      { id: 'h5', x: camp.x + 5, y: heightAt(camp.x + 5, camp.z + 28), z: camp.z + 28, yaw: 2.2, mounted: false, tamed: false },
    ],
    npcs: [],
    villages: [],
    caravans: [],
    raids: [],
    selectedVillageId: null,
    discovered: ['camp'],
    childMode: false,
    skills: defaultSkills(),
    away: null,
    walkTarget: null,
    simTime: 0,
    coins: 40,
    builds: [],
    farms: [],
    build: {
      selected: null,
      rot: 0,
      mat: 'wood',
      ghostX: 0,
      ghostY: 0,
      ghostZ: 0,
      canPlace: false,
      pin: false,
      craftRefund: null,
    },
    ward: { on: false, upkeepDays: 3, radius: 18 },
    panel: null, // P0.3: start in-world, no menu/trader overlay
    journal: ['journal.start'],
    story: initialStory(computeStorySites(camp, lake, heightAt, waterLevel)),
    market: initialMarket(),
    controlProfile: 'adventurer',
    album: [],
    saveCode: '',
    captureScore: 0,
    nearNativeId: null,
    focusNativeId: null,
    nearResourceId: null,
    dialog: null,
    craftQueue: [],
    toolDurability: { axe: 100, pick: 100, sickle: 100, hammer: 100 },
    toolLevels: { axe: 1, pick: 1, sickle: 1 },
    equipment: {},
    unlockedRecipes: RECIPES.filter((r) => (r.meta?.unlock ?? 'start') === 'start').map((r) => r.id),
    vitals: {
      hp: 100,
      maxHp: 100,
      stamina: 100,
      maxStamina: 100,
      hunger: 100,
      thirst: 100,
      warmth: 100,
      fatigue: 0,
      breath: 20,
      maxBreath: 20,
      xp: 0,
      xpToNext: 40,
      level: 1,
    },
    labor: { points: 100, max: 100, lastWallMs: Date.now() },
    tradePack: null,
    projectiles: [],
    aimPath: [],
    aimTargetId: null,
    cart: null,
    traderSales: {},
    guild: { id: 'local', name: 'Trailstead', members: ['hero'] },
    workbenchTier: 1,
    controls: {
      lookSense: 1,
      invertY: false,
      btnScale: 1,
      opacity: 0.78,
      leftHand: false,
      autoCam: true,
    },
    craftGoalId: null,
    activeQuest: null,
    speechBubble: null,
    season: mapId === 'florida' ? 'wet' : 'dry',
    rainbowT: 0,
    heroLook: opts.heroLook ? sanitizeHeroLook(opts.heroLook) : defaultHeroLook(),
    parental: { ...defaultParental(), pinOkUntil: 0 },
    nickname: 'Trailhand',
    chatLog: [],
    pet: {
      id: 'luna',
      x: camp.x + 2.5,
      y: camp.y,
      z: camp.z + 3,
      yaw: 0,
      hunger: 80,
      mood: 80,
      task: 'follow',
    },
    coop: { seat: 'parent', sharedStorage: [], helperInbox: [] },
    a11y: { textScale: 1, contrast: false, oneHand: false, colorblind: false, vibrate: true },
    audio: { master: 0.7, muted: false },
    batterySaver: false,
    scienceUnlocked: [],
  };

  {
    const living = spawnLivingWorld();
    state.npcs = living.npcs;
    state.villages = living.villages;
    grantStartCapital(state); // ==== LEAD ==== starting capital: members + village treasuries (one-time)
    addWorld2Content(living.villages);
    // Materialize native builds from village buildings (heights filled)
    state.builds = living.villages.flatMap((v) =>
      v.buildings.map((b) => ({
        uid: b.id,
        id: (b.type === 'forge'
          ? 'furnace'
          : b.type === 'warehouse' || b.type === 'market'
            ? 'crate'
            : b.type === 'gate'
              ? 'gate'
              : b.type === 'workshop'
                ? 'workbench'
                : b.type === 'field'
                  ? 'pen'
                  : b.type === 'hall'
                    ? 'roof'
                    : b.type === 'house' || b.type === 'palisade' || b.type === 'tower'
                      ? 'wall'
                      : 'foundation') as BuildId,
        mat: (b.type === 'forge' || b.type === 'tower' ? 'stone' : 'wood') as 'wood' | 'stone',
        x: b.x,
        y: heightAt(b.x, b.z),
        z: b.z,
        rot: b.rot,
        native: true as const,
        stage: b.stage,
        villageBuildingType: b.type,
      })),
    );
  }

  /** Sum of worn-gear stats (Rust-like clothing). */
  function gearStat(key: 'armor' | 'warmth' | 'mobility' | 'bagSlots'): number {
    let n = 0;
    for (const [slot, id] of Object.entries(state.equipment ?? {})) {
      if (!id) continue;
      const q = state.equipQ?.[slot as GearSlot];
      n += (GEAR[id]?.[key] ?? 0) * (q ? statMult(q.g, 1, q.dur) * sgEffect(id, q.sg) : 1); // ==== ITEMS ==== I5b variant
    }
    return n;
  }
  /** Seconds between hammer strokes while crafting (one craftHit event each). */
  const CRAFT_STROKE_SEC = 0.6;
  const craftStrokeTs: Record<string, number> = {};
  /** Hero shows the crafting animation: queue running, standing still, hands free. */
  function isCraftPose(): boolean {
    const pl = state.player;
    return (
      state.craftQueue.length > 0 &&
      !pl.mounted &&
      !pl.aiming &&
      !pl.swimming &&
      !pl.work &&
      Math.hypot(pl.velocity.x, pl.velocity.z) < 0.4
    );
  }
  /** Finish a recipe: items go to the bag, placeables appear in front of the player. */
  function completeRecipe(r: (typeof RECIPES)[number], qty: number, toastKey: string, focus = 0) { // ==== LEAD ==== CRAFT-2 6 focus
    const outId = recipeOutputId(r);
    const icon = recipeIcon(r);
    const pp = state.player.position;
    const f = forwardOf(state.player.yaw);
    if (r.meta?.farm) {
      const fx = Math.round((pp.x + f.x * 2) / 2) * 2;
      const fz = Math.round((pp.z + f.z * 2) / 2) * 2;
      if (!state.farms.some((fm) => Math.hypot(fm.x - fx, fm.z - fz) < 2)) {
        state.farms.push({
          id: `f${state.farms.length}`,
          x: fx,
          z: fz,
          growT: FARM_CFG.growSeconds * (1 - skillEffects(state).farmCut),
          ready: false,
        });
      }
      pending.push({ type: 'toast', key: FARM_CFG.toastPlant });
    } else if (r.meta?.place) {
      // G148: craft opens Rust-like placement — finger aims the ghost; Place confirms; Cancel refunds.
      const placeId = r.meta.place;
      const ahead = placeId === 'cabin' ? 4.5 : 2;
      const snap = BUILDABLES.find((b) => b.id === placeId)?.snap ?? 1;
      const px = Math.round((pp.x + f.x * ahead) / snap) * snap;
      const pz = Math.round((pp.z + f.z * ahead) / snap) * snap;
      const refund: Partial<Record<ItemId, number>> = {};
      for (const [k, v] of Object.entries(r.cost)) {
        if ((v ?? 0) > 0) refund[k as ItemId] = (refund[k as ItemId] ?? 0) + (v ?? 0) * qty;
      }
      state.build.selected = placeId;
      state.build.mat = placeId === 'campfire' || placeId === 'furnace' ? 'stone' : 'wood';
      state.build.ghostX = px;
      state.build.ghostZ = pz;
      state.build.ghostY = heightAt(px, pz);
      state.build.pin = false;
      state.build.craftRefund = refund;
      state.build.canPlace = canPlace(placeId, px, state.build.ghostY, pz, state.build.rot).ok;
      state.panel = null;
      pending.push({ type: 'toast', key: 'toast.build_drag' });
    } else if (craftOutput(state, r, qty, seed, pending, focus)) { // ==== ITEMS ==== T-18 station wear + unique durable outputs
    } else if (r.qty > 0) {
      addItem(state.inventory, r.output, r.qty * qty);
    }
    pending.push(
      { type: 'craft', item: outId, icon, qty: r.qty > 0 ? r.qty * qty : 1, x: pp.x, y: pp.y + 0.6, z: pp.z },
      { type: 'toast', key: toastKey, args: { item: outId, qty: r.qty > 0 ? r.qty * qty : 1 } },
    );
    journalCrafted(state, pending, state.activeId, outId); // ==== LEAD ==== CRAFT-2 §6.2 journal
    { const bp = grantByproduct(state, seed, r.id, qty); if (bp) pending.push({ type: 'toast', key: 'toast.byproduct', args: { item: bp.item, qty: bp.qty } }); } // ==== ITEMS ==== C2-5 by-product
    preferItemsToast(pending, 0); // ==== ITEMS ==== I-B2e grade toast instead of a duplicate "Made: X" (HUD shows 2 toasts)
    if (r.output === 'trade_pack' && r.qty > 0) {
      state.tradePack = { packed: true, value: 40 + (r.meta?.labor ?? 0) };
      pending.push({ type: 'toast', key: 'toast.pack_ready' });
    }
  }
  function bagCap(): number {
    return levelStats(state.vitals.level).bagSlots + skillEffects(state).bagSlots + Math.floor(gearStat('bagSlots') + 1e-9);
  }
  /** Damage to the player: armor reduces it; Family never goes below a safe floor; elsewhere 0 HP = wake at camp. */
  function hurtPlayer(dmg: number, toastKey: string) {
    const A = BALANCE.fauna.aggro;
    if (!state.familyMode && shielded(state, state.activeId)) return; // ==== COMBAT ==== K7 respawn shield
    const armor = Math.min(60, gearStat('armor')) / 100;
    armorHit(state, pending); // ==== ITEMS ==== T-18 worn armour wears on damage taken
    let d = dmg * (1 - armor);
    // G168: while mounted, the horse takes the hit (Hardcore can down it; Family floors at 1)
    if (state.player.mounted) {
      const hit = horseTakeDamage(state, d, isHardcore());
      finishWork(false);
      pending.push({ type: 'toast', key: hit.downed ? 'toast.horse_downed' : 'toast.horse_hurt' });
      pending.push({ type: 'fx', name: 'hurt', x: state.player.position.x, y: state.player.position.y, z: state.player.position.z });
      return;
    }
    const v = state.vitals;
    if (state.familyMode) {
      d *= A.familyDamageMul;
      v.hp = Math.max(Math.min(v.hp, A.familyMinHp), v.hp - d);
    } else v.hp = Math.max(0, v.hp - d);
    finishWork(false);
    pending.push({ type: 'toast', key: toastKey });
    pending.push({ type: 'fx', name: 'hurt', x: state.player.position.x, y: state.player.position.y, z: state.player.position.z });
    if (v.hp <= 0) {
      noteKnockOut(state, state.activeId, state.player.position.x, state.player.position.z, 'fauna'); // ==== COMBAT ==== K7
      v.hp = Math.max(1, v.maxHp * 0.3);
      const p = state.player.position;
      // ==== GROK:spawnBed begin ==== Rust bag / else starter camp
      const wake = respawnAt(state);
      p.x = wake.x;
      p.z = wake.z;
      p.y = heightAt(p.x, p.z) + 1;
      // ==== GROK:spawnBed end ====
      pending.push({ type: 'toast', key: 'toast.knocked_out' });
    }
  }

  /** Which tool harvests which node (carcass: axe or pick, like Rust). */
  function toolFits(kind: ResourceKind, tool: ItemId | null | undefined): boolean {
    if (!tool) return false;
    if (kind === 'carcass') return tool === 'axe' || tool === 'pick';
    return TOOL_FOR[kind] === tool;
  }
  const isHardcore = () => !!state.parental.hardcoreUnlocked && !state.familyMode;

  /** Melee hit on an animal with axe/pick/sickle. Returns true if an animal was in reach. */
  function meleeAnimal(tool: ItemId, closerThan = Infinity): boolean {
    const F = BALANCE.fauna;
    const p = state.player.position;
    const photoOnly = (ANIMALS as unknown as { photoOnly?: string[] }).photoOnly ?? [];
    let best: (typeof state.animals)[number] | null = null;
    let bd = Math.min(F.meleeRange, closerThan);
    for (const a of state.animals) {
      if (a.dead || isBirdKind(a.kind) || isWaterKind(a.kind) || photoOnly.includes(a.kind)) continue;
      const d = Math.hypot(a.x - p.x, a.z - p.z);
      if (d < bd) {
        bd = d;
        best = a;
      }
    }
    if (!best) return false;
    if ((best.hitCd ?? 0) > 0) return true;
    best.hitCd = F.meleeCooldownSec;
    state.player.yaw = Math.atan2(best.x - p.x, best.z - p.z);
    state.player.anim = ANIM_FOR[tool === 'pick' ? 'stone' : 'tree'] ?? 'swing_axe';
    best.fear = 3;
    best.yaw = Math.atan2(best.x - p.x, best.z - p.z);
    if (!isHardcore()) {
      pending.push({ type: 'toast', key: 'toast.family_no_kill' });
      return true;
    }
    const hpTab = F.hp as Record<string, number>;
    if (best.maxHp == null) {
      best.maxHp = hpTab[best.kind] ?? hpTab.default!;
      best.hp = best.maxHp;
    }
    const tierSpeed = BALANCE.gather.toolTiers[Math.max(0, Math.min(4, (state.toolLevels[tool] ?? 1) - 1))]!.speed;
    const dmg = ((F.toolDamage as Record<string, number>)[tool] ?? 8) * levelPower(state.vitals.level).animalDamage * tierSpeed; // ==== ITEMS ====
    best.hp = Math.max(0, (best.hp ?? best.maxHp) - dmg);
    state.vitals.stamina = Math.max(0, state.vitals.stamina - BALANCE.stamina.gather);
    pending.push({ type: 'fx', name: 'hit', x: best.x, y: best.y + 0.8, z: best.z });
    if (best.hp <= 0) {
      best.dead = true;
      best.deadT = 0;
      best.anim = 'dead';
      best.fear = 0;
      const units = (F.carcassUnits as Record<string, number>)[best.kind] ?? F.carcassUnits.default!;
      state.resources.push({ id: `carcass_${best.id}`, kind: 'carcass', x: best.x, y: best.y, z: best.z, hp: units, maxHp: units, respawn: 0 });
      if (!state.album.includes(best.kind)) state.album.push(best.kind);
      gainXp(8);
      pending.push({ type: 'toast', key: 'toast.animal_down' });
    }
    return true;
  }

  /** Remove a finished carcass and bring the animal back far from the player. */
  function clearCarcass(nodeId: string) {
    state.resources = state.resources.filter((r) => r.id !== nodeId);
    const a = state.animals.find((x) => `carcass_${x.id}` === nodeId);
    if (!a) return;
    const p = state.player.position;
    const ang = rng.next() * Math.PI * 2;
    const r = BALANCE.fauna.respawnMinDist + rng.next() * 60;
    a.x = p.x + Math.cos(ang) * r;
    a.z = p.z + Math.sin(ang) * r;
    a.y = heightAt(a.x, a.z);
    a.dead = false;
    a.deadT = 0;
    a.hp = a.maxHp;
    a.anim = 'walk';
  }

  /** End the current timed gathering session; optional summary toast "+N 🪵". */
  function finishWork(summary = true) {
    const w = state.player.work;
    if (!w) return;
    state.player.work = null;
    if (summary && w.total > 0) {
      const id = DROP_FOR[w.kind].id;
      pending.push({ type: 'toast', key: 'toast.gathered', args: { qty: w.total, icon: ITEMS[id]?.icon ?? id } });
    }
    if (['swing_axe', 'swing_pick', 'use_tool'].includes(state.player.anim)) state.player.anim = 'idle';
  }

  function gainXp(amount: number) {
    gainXpP2(state, amount, pending); // ==== ITEMS ==== PROGRESSION-2: no ceiling, convex cost, no refill
  }


  let walkDriven = false;
  let moveX = 0;
  let moveZ = 0;
  let wantJump = false;
  let weatherT = 0;
  const pending: GameEvent[] = [];
  let lightningT = 6;
  let uid = 1;
  let discTimer = 0;

  let questScan = 0;
  const storyEnv = () => ({ events: pending, day: Math.floor(state.simTime / DAY_SEC) });
  const econ = economyHooks({ tickMarket: (s, env) => tickMarket(s, env), ...opts.economy }); // ==== ITEMS ==== I-C8 injectable economy (offline: NPC-only traders); defaults = online
  const marketEnv = () => econ.marketEnv({ // ==== ITEMS ==== I-C8
    events: pending,
    bagCap: (id: string) => {
      if (id === state.activeId) return bagCap();
      const sl = state.slices[id];
      return sl ? levelStats(sl.vitals.level).bagSlots : 0;
    },
  });
  const equipped = () => state.hotbar[state.hotbarIndex];

  function angerVillage(villageId: string, exceptId?: string) {
    for (const n of state.npcs) {
      if (n.villageId !== villageId) continue;
      n.mood = 'raid';
      if (n.id !== exceptId && n.role !== 'child' && rng.next() < 0.65) n.hostile = true;
    }
  }

  function playerMeleeDamage(): number {
    const tool = equipped();
    if (!weaponHit(state, tool, pending)) return 6; // ==== ITEMS ==== T-18 a hit wears the tool; broken = bare hands
    if (tool === 'axe' || tool === 'pick') return 18;
    if (tool === 'hammer') return 14;
    if (tool === 'sickle') return 10;
    if (tool === 'lasso' || tool === 'sling') return 8;
    return 6;
  }

  function lootNative(n: NpcState) {
    if (n.role === 'trader') {
      addItem(state.inventory, 'scrap', 2);
      addItem(state.inventory, 'fiber', 3);
      addItem(state.inventory, 'hide', 1);
    } else if (n.role === 'hunter') {
      addItem(state.inventory, 'meat', 2);
      addItem(state.inventory, 'hide', 2);
      addItem(state.inventory, 'wood', 1);
    } else if (n.role === 'rancher') {
      addItem(state.inventory, 'fiber', 2);
      addItem(state.inventory, 'meat', 1);
      addItem(state.inventory, 'wood', 2);
    } else {
      addItem(state.inventory, 'fiber', 2);
      addItem(state.inventory, 'stone', 1);
    }
  }

  function defeatNative(n: NpcState) {
    lootNative(n);
    gainXp(12);
    state.captureScore += 5;
    const idx = state.npcs.findIndex((x) => x.id === n.id);
    if (idx >= 0) state.npcs.splice(idx, 1);
    if (state.nearNativeId === n.id) state.nearNativeId = null;
    pending.push({ type: 'toast', key: 'toast.native_defeat', args: { role: n.role } });
    pending.push({ type: 'fx', name: 'gather', x: n.x, y: n.y + 1, z: n.z });
  }

  function hitNative(n: NpcState, dmg: number) {
    n.hostile = true;
    n.mood = 'raid';
    n.anim = 'fight';
    n.job = 'hunt';
    n.jobT = 8;
    n.hp = Math.max(0, n.hp - dmg);
    angerVillage(n.villageId, n.id);
    state.player.anim = 'swing_axe';
    state.vitals.stamina = Math.max(0, state.vitals.stamina - BALANCE.stamina.talkOrInteract);
    if (n.hp <= 0) defeatNative(n);
    else pending.push({ type: 'toast', key: 'toast.native_hit', args: { hp: Math.ceil(n.hp) } });
  }

  const canPlace = (id: BuildId, x: number, _y: number, z: number, _rot: number) => {
    const def = BUILDABLES.find((b) => b.id === id);
    if (!def) return { ok: false, reason: 'unknown' };
    if (Math.hypot(x - state.camp.x, z - state.camp.z) > state.ward.radius + 8 && state.ward.on === false) {
      // allow near camp always
    }
    for (const b of state.builds) {
      if (Math.hypot(b.x - x, b.z - z) < 1.2) return { ok: false, reason: 'overlap' };
    }
    if (nearLandmark(state, x, z)) return { ok: false, reason: 'landmark' };
    const h = heightAt(x, z);
    if (h < waterLevel + 0.5) return { ok: false, reason: 'water' };
    if (!placementSupported(state.builds, id, x, heightAt(x, z), z)) return { ok: false, reason: 'no_support' };
    // G148: craft already paid — skip bag cost while placing that deploy
    if (!state.build.craftRefund) {
      for (const [k, v] of Object.entries(buildCost(def, state.build.mat))) {
        const have = state.inventory.find((i) => i.id === (k as ItemId))?.qty ?? 0;
        if (have < (v ?? 0)) return { ok: false, reason: 'cost' };
      }
    }
    return { ok: true };
  };

  const cartNearPlayer = () => {
    const c = state.cart;
    if (!c) return null;
    const p = state.player.position;
    return Math.hypot(c.x - p.x, c.z - p.z) <= CART_REACH ? c : null;
  };
  const takeFromCart = (c: NonNullable<GameState['cart']>, id: string, n: number) => {
    if (!c.cargo) return;
    c.cargo[id] = Math.max(0, (c.cargo[id] ?? 0) - n);
    if (!c.cargo[id]) delete c.cargo[id];
  };

  const removeBuild = (uid: string) => {
    const i = state.builds.findIndex((b) => b.uid === uid);
    if (i >= 0) state.builds.splice(i, 1);
  };
  /** Pieces that lost their support fall; repeats until the structure is stable. */
  const settleStructures = (): number => settleBuilds(state, unsupported, heightAt, pending); // ==== WORLD ==== W18: Hardcore only, contents spill
  /** A shot flies through the point under the centre dot: the camera ray (boom 5.5 m behind and above the hero),
   *  aimed at 35 m, with gravity compensated so the dot is where the dart lands at that range. */
  const shotFrom = (speed: number) => {
    const p = state.player;
    const fwd = forwardOf(p.yaw);
    const cam = aimCamera({ yaw: p.yaw, pitch: p.pitch, x: p.position.x, y: p.position.y, z: p.position.z, crouching: p.crouching }, true);
    const dir = cam.dir;
    // Range of the dot: first animal or ground on the camera ray, else 35 m.
    let tgt = { x: cam.x + dir.x * 35, y: cam.y + dir.y * 35, z: cam.z + dir.z * 35 };
    for (let r = 2; r <= 35; r += 0.5) {
      const qx = cam.x + dir.x * r;
      const qy = cam.y + dir.y * r;
      const qz = cam.z + dir.z * r;
      if (heightAt(qx, qz) > qy || aimFoeAt(state, qx, qy, qz, 1.2) || state.animals.some((a) => Math.abs(a.x - qx) < 1.2 && Math.abs(a.z - qz) < 1.2 && qy > heightAt(a.x, a.z) && qy < heightAt(a.x, a.z) + 2)) { // ==== COMBAT ==== P0-5 the dot stops on mobs / bosses
        tgt = { x: qx, y: qy, z: qz };
        break;
      }
    }
    const m = { x: p.position.x + fwd.x * 0.8, y: p.position.y + 1.2, z: p.position.z + fwd.z * 0.8 };
    let dx = tgt.x - m.x;
    let dy = tgt.y - m.y;
    let dz = tgt.z - m.z;
    const d = Math.hypot(dx, dy, dz) || 1;
    dx /= d;
    dy /= d;
    dz /= d;
    const T = d / speed;
    if (speed > 0) { const v = aimVelocity(m, tgt, speed, ballisticOf(equipped()), state.wind); return { x: m.x, y: m.y, z: m.z, vx: v.x, vy: v.y, vz: v.z }; } // ==== COMBAT ==== C-B3 drag + wind + gravity solved onto the dot
    return { x: m.x, y: m.y, z: m.z, vx: dx * speed + state.wind * 1.8, vy: dy * speed + 4.9 * T, vz: dz * speed };
  };
  const nearBuild = (uid: string, reach = 4.5): PlacedBuild | null => {
    const b = state.builds.find((x) => x.uid === uid);
    if (!b || !isPlayerBuilt(b)) return null;
    const p = state.player.position;
    return Math.hypot(b.x - p.x, b.z - p.z) <= reach ? b : null;
  };

  // ── M3: multi-player. Per-player fields live at the top level for the active member and in
  // state.slices for everyone else; commands for another member swap that slice in for the call.
  const captureSlice = (): PlayerSlice => {
    const out: Record<string, unknown> = {};
    for (const k of SLICE_KEYS) out[k] = (state as unknown as Record<string, unknown>)[k];
    out.input = { moveX, moveZ, wantJump, walkDriven };
    return out as unknown as PlayerSlice;
  };
  const loadSlice = (sl: PlayerSlice) => {
    for (const k of SLICE_KEYS) (state as unknown as Record<string, unknown>)[k] = (sl as unknown as Record<string, unknown>)[k];
    moveX = sl.input.moveX;
    moveZ = sl.input.moveZ;
    wantJump = sl.input.wantJump;
    walkDriven = sl.input.walkDriven;
  };
  const withPlayer = <T>(id: string, fn: () => T): T => {
    if (id === state.activeId) return fn();
    const target = state.slices[id];
    if (!target) throw new Error(`no slice ${id}`);
    const prev = state.activeId;
    state.slices[prev] = captureSlice();
    delete state.slices[id];
    loadSlice(target);
    state.activeId = id;
    const ev0 = pending.length;
    try {
      return fn();
    } finally {
      for (let i = ev0; i < pending.length; i++) if (pending[i]!.pid === undefined) pending[i]!.pid = id;
      state.slices[id] = captureSlice();
      const back = state.slices[prev]!;
      delete state.slices[prev];
      loadSlice(back);
      state.activeId = prev;
    }
  };
  const freshSlice = (char: CharId, n: number): PlayerSlice => {
    const base = JSON.parse(JSON.stringify(mpTemplate)) as PlayerSlice;
    base.player.id = char;
    base.player.position.x += (n % 3) * 2 - 2;
    base.player.position.z += Math.floor(n / 3) * 2 + 2;
    return base;
  };
  const snapshots = new Map<number, Json>();
  const jsonState = (): Json => {
    const out = JSON.parse(
      JSON.stringify({
        state,
        weatherT,
        uid,
        discTimer,
        villageSeqs,
        rng: rng.getState(),
        villageRng: villageRng.getState(),
      }),
    ) as { state: GameState };
    // Wall-clock stamps are per-process, never part of the shared world state.
    out.state.labor.lastWallMs = 0;
    for (const sl of Object.values(out.state.slices)) sl.labor.lastWallMs = 0;
    return out as unknown as Json;
  };
  type TickScope = 'all' | 'world' | 'player';
  const tickScoped = (dt: number, scope: TickScope): void => {
      // ==== WORLD begin ====
      if (worldV === 2 && !(dt > 0)) return; // client's first rAF dt can be negative (-6 s on v2 load) = 110 m/s launch; v1 untouched
      if (worldV === 2) syncLiveTerrain(state, terrainLive); // T-36 WE10d: guest phone takes the room's newer ground
      if (scope !== 'player') keepCollapsePiles(state); // W18: collapse piles never expire
      // ==== WORLD end ====
      const W = scope !== 'player';
      const P = scope !== 'world';
      const isHost = !!state.players[state.activeId]?.host;
      if (W) {
        state.tickNo++;
      }
      if (P) state.activeSlot = state.hotbarIndex;
      if (W && state.speechBubble && Date.now() > state.speechBubble.until) state.speechBubble = null;
      const p = state.player;
      if (W) {
      weatherT += dt;
      {
        const sNow = seasonFor(state.mapId, state.simTime);
        if (sNow !== state.season) {
          state.season = sNow;
          pending.push({ type: 'toast', key: sNow === 'wet' ? 'toast.season_wet' : 'toast.season_dry' });
        }
        if (state.weather === 'storm' && state.mapId === 'florida') {
          lightningT -= dt;
          if (lightningT <= 0) {
            lightningT = 5 + rng.next() * 9;
            const a = rng.next() * Math.PI * 2;
            const r = 25 + rng.next() * 55;
            const lx = state.player.position.x + Math.cos(a) * r;
            const lz = state.player.position.z + Math.sin(a) * r;
            pending.push({ type: 'fx', name: 'lightning', x: lx, y: heightAt(lx, lz), z: lz });
          }
        }
      }
      // ==== LEAD begin: owner climate request (ChatGPT #365 shared/world-climate.ts): one seeded roll every 600 sim seconds, clear dominates,
      // bad weather always clears at the next check ====
      if (skyClock.legacyWeather && weatherT > 45) {
        // legacy roll (replays of logs recorded before the climate request, LEGACY_SKY_CLOCK)
        weatherT = 0;
        const tod = state.timeOfDay;
        const afternoon = tod > 0.45 && tod < 0.7;
        if (state.mapId === 'florida') {
          const wetBoost = stormBoost(state.season);
          if (state.weather === 'clear' && afternoon && rng.next() > 0.35 - wetBoost)
            state.weather = rng.next() > 0.5 ? 'storm' : 'rain';
          else if (state.weather !== 'clear' && rng.next() > 0.4) {
            if (state.weather === 'rain' || state.weather === 'storm') state.rainbowT = 18;
            state.weather = 'clear';
          } else if (state.weather === 'clear' && rng.next() > 0.85) state.weather = 'fog';
        } else {
          const prev = state.weather;
          state.weather = state.weather === 'clear' ? (rng.next() > 0.5 ? 'rain' : 'storm') : 'clear';
          if (prev !== 'clear' && state.weather === 'clear') state.rainbowT = 12;
        }
      } else if (!skyClock.legacyWeather && weatherT >= WEATHER_INTERVAL_SECONDS) {
        weatherT %= WEATHER_INTERVAL_SECONDS;
        const prev = state.weather;
        state.weather = nextWorldWeather(prev, rng.next(), state.mapId === 'florida', state.season === 'wet', state.timeOfDay);
        if ((prev === 'rain' || prev === 'storm') && state.weather === 'clear') state.rainbowT = state.mapId === 'florida' ? 18 : 12;
      }
      // ==== LEAD end ====
      state.wind = 0.25 + Math.sin(state.timeOfDay * 6) * 0.2 + (state.weather === 'storm' ? 0.35 : 0);
      // ==== LEAD ==== 3 h daylight + 1 h night (was a 4.8-minute cycle); the legacy mode keeps the exact old float formula (replays hash it)
      state.timeOfDay = skyClock.legacyWeather ? (state.timeOfDay + dt * 0.0035) % 1 : advanceSkyClock(state.timeOfDay, dt, skyClock);
      if (state.rainbowT > 0) state.rainbowT = Math.max(0, state.rainbowT - dt);
      }

      if (P && isHost) {
      // Aim trajectory preview (dart drop + wind) — also while just holding a dart rifle / net gun,
      // so the HUD crosshair can sit on the predicted impact point
      state.aimTargetId = null;
      if (state.player.aiming || equipped() === 'dart_rifle' || equipped() === 'net_gun') {
        let aimTargetId: string | null = null;
        const tool = equipped();
        const speed = rangedSpeed(tool); // ==== COMBAT ==== P0-4 data/ranged.json (net 18, dart/sling 26)
        const sf = shotFrom(speed);
        let x = sf.x;
        let y = sf.y;
        let z = sf.z;
        let vx = sf.vx;
        let vy = sf.vy;
        let vz = sf.vz;
        const path: { x: number; y: number; z: number }[] = [];
        const step = 0.05;
        for (let t = 0; t < 1.6; t += step) {
          path.push({ x, y, z });
          ({ x, y, z, vx, vy, vz } = stepFlight({ x, y, z, vx, vy, vz }, ballisticOf(tool), state.wind, step)); // ==== COMBAT ==== C-B3
          if (y < heightAt(x, z) + 0.2) break;
          // Stop at the first animal the dart would hit, so the crosshair shows it is on target
          const tgt = state.animals.find(
            (a) => !a.dead && Math.hypot(a.x - x, a.z - z) < 1.6 && Math.abs(a.y + 0.6 - y) < 1.8,
          );
          const foe = tgt ? null : aimFoeAt(state, x, y, z); // ==== COMBAT ==== P0-5 mobs (purple Murk kin) and bosses turn the reticle red too
          if (tgt || foe) { // ==== COMBAT ==== P0-5
            path.push({ x, y, z });
            aimTargetId = tgt?.id ?? foe; // ==== COMBAT ==== P0-5
            break;
          }
        }
        state.aimPath = path;
        state.aimTargetId = aimTargetId;
      }

      }
      if (W) {
      if (state.logs?.length) stepLogs(state.logs, dt, { ctx: terrainCtx, walkers: logWalkers(state) }, (l) => (state.drops ??= []).push(logPile(l, `d${uid++}`))); // ==== WORLD ==== W-C1
      // Ground drops: after a short toss the player picks them up by walking over them (bag space permitting).
      if (state.drops?.length) {
        stepDrops(state, dt, heightAt, terrainCtx); // ==== ITEMS ==== I-B1 toss, bounce, settle, merge (server-authoritative, pickup unchanged); GFX-57 float / sink in water
        for (let i = state.drops.length - 1; i >= 0; i--) {
          const d = state.drops[i]!;
          d.t += dt;
          if (d.t > 180 && !d.row) { // ==== ITEMS ==== a dropped unique item never expires
            state.drops.splice(i, 1);
            continue;
          }
        }
        pickupDrops(state, { events: pending, bagCap }); // ==== ITEMS ==== walk-over pickup: the active member…
        for (const m of Object.values(state.players)) if (m.id !== state.activeId && m.online && state.slices[m.id]) withPlayer(m.id, () => pickupDrops(state, { events: pending, bagCap })); // ==== ITEMS ==== …and every other online member (was host only)
      }
      // Integrate projectiles — gravity, wind, animal hit
      for (let i = state.projectiles.length - 1; i >= 0; i--) {
        const pr = state.projectiles[i]!;
        pr.life -= dt;
        stepFlight(pr, ballisticOf(pr.tool), state.wind, dt); // ==== COMBAT ==== C-B3 per-tool drag / wind (no tool = legacy)
        if (trunkHit(state, pr, dt, heightAt, pending)) { state.projectiles.splice(i, 1); continue; } // ==== COMBAT ==== C-B2a tree trunks stop shots
        if (strawHit(state, pr, dt, heightAt, pending)) { state.projectiles.splice(i, 1); continue; } // ==== COMBAT ==== S-fbd6b06 village straw targets: practice, points
        if (pr.sling) { if (slingStone(state, pr, { events: pending, heightAt }, dt) || pr.life <= 0 || pr.y < heightAt(pr.x, pr.z)) state.projectiles.splice(i, 1); continue; } // ==== COMBAT ==== a stone: sling hit, scares animals, never captures
        if (pr.tool === 'bow') { if (bowArrow(state, pr, { events: pending, heightAt }, dt) || pr.life <= 0 || pr.y < heightAt(pr.x, pr.z)) state.projectiles.splice(i, 1); continue; } // ==== COMBAT ==== RANGED-1 R2 an arrow: blunt (gentle) / harm (Hardcore), never captures
        if (pr.tool === 'crossbow') { if (crossbowBolt(state, pr, { events: pending, heightAt }, dt) || pr.life <= 0 || pr.y < heightAt(pr.x, pr.z)) state.projectiles.splice(i, 1); continue; } // ==== COMBAT ==== K8c a bolt harms (Hardcore), never captures
        let hit = !!hitMobAt(state, pr.x, pr.y, pr.z, pr.kind === 'net' ? 'net' : 'dart', { events: pending, heightAt });
        if (!hit) for (const a of state.animals) {
          if (a.dead) continue;
          if (Math.hypot(a.x - pr.x, a.z - pr.z) < 1.6 && Math.abs(a.y + 0.6 - pr.y) < 1.8) {
            if (ANIMALS.photoOnly.includes(a.kind)) {
              if (!state.album.includes(a.kind)) state.album.push(a.kind);
              pending.push({ type: 'toast', key: 'toast.photo_only' });
              hit = true;
              break;
            }
            if (captureHit(state, a, pr.kind === 'net' ? 'net' : 'dart', { events: pending }) !== 'capture') { hit = true; break; } // ==== COMBAT ==== K6 alert → calm → captured
            const dist = Math.hypot(a.x - state.player.position.x, a.z - state.player.position.z);
            const score = Math.max(5, Math.round(40 - dist));
            state.captureScore += score;
            if (!state.album.includes(a.kind)) state.album.push(a.kind);
            addItem(state.inventory, 'meat', 1);
            addItem(state.inventory, 'hide', 1);
            gainXp(12 + Math.floor(score / 4));
            pending.push({
              type: 'capture',
              animalId: a.id,
              zone: mapId,
              distance: dist,
              score,
            });
            pending.push({ type: 'toast', key: 'toast.capture', args: { score, kind: a.kind } });
            reactCaptureJoy(state);
            a.x += 80;
            a.z += 80;
            a.y = heightAt(a.x, a.z);
            hit = true;
            break;
          }
        }
        const groundY = heightAt(pr.x, pr.z);
        if (hit || pr.life <= 0 || pr.y < groundY) {
          if (!hit && pr.life <= 0) pending.push({ type: 'toast', key: 'toast.miss' });
          state.projectiles.splice(i, 1);
        }
      }

      // Break reminder + quiet hours
      if (shouldRemindBreak(state.parental)) {
        state.parental.lastBreakRemindAt = Date.now();
        pending.push({ type: 'toast', key: 'toast.break_time' });
      }
      // G160: quiet soft-cap raised with engine (.45) — was .25 and killed the world bed
      if (inQuietHours(state.parental) && state.audio.master > 0.45) {
        state.audio.master = 0.45;
      }

      // Luna pet AI
      {
        const pet = state.pet;
        pet.hunger = Math.max(0, pet.hunger - dt * 0.05);
        const px = state.player.position.x;
        const pz = state.player.position.z;
        if (pet.task === 'follow' || pet.task === 'walk' || pet.task === 'help') {
          const dx = px - pet.x;
          const dz = pz - pet.z;
          const d = Math.hypot(dx, dz);
          if (d > 2.2) {
            pet.x += (dx / d) * Math.min(4.2, d) * dt;
            pet.z += (dz / d) * Math.min(4.2, d) * dt;
            pet.yaw = Math.atan2(dx, dz);
          }
          pet.y = heightAt(pet.x, pet.z);
        }
        if (pet.task === 'fetch' && state.nearResourceId) {
          const r = state.resources.find((n) => n.id === state.nearResourceId);
          if (r) {
            pet.x += (r.x - pet.x) * dt;
            pet.z += (r.z - pet.z) * dt;
            pet.y = heightAt(pet.x, pet.z);
          }
        }
      }

      // Cart follows hitched horse
      if (state.cart?.hitchedHorseId) {
        const h = state.horses.find((x) => x.id === state.cart!.hitchedHorseId);
        if (h) {
          {
            const f = forwardOf(h.yaw);
            state.cart.x = h.x - f.x * 2.2;
            state.cart.z = h.z - f.z * 2.2;
          }
          state.cart.y = heightAt(state.cart.x, state.cart.z);
          state.cart.yaw = h.yaw;
        }
      }

      }
      if (P && isHost) {
      // ghost build — G148: follow look only until the finger pins a spot (Rust-like)
      if (state.build.selected) {
        if (!state.build.pin) {
          const dist = 3.5;
          const fGhost = forwardOf(p.yaw);
          const gx = p.position.x + fGhost.x * dist;
          const gz = p.position.z + fGhost.z * dist;
          const snap = BUILDABLES.find((b) => b.id === state.build.selected)?.snap ?? 2;
          state.build.ghostX = Math.round(gx / snap) * snap;
          state.build.ghostZ = Math.round(gz / snap) * snap;
        }
        state.build.ghostY = heightAt(state.build.ghostX, state.build.ghostZ);
        state.build.canPlace = canPlace(
          state.build.selected,
          state.build.ghostX,
          state.build.ghostY,
          state.build.ghostZ,
          state.build.rot,
        ).ok;
      }

      }
      if (P) {
      // K5: tap-to-walk drives the stick until arrival, a real stick push, or a panel
      if (state.walkTarget) {
        const wt = state.walkTarget;
        const pp = state.player.position;
        // ==== WORLD begin ==== T-36 W4: v2 tap-to-walk follows a planned route (roads, bridges; around water and cliffs)
        walkPathTick(wt, pp, dt, terrainCtx); // W23: v1 too (lake disc + slopes; the child walks round the lake, not into it)
        // ==== WORLD end ====
        const dx = wt.x - pp.x;
        const dz = wt.z - pp.z;
        const dd = Math.hypot(dx, dz);
        wt.t += dt;
        if ((!walkDriven && Math.hypot(moveX, moveZ) > 0.15) || state.panel || dd < 0.7 || wt.t > 25) {
          state.walkTarget = null;
          if (walkDriven) moveX = moveZ = 0;
          walkDriven = false;
        }
        else {
          state.player.yaw = Math.atan2(dx, dz);
          moveX = 0;
          moveZ = 1;
          walkDriven = true;
        }
      }

      itemsTick(state, dt, pending); // ==== ITEMS ==== saddle wear by distance ridden, instance upkeep
      chainTick(state, pending); // ==== LEAD ==== CRAFT-2 queue the next chain step when its inputs arrive
      gearTick(state, pending); // ==== LEAD ==== HORSE-2 gear wears by distance ridden
      // Vitals: stamina fuels sprint; regen when walking/idle; soft HP threats
      const v = state.vitals;
      const lvl = levelStats(v.level);
      const moving = Math.hypot(moveX, moveZ) > 0.15;
      if (p.sprinting && moving && !p.mounted) {
        if (v.stamina > 0) v.stamina = Math.max(0, v.stamina - BALANCE.stamina.sprintPerSec * (1 - skillEffects(state).staminaCut) * dt * sgStamina(state, 'sprint')); // ==== ITEMS ==== I5b steady boots
        else p.sprinting = false;
      } else {
        v.stamina = Math.min(
          v.maxStamina,
          v.stamina + (moving ? BALANCE.regen.staminaMoving : BALANCE.regen.staminaIdle) * lvl.regenMul * dt,
        );
      }
      if (p.inWater) v.stamina = Math.max(0, v.stamina - BALANCE.stamina.swimPerSec * dt);
      v.hp = Math.min(v.maxHp, v.hp + (p.crouching ? BALANCE.regen.hpCrouch : BALANCE.regen.hpNormal) * lvl.regenMul * dt);
      v.hunger = Math.max(0, v.hunger - dt * BALANCE.decay.hungerPerSec * lvl.decayMul);
      v.thirst = Math.max(0, v.thirst - dt * BALANCE.decay.thirstPerSec * lvl.decayMul);
      const coldPen = state.weather === 'storm' ? 0.45 : state.weather === 'rain' ? 0.25 : 0.08;
      v.warmth = Math.max(0, v.warmth - coldPen * Math.max(0.2, 1 - 0.05 * gearStat('warmth')) * dt);
      if (p.inWater) v.warmth = Math.max(0, v.warmth - 0.35 * dt);
      if (v.hunger < 25) v.stamina = Math.max(0, v.stamina - BALANCE.stamina.hungerPerSec * dt);
      if (v.thirst < 20) v.stamina = Math.max(0, v.stamina - BALANCE.stamina.thirstPerSec * dt);
      if (v.warmth < 20) v.fatigue = Math.min(100, v.fatigue + 1.5 * dt);
      else v.fatigue = Math.max(0, v.fatigue - 0.8 * dt);

      // Labor regen: online ~1 pt / 6s; offline applied on import via lastWallMs
      const nowWall = Date.now();
      const offlineSec = Math.max(0, (nowWall - state.labor.lastWallMs) / 1000);
      if (offlineSec > 2 && isHost) {
        state.labor.points = Math.min(state.labor.max, state.labor.points + offlineSec * (1 / 12));
      }
      state.labor.points = Math.min(state.labor.max, state.labor.points + dt * (1 / 6));
      state.labor.lastWallMs = nowWall;

      // ==== GROK:horseAa begin ==== rideMul ≈ ArcheAge 9 m/s; Dash stacks while dashT > 0
      const speedMul = (p.mounted ? aaRideMul(state) * gearSpeedMul(riddenHorseL(state)) /* ==== LEAD ==== HORSE-2 gear */ : state.companion.carried ? 0.9 : 1) * (1 + 0.04 * gearStat('mobility')) * packSpeedMul(state) * loadSpeedMul(inventoryWeight(state.inventory), carryCapacity(state.vitals.level, state.equipment.bag === 'ranger_bag' ? bagCarryKg(1, statMult(state.equipQ?.bag?.g ?? 0, 1, state.equipQ?.bag?.dur ?? 1)) : 0), !isHardcore());
      // ==== GROK:horseAa end ====
      // ==== LEAD begin ==== G-8a: a loaded cart slows its hauler by load and road weather (mud off the road in rain, v2 only)
      const caravanMul = caravanSpeedMul(state, state.activeId, terrainBase.world2 ? (terrainBase.world2.roadAt(p.position.x, p.position.z)?.w ?? 0) > ROAD_ON : undefined);
      // ==== LEAD end ====
      const canSprint = p.sprinting && v.stamina > 1 && (p.mounted || !state.market.packs[state.activeId]);
      const SW = BALANCE.swim;
      const swimNow = !!p.swimming && !p.mounted;
      const speed = swimNow
        ? canSprint
          ? SW.sprintSpeed
          : SW.speed
        : (p.crouching ? 1.6 : canSprint ? 6.4 : state.childMode && moving ? 5.2 : 3.8) * speedMul * caravanMul * (p.aiming ? 0.55 : 1);

      const inputLen = Math.hypot(moveX, moveZ);
      let ix = 0;
      let iz = 0;
      if (inputLen > 0.001) {
        ix = moveX / inputLen;
        iz = moveZ / inputLen;
      }
      // forward = (sin yaw, cos yaw); screen-right = forward × up = (−cos yaw, sin yaw)
      const wish = wishFromInput(p.yaw, ix, iz);
      p.velocity.x = wish.x * speed * Math.min(1, inputLen);
      p.velocity.z = wish.z * speed * Math.min(1, inputLen);

      if (swimNow) {
        // Swimming: Crouch = dive, Jump = swim up, otherwise float to the surface (no gravity, no walking on the bottom)
        const surfaceY = waterLevel + 0.15;
        if (p.crouching) p.velocity.y = -SW.diveSpeed;
        else if (wantJump) p.velocity.y = SW.riseSpeed;
        else p.velocity.y = Math.max(-1.5, Math.min(1.5, (surfaceY - p.position.y) * 2.2));
      } else {
        // G162: mounted jump (horse vault) — higher impulse than on foot; crouch still blocks
        if (wantJump && p.grounded && !p.crouching) {
          p.velocity.y = p.mounted ? 8.6 : 6.2;
          p.grounded = false;
        }
        p.velocity.y -= 18 * dt;
      }
      wantJump = false;
      p.position.x += p.velocity.x * dt;
      p.position.z += p.velocity.z * dt;
      p.position.y += p.velocity.y * dt;
      // ==== WORLD begin ====
      const half = worldV === 2 ? 990 : 800; // v2 = WORLD2_PLAY_HALF (shared/world/model.ts)
      // ==== WORLD end ====
      p.position.x = Math.max(-half, Math.min(half, p.position.x));
      p.position.z = Math.max(-half, Math.min(half, p.position.z));
      // ==== LEAD begin ==== finished village buildings are solid for the player too (shared/world/player-solids.ts)
      pushOutOfSolids(p.position, state.villages);
      // ==== LEAD end ====
      // ==== WORLD begin ==== W98 (S-57fb35b): the Warm Coast lighthouse tower is solid too (shared/world/landmark-solids.ts)
      pushOutOfLandmarks(p.position, landmarkSolids(state, heightAt));
      // ==== WORLD end ====
      // ==== WORLD begin ==== W-A4: never stuck > 2 s (embedded in a footprint / trunk / rock → nearest free spot)
      unstickTick(p, Math.hypot(p.velocity.x, p.velocity.z) * dt, dt, { villages: state.villages, resources: state.resources, heightAt, wet: villagerWetAt, half });
      // ==== WORLD end ====

      const ground = heightAt(p.position.x, p.position.z);
      const foot = p.crouching ? 0.7 : 1.0;
      const inLake = Math.hypot(p.position.x - lake.x, p.position.z - lake.z) < terrainCtx.lakeRadius;
      p.inWater = inLake && ground < waterLevel + 1.2 && p.position.y < waterLevel + 1.0;
      p.swimming = inLake && !p.mounted && waterLevel - ground > SW.swimDepth;
      if (p.swimming) {
        p.grounded = false;
        const minY = ground + 0.6;
        const maxY = waterLevel + 0.25;
        if (p.position.y < minY) {
          p.position.y = minY;
          if (p.velocity.y < 0) p.velocity.y = 0;
        }
        if (p.position.y > maxY) {
          p.position.y = maxY;
          if (p.velocity.y > 0) p.velocity.y = 0;
        }
      } else if (p.position.y <= ground + foot) {
        p.position.y = ground + foot;
        if (p.velocity.y < 0) p.velocity.y = 0;
        p.grounded = true;
      } else p.grounded = false;
      // ==== WORLD begin ==== T-36 W5: v2 rivers (swim/ford), bridge decks, Family bank rescue (shared/world/water.ts)
      const w2 = worldV === 2 ? applyWater2(p, v, terrainCtx, dt, SW, isHardcore()) : null; // W60: 'warm' = swam into the warm pool
      if (w2) pending.push({ type: 'toast', key: w2 === 'rescued' ? 'toast.bank_rescue' : 'toast.warm_pool' });
      boatRide(state, p, dt, terrainCtx); // WQ3 B1: seated in a boat — the rower steers it over water, nobody swims
      // ==== WORLD end ====

      // Air: only spent with the head under water; drowning hurts. Family/Classic never kill — auto-surface.
      {
        v.maxBreath = levelPower(v.level).breathSec; // ==== ITEMS ==== PROGRESSION-2 20+40·m45
        if (v.breath == null) v.breath = v.maxBreath;
        const headUnder = !!p.swimming && p.position.y + 0.55 < waterLevel;
        if (headUnder) v.breath = Math.max(0, v.breath - dt);
        else v.breath = Math.min(v.maxBreath, v.breath + SW.breathRegenPerSec * dt);
        if (headUnder && v.breath <= 0) {
          v.hp = Math.max(0, v.hp - SW.drownHpPerSec * dt);
          if (!isHardcore() && v.hp < SW.familyRescueHp) {
            p.position.y = waterLevel + 0.2;
            p.crouching = false;
            v.breath = 4;
            pending.push({ type: 'toast', key: 'toast.out_of_breath' });
          } else if (v.hp <= 0) {
            v.hp = Math.max(1, v.maxHp * 0.3);
            v.breath = v.maxBreath;
            p.position.x = state.camp.x;
            p.position.z = state.camp.z + 4;
            p.position.y = heightAt(p.position.x, p.position.z) + 1;
            p.swimming = false;
            pending.push({ type: 'toast', key: 'toast.drowned' });
          }
        }
      }

      if (p.mounted) {
        const h = state.horses.find((x) => x.mounted) ?? state.horses[0];
        if (h) {
          // Seat the rider mid-barrel: larger back puts hips toward the neck (H16 thigh-clip).
          const back = 0.18;
          h.x = p.position.x - Math.sin(p.yaw) * back;
          h.z = p.position.z - Math.cos(p.yaw) * back;
          h.y = ground;
          h.yaw = p.yaw;
        }
      }
      // ==== GROK:horseAa begin ====
      if (isHost) tickHorseAa(state, dt, heightAt);
      if (isHost) { tickHorseLife(state, dt); tickStables(state, dt, { heightAt, waterLevel }); tickHorseTrust(state, dt, pending); tickHorseTrain(state, dt, pending); tickHorseBreed(state, pending, heightAt); } // ==== WORLD ==== WQ3 H1a/H1b: identities, owners, herds, care, stables
      if (P) tickHorseLead(state, dt, pending, heightAt); // ==== WORLD ==== WQ3 H5a each member's string of horses follows them
      if (isHost) tickHorseCare(state, dt); // ==== WORLD ==== WQ3 H6a hooves wear on rides, stabled horses heal
      if (isHost) tickHorseRetire(state, dt, pending, terrainCtx); // ==== WORLD ==== WQ3 H6b retired horses graze, cared for, never ridden
      if (isHost) tickHorseHitch(state, dt, pending, terrainCtx); if (P) hitchRider(state, pending); // ==== WORLD ==== WQ3 H7 tied horses stand at the rail and drink
      if (isHost) rumourKept(state, pending); // ==== WORLD ==== WQ4 A8 a found rumoured place: '?' → heard, toast
      if (isHost) tickCartTow(state, heightAt); // ==== WORLD ==== WQ3 H8 the hitched cart trails on its shaft; the drawn cart follows
      if (isHost) tickFerry(state, terrainCtx, pending); // ==== WORLD ==== WQ3 B2 the Lakeside ferry keeps its timetable
      // ==== GROK:horseAa end ====

      }
      if (W) {
      // fauna wander
      for (const a of state.animals) {
        if (a.hitCd) a.hitCd = Math.max(0, a.hitCd - dt);
        if (a.dead) {
          a.anim = 'dead';
          a.deadT = (a.deadT ?? 0) + dt;
          if (a.deadT > BALANCE.fauna.carcassDespawnSec && state.player.work?.nodeId !== `carcass_${a.id}`) clearCarcass(`carcass_${a.id}`);
          continue;
        }
        // ==== LEAD begin ==== a bitten/scared crocodile goes into the water and swims off, never runs over land (shared/croc-flee.ts)
        if (a.fear > 0 && isCrocKind(a.kind) && stepCroc(a, state.player.position.x, state.player.position.z, dt, { lake, lakeRadius: terrainCtx.lakeRadius, waterLevel, heightAt, shoreAt: (e, ang) => shoreR(e, ang) })) continue; // shoreAt: WORLD
        // ==== LEAD end ====
        {
          const AG = BALANCE.fauna.aggro;
          const cfg = (AG.kinds as Record<string, { range: number; bite: number; cooldown: number; leash: number; speed: number; allModes: boolean }>)[a.kind];
          if (cfg && (cfg.allModes || !state.familyMode)) {
            if (a.homeX == null) {
              a.homeX = a.x;
              a.homeZ = a.z;
            }
            a.biteCd = Math.max(0, (a.biteCd ?? 0) - dt);
            a.retreatT = Math.max(0, (a.retreatT ?? 0) - dt);
            const pp = state.player.position;
            const dPl = Math.hypot(pp.x - a.x, pp.z - a.z);
            const dHome = Math.hypot(pp.x - a.homeX, pp.z - (a.homeZ ?? a.z));
            if (a.retreatT > 0) {
              a.yaw = Math.atan2(a.x - pp.x, a.z - pp.z);
              a.x += Math.sin(a.yaw) * cfg.speed * 0.6 * dt;
              a.z += Math.cos(a.yaw) * cfg.speed * 0.6 * dt;
              a.y = heightAt(a.x, a.z);
              a.anim = 'walk';
              continue;
            }
            const safeCamp = Math.hypot(pp.x - state.camp.x, pp.z - state.camp.z) < AG.campSafeRadius;
            if (dPl < cfg.range && dHome < cfg.leash && !state.player.mounted && !safeCamp) {
              a.yaw = Math.atan2(pp.x - a.x, pp.z - a.z);
              if (dPl > AG.biteRange) {
                a.x += Math.sin(a.yaw) * cfg.speed * dt;
                a.z += Math.cos(a.yaw) * cfg.speed * dt;
                a.y = heightAt(a.x, a.z);
                a.anim = 'run';
              } else if (a.biteCd <= 0) {
                a.biteCd = cfg.cooldown;
                a.retreatT = AG.retreatSec;
                if (isCrocKind(a.kind)) a.fear = 1; // ==== LEAD ==== after the bite it heads for the water
                a.anim = 'attack';
                hurtPlayer(cfg.bite, 'toast.bitten');
                const kx = (pp.x - a.x) / Math.max(0.1, dPl);
                const kz = (pp.z - a.z) / Math.max(0.1, dPl);
                pp.x += kx * AG.knockback;
                pp.z += kz * AG.knockback;
              }
              continue;
            }
          }
        }
        if (animalResting(state, a, worldV)) continue; // ==== WORLD ==== W30 S-4baf90e: far from every player (v2 > 250 m) skips the wander step
        a.yaw += (hash(a.id.length + state.timeOfDay * 10) - 0.5) * dt * 1.5;
        const bird = isBirdKind(a.kind);
        const water = isWaterKind(a.kind);
        const croc = isCrocKind(a.kind);
        const spd = (bird ? 3.4 : water ? 1.1 : croc ? 0.55 : 0.85) + a.fear;
        a.x += Math.sin(a.yaw) * spd * dt;
        a.z += Math.cos(a.yaw) * spd * dt;
        keepAnimalInPlay(a, worldV); // ==== WORLD ==== T-36 W10: v2 animals turn back at the play wall
        if (water) {
          const dx = a.x - lake.x;
          const dz = a.z - lake.z;
          if (Math.hypot(dx, dz) > 88) a.yaw += Math.PI * 0.5;
          a.y = heightAt(lake.x + 40, lake.z) - 0.6;
        } else if (croc) {
          // Stay on the wet shore fringe near reed beds
          keepOnBank(a, { lake, lakeRadius: terrainCtx.lakeRadius, waterLevel, heightAt }); // ==== WORLD ==== the real bank, pushed back (was a jump to r 94)
          a.y = heightAt(a.x, a.z);
        } else if (bird) {
          // keep altitude low enough to sit in the third-person frame
          a.y = heightAt(a.x, a.z) + 3.2 + Math.sin(state.timeOfDay * 40 + a.id.length) * 0.8;
          const dx = a.x - camp.x;
          const dz = a.z - camp.z;
          if (Math.hypot(dx, dz) > 120) a.yaw = Math.atan2(-(a.x - (camp.x + Math.sin(Math.atan2(lake.x, lake.z)) * 25)), -(a.z - (camp.z + Math.cos(Math.atan2(lake.x, lake.z)) * 25)));
        } else {
          a.y = heightAt(a.x, a.z);
        }
        const d = Math.hypot(a.x - p.position.x, a.z - p.position.z);
        a.fear = !bird && !water && !croc && d < 14 ? 2.5 : Math.max(0, a.fear - dt);
        a.anim = bird ? 'fly' : water ? 'swim' : croc ? (d < 10 ? 'walk' : 'idle') : a.fear > 0.2 ? 'run' : 'walk';
      }

      // Living villages: economy, staged builds, trade, raids (seeded RNG only)
      state.simTime += dt;
      tickStoryWorld(state, dt, storyEnv());
      econ.tickMarket(state, marketEnv(), dt); // ==== ITEMS ==== I-C8
      tickMobs(state, dt, { events: pending, heightAt });
      tickArenas(state, dt, { events: pending, heightAt });
      tickDungeons(state, dt, { events: pending, heightAt }); // ==== COMBAT ==== K4 dungeon runs
      tickCapture(state, dt, { events: pending }); // ==== COMBAT ==== K6 capture states
      tickHardcore(state, dt); // ==== COMBAT ==== K7 respawn shield
      tickCompanions(state, dt, { events: pending, heightAt }); // ==== COMBAT ==== K9 companions help calm / retreat
      tickBosses(state, dt, { events: pending, heightAt });
      tickLandmarks(state, dt);
      for (; questScan < pending.length; questScan++) questOnEvent(state, pending[questScan]!, { events: pending });
      tickQuests(state, dt, { events: pending });
      tickQuestSites(state, dt, { events: pending });
      discTimer += dt;
      if (discTimer > 0.5) {
        discTimer = 0;
        const discN = (state.discovered ??= ['camp']).length; // ==== LEAD ==== G-8c Explorer
        const found = updateDiscovery(state);
        if (state.discovered.length > discN) courierExplored(state, { events: pending }, state.activeId, state.discovered.slice(discN)); // ==== LEAD ====
        if (found) pending.push({ type: 'toast', key: 'toast.travel_open' });
        if (state.simTime >= HORSE_BY_SECONDS && !state.horses.some((x) => x.tamed)) {
          const nearest = [...state.horses].sort(
            (a, b) =>
              Math.hypot(a.x - state.player.position.x, a.z - state.player.position.z) -
              Math.hypot(b.x - state.player.position.x, b.z - state.player.position.z),
          )[0];
          if (nearest) {
            nearest.tamed = true;
            pending.push({ type: 'toast', key: 'toast.horse_ready' });
          }
        }
      }
      tickVillages(
        state,
        dt,
        {
          heightAt,
          rng: villageRng,
          familyMode: state.familyMode,
          hardcore: !!state.parental.hardcoreUnlocked && !state.familyMode,
          playerPos: p.position,
          simTime: state.simTime,
          toast: (key, args) => pending.push({ type: 'toast', key, args }),
          wet: villagerWetAt, // ==== WORLD ==== T-36 villagers keep dry feet (v2)
        },
        villageSeqs,
      );
      reattachNativeStores(state); // ==== ITEMS ==== I-C2 village crates keep their contents across the native rebuild
      econ.afterVillages(state, dt); // ==== ITEMS ==== I-C8 offline worlds: NPC-only traders / caravans
      // Fill heights for synced native builds
      for (const b of state.builds) {
        if (b.native) b.y = heightAt(b.x, b.z);
      }

      }
      if (P) {
      tickStoryPlayer(state, dt, storyEnv());
      // Craft queue progress (max 5 jobs). Crafting keeps going while you walk (Rust-style);
      // standing still you see the hero work and sparks fly at each stroke.
      if (state.craftQueue.length) {
        const job = state.craftQueue[0]!;
        job.progress += dt * benchGrowsMul(state, state.activeId, RECIPES.find((x) => x.id === job.recipeId)?.meta?.cat) * benchSpeed(state, job.recipeId); // ==== ITEMS ==== C2-4 x ==== LEAD ==== CRAFT-2 mentored child crafts 15 % faster
        focusTick(job, !!state.childMode); // ==== LEAD ==== CRAFT-2 6: passed marks close, the child's come by themselves
        craftStrokeTs[state.activeId] = (craftStrokeTs[state.activeId] ?? 0) + dt;
        if (craftStrokeTs[state.activeId]! >= CRAFT_STROKE_SEC) {
          craftStrokeTs[state.activeId] = 0;
          if (isCraftPose()) {
            const r0 = RECIPES.find((x) => x.id === job.recipeId);
            const f = forwardOf(p.yaw);
            pending.push({
              type: 'craftHit',
              x: p.position.x + f.x * 0.6,
              y: p.position.y - 0.1,
              z: p.position.z + f.z * 0.6,
              station: r0?.meta?.station ?? 'none',
            });
          }
        }
        if (job.progress >= job.duration) {
          const r = RECIPES.find((x) => x.id === job.recipeId);
          state.craftQueue.shift();
          if (r) completeRecipe(r, job.qty, 'toast.craft_done', focusBonus(job)); // ==== LEAD ==== CRAFT-2 6
          if (r) benchXp(state, pending, r.id, job.qty); // ==== LEAD ==== CRAFT-2 mentor bonus XP
        }
      } else craftStrokeTs[state.activeId] = 0;

      }
      if (W) {
      // Hired helpers + hostile chase (player interaction layer)
      for (const n of state.npcs) {
        n.cool = Math.max(0, n.cool - dt);
        const inDialog = !!state.dialog && state.dialog.npcId === n.id;
        if (inDialog) {
          // Freeze: face player, pause job
          n.tx = n.x;
          n.tz = n.z;
          n.yaw = Math.atan2(p.position.x - n.x, p.position.z - n.z);
          n.anim = 'idle';
          n.y = heightAt(n.x, n.z);
          continue;
        }
        if (keeperStep(state, n, dt, heightAt)) continue; // ==== LEAD ==== G-5b a hired shopkeeper stands at the player's shop
        if (n.hiredT > 0) {
          n.hiredT = Math.max(0, n.hiredT - dt);
          if (n.hiredT <= 0) {
            n.mood = 'idle';
            n.taskKind = 'idle';
            n.tx = n.homeX;
            n.tz = n.homeZ;
            pending.push({ type: 'toast', key: 'toast.native_hire_end' });
          } else {
            const side = (n.palette % 2 === 0 ? 1 : -1) * 2.1;
            const f = forwardOf(p.yaw);
            const r = rightOf(p.yaw);
            n.tx = p.position.x + r.x * side - f.x * 2.4;
            n.tz = p.position.z + r.z * side - f.z * 2.4;
            n.anim = 'walk';
            const dx = n.tx - n.x;
            const dz = n.tz - n.z;
            if (Math.hypot(dx, dz) > 0.5) {
              n.yaw = Math.atan2(dx, dz);
              n.x += Math.sin(n.yaw) * 1.6 * dt;
              n.z += Math.cos(n.yaw) * 1.6 * dt;
            }
            n.hireWorkT = (n.hireWorkT ?? 0) + dt;
            if (n.hireWorkT >= HIRE_WORK_PERIOD) {
              n.hireWorkT = 0;
              let node: (typeof state.resources)[number] | null = null;
              let bd = 30;
              for (const r of nearResources(state.resources, n.x, n.z, 30)) { // ==== WORLD ==== T-36 W9b: grid, same order/result as the full scan
                if (r.hp <= 0) continue;
                const d = Math.hypot(r.x - n.x, r.z - n.z);
                if (d < bd) {
                  bd = d;
                  node = r;
                }
              }
              if (node) {
                node.hp = Math.max(0, node.hp - 1);
                n.anim = 'work';
                const drop = DROP_FOR[node.kind];
                addItem(state.inventory, drop.id, Math.max(1, drop.base));
                pending.push({ type: 'toast', key: 'toast.hire_brought', args: { item: drop.id, qty: Math.max(1, drop.base) } });
                if (node.hp <= 0) node.respawn = 28 + rng.next() * 20;
              }
            }
          }
        } else if (n.hostile && n.role !== 'child' && n.knockedOutT <= 0 && !villagerCalm(state, n, dt, pending)) { // ==== COMBAT ==== S-0c499a1 gentle worlds: walk away and it calms down
          n.tx = p.position.x;
          n.tz = p.position.z;
          const pd = Math.hypot(n.x - p.position.x, n.z - p.position.z);
          if (pd > 0.6) {
            n.yaw = Math.atan2(p.position.x - n.x, p.position.z - n.z);
            n.x += Math.sin(n.yaw) * 1.7 * dt;
            n.z += Math.cos(n.yaw) * 1.7 * dt;
            n.anim = 'walk';
          } else {
            n.anim = 'fight';
            if (state.familyMode || !raidAllowed(state)) { // ==== COMBAT ==== S-efd818c Classic tires too, hp only in Hardcore
              state.vitals.fatigue = Math.min(100, state.vitals.fatigue + 8 * dt);
              if (state.vitals.fatigue >= 100) {
                state.vitals.fatigue = 80;
                p.position.x = state.camp.x;
                p.position.z = state.camp.z + 4;
                p.position.y = heightAt(p.position.x, p.position.z) + 1;
                pending.push({ type: 'toast', key: 'toast.fatigue_rest' });
              }
            } else {
              state.vitals.hp = Math.max(0, state.vitals.hp - 11 * dt);
              if (state.vitals.hp <= 0) {
                state.vitals.hp = 1;
                p.position.x = state.camp.x;
                p.position.z = state.camp.z + 4;
                p.position.y = heightAt(p.position.x, p.position.z) + 1;
                pending.push({ type: 'toast', key: 'toast.native_routed' });
              }
            }
          }
        }
        n.y = heightAt(n.x, n.z);
      }
      }
      if (P && isHost) {
        let nearCand: string | null = null;
        let nearCandD = Infinity;
        for (const n of state.npcs) {
          if (isAbed(n)) continue; // ==== WORLD ==== WQ2 asleep indoors: no talk through the wall
          const d = Math.hypot(n.x - p.position.x, n.z - p.position.z);
          if (d < nearCandD) {
            nearCandD = d;
            nearCand = n.id;
          }
        }
      // Sticky nearNativeId: latch within 4.5m, hold until >6m (E0)
      if (state.dialog) {
        const focus = state.npcs.find((x) => x.id === state.dialog!.npcId);
        const fd = focus ? Math.hypot(focus.x - p.position.x, focus.z - p.position.z) : Infinity;
        if (!focus || fd > 6) {
          if (focus) {
            focus.jobT = 0;
            focus.taskKind = 'idle';
          }
          state.dialog = null;
          state.focusNativeId = null;
          if (state.panel === 'dialog') state.panel = null;
          state.nearNativeId = nearCandD <= 4.5 ? nearCand : null;
        } else {
          state.focusNativeId = focus.id;
          state.nearNativeId = focus.id;
        }
      } else if (state.nearNativeId) {
        const prev = state.npcs.find((x) => x.id === state.nearNativeId);
        const pd = prev ? Math.hypot(prev.x - p.position.x, prev.z - p.position.z) : Infinity;
        if (pd <= 6 && !isAbed(prev!)) { // ==== WORLD ==== WQ2 (gone to bed: let go)
          state.nearNativeId = prev!.id;
        } else {
          state.nearNativeId = nearCandD <= 4.5 ? nearCand : null;
        }
      } else {
        state.nearNativeId = nearCandD <= 4.5 ? nearCand : null;
      }

      // Auto-select nearest village for panel
      let bestV: string | null = state.selectedVillageId;
      let bestD = 28;
      for (const v of state.villages) {
        const d = Math.hypot(v.center.x - p.position.x, v.center.z - p.position.z);
        if (d < bestD) {
          bestD = d;
          bestV = v.id;
        }
      }
      if (bestD < 28) state.selectedVillageId = bestV;

      }
      // Resource respawn + proximity prompt for equipped tool
      if (W) {
        for (const n of state.resources) {
          if (n.hp <= 0) {
            n.respawn -= dt;
            if (n.respawn <= 0) {
              n.hp = n.maxHp;
              n.y = heightAt(n.x, n.z);
            }
            continue;
          }
          // ==== WORLD begin ==== T-36 W10: v2 nodes are grounded once (shared/world/step-v2.ts); v1 unchanged
          groundNode(n, heightAt, worldV);
          // ==== WORLD end ====
        }
      }
      if (P && isHost) {
        let nearRes: string | null = null;
        const tool = equipped();
        let nearScore = Infinity;
        const kindPriority = (k: ResourceKind) => (k === 'stone' ? 0 : k === 'scrap' ? 2 : 1);
        for (const n of nearResources(state.resources, p.position.x, p.position.z, 7.5)) { // ==== WORLD ==== T-36 W9b
          if (n.hp <= 0) continue;
          if (TOOL_FOR[n.kind] !== tool) continue;
          const d = Math.hypot(n.x - p.position.x, n.z - p.position.z);
          if (d > 7.5) continue;
          const score = kindPriority(n.kind) * 100 + d;
          if (score < nearScore) {
            nearScore = score;
            nearRes = n.id;
          }
        }
        state.nearResourceId = nearRes;
      }

      if (P) {
      // Timed gathering progress (owner rule: a tap is ≥1 s of work, level 1 = 1 wood/s; level and
      // tool tier make it faster and give more). Moving, switching tool, opening a panel cancels.
      {
        const w = p.work;
        if (w) {
          const G = BALANCE.gather;
          const node = state.resources.find((r) => r.id === w.nodeId);
          const tool = equipped();
          const moving = Math.hypot(p.velocity.x, p.velocity.z) > G.cancelMoveSpeed;
          if (
            !node ||
            node.hp <= 0 ||
            !tool ||
            !toolFits(w.kind, tool) ||
            moving ||
            state.dialog ||
            state.panel ||
            p.mounted ||
            p.aiming ||
            Math.hypot(node.x - p.position.x, node.z - p.position.z) > G.maxRange
          ) {
            finishWork(true);
          } else {
            // Builder skill (K7) makes each cycle faster.
            w.t += dt * (1 + skillEffects(state).gather) * profGatherMul(state, w.kind); // ==== ITEMS ==== I8 profession, this resource only
            w.sinceHold += dt;
            if (w.t >= w.cycle) {
              w.t -= w.cycle;
              const hiredNear = state.npcs.some(
                (n) => n.hiredT > 0 && Math.hypot(n.x - p.position.x, n.z - p.position.z) < 9,
              );
              const helpers = (state.companion.helping && !state.companion.carried ? 1 : 0) + (hiredNear ? 1 : 0);
              const out = cycleOutput(w.kind, state.vitals.level, state.toolLevels[tool] ?? 1, helpers);
              { const tu = toolCycle(state, tool, pending); out.units *= tu.speed; out.yieldMul *= tu.yield; if (!tu.speed) finishWork(false); } // ==== ITEMS ====
              if (out.units > 0) { const nb = nodeCycle(state, node, tool, pending); out.units *= nb.speed; out.yieldMul *= nb.yield; if (!nb.speed) finishWork(false); } // ==== ITEMS ==== B3 tiers/weak spot
              w.carryUnits += out.units;
              const units = Math.min(Math.floor(w.carryUnits + 1e-9), node.hp);
              w.carryUnits = Math.max(0, w.carryUnits - Math.floor(w.carryUnits + 1e-9));
              const drop = DROP_FOR[w.kind];
              if (
                units > 0 &&
                !state.inventory.some((r) => r.id === drop.id) &&
                state.inventory.length >= bagCap()
              ) {
                pending.push({ type: 'toast', key: 'toast.bag_full' });
                finishWork(true);
              } else if (units > 0) {
                const before = node.hp;
                node.hp -= units;
                if (w.kind === 'carcass') {
                  for (let u = before; u > node.hp; u--) {
                    const idx = node.maxHp - u + 1;
                    if (idx % 2 === 0) addItem(state.inventory, 'bone', 1);
                    if (idx % 3 === 0) addItem(state.inventory, 'hide', 1);
                  }
                }
                // Q3 labor points: each cycle costs GATHER_LP; when out of LP the yield is halved.
                const tired = state.labor.points < GATHER_LP;
                if (tired) {
                  if (!w.tiredWarned) pending.push({ type: 'toast', key: 'toast.labor_low' });
                  w.tiredWarned = true;
                } else state.labor.points -= GATHER_LP;
                w.carryItems += units * out.yieldMul * (tired ? 0.5 : 1);
                // tired: half yield, but never less than 1 item per hit (same as Q3 rule)
                const items = Math.max(tired ? 1 : 0, Math.floor(w.carryItems + 1e-9));
                w.carryItems = Math.max(0, w.carryItems - items);
                if (items > 0) {
                  // The yield pops out of the node onto the ground; the player has to walk over it to pick it up.
                  const ang = hash(node.id.length * 13 + w.total * 31 + items * 7) * Math.PI * 2;
                  const rad = 1.7 + hash(w.total * 11 + 3) * 0.9;
                  const dx = node.x + Math.cos(ang) * rad;
                  const dz = node.z + Math.sin(ang) * rad;
                  // Legacy suites assert the bag right after a hit; they set this flag. The live game never does.
                  if ((globalThis as { __TF_INSTANT_DROPS?: boolean }).__TF_INSTANT_DROPS) addItem(state.inventory, drop.id, items);
                  else (state.drops ??= []).push({ id: `d${uid++}`, item: drop.id, qty: items, x: dx, y: heightAt(dx, dz) + 0.15, z: dz, fx: node.x, fy: node.y + 1, fz: node.z, t: 0 });
                  w.total += items;
                }
                gainXp(units * ((G.xpPerUnit as Record<string, number>)[w.kind] ?? 1));
                profGather(state, w.kind, units, pending); // ==== ITEMS ==== I8 learn by doing
                state.vitals.stamina = Math.max(0, state.vitals.stamina - BALANCE.stamina.gather * w.cycle * sgStamina(state, tool)); // ==== ITEMS ==== I5b steady tool
                pending.push({ type: 'fx', name: 'gather', x: node.x, y: node.y + 1, z: node.z });
                pending.push({ type: 'gatherHit', kind: w.kind, item: drop.id, qty: Math.max(1, items), x: node.x, y: node.y + 1, z: node.z, felled: node.hp <= 0 });
                if (w.kind === 'tree') pending.push({ type: 'chop', x: node.x, z: node.z });
                if (node.hp <= 0 && w.kind === 'carcass') {
                  clearCarcass(node.id);
                  finishWork(true);
                } else if (node.hp <= 0) {
                  if (w.kind === 'tree') fellTree((state.logs ??= []), `lg${uid++}`, node, p.position.x, p.position.z); // ==== WORLD ==== W-C1
                  node.respawn = 28 + hash(node.id.length * 17) * 22;
                  pending.push({ type: 'fx', name: w.kind === 'tree' ? 'tree_fall' : 'node_depleted', x: node.x, y: node.y, z: node.z });
                  pending.push({ type: 'toast', key: 'toast.gather_cleared' });
                  finishWork(true);
                }
              }
              if (p.work && p.work.sinceHold > G.keepAliveSec) finishWork(true);
            }
          }
        }
      }

      const horiz = Math.hypot(p.velocity.x, p.velocity.z);
      if (p.mounted) p.anim = horiz > 0.4 ? 'ride_horse' : 'ride_horse';
      else if (p.aiming) p.anim = equipped() === 'dart_rifle' ? 'aim_dart' : 'throw_net';
      else if (p.swimming) p.anim = 'swim';
      else if (!p.grounded && p.velocity.y < -0.5) p.anim = 'fall';
      else if (!p.grounded && p.velocity.y > 0.4) p.anim = 'jump';
      else if (p.inWater && horiz > 0.2) p.anim = 'swim';
      else if (p.crouching && horiz > 0.15) p.anim = 'crouch';
      else if (p.sprinting && horiz > 0.5) p.anim = 'sprint';
      else if (horiz > 2.5) p.anim = 'run';
      else if (horiz > 0.15) p.anim = 'walk';
      else if (!['swing_axe', 'swing_pick', 'use_tool', 'throw_lasso', 'interact'].includes(p.anim))
        p.anim = p.crouching ? 'crouch' : 'idle';
      if (p.work && !p.mounted && !p.aiming && horiz <= 0.15) p.anim = ANIM_FOR[p.work.kind];
      else if (isCraftPose()) p.anim = 'craft';

      }
      if (W) {
      if (state.ward.on) state.ward.upkeepDays = Math.max(0, state.ward.upkeepDays - dt / DAY_SEC);
      let broken = false;
      for (const b of state.builds) {
        if (!isPlayerBuilt(b) || b.landmark) continue;
        const rate = decayRate(b.mat, inTerritory(state.ward, state.camp, b));
        const floor = decayFloor(state, b); // ==== WORLD ==== W18: no breaking by decay outside Hardcore
        const next = Math.max(floor, hpOf(b) - (maxHp(b.mat) * rate * dt) / DAY_SEC);
        b.hp = next;
        if (next <= 0) broken = true;
      }
      if (broken) {
        for (const b of state.builds.filter((x) => isPlayerBuilt(x) && hpOf(x) <= 0)) {
          pending.push({ type: 'fx', name: 'collapse', x: b.x, y: b.y + 1, z: b.z });
          spillToGround(state, b, heightAt); // ==== WORLD ==== W18: contents never vanish
          removeBuild(b.uid);
        }
        pending.push({ type: 'toast', key: 'toast.decayed' });
        settleStructures();
      }

      for (const farm of state.farms) {
        if (farm.ready) continue;
        farm.growT -= dt;
        if (farm.growT <= 0) {
          farm.ready = true;
          pending.push({ type: 'toast', key: FARM_CFG.toastGrow });
        }
      }

      // Jacqueline AI companion (J1–J2) — until first child login
      {
        const hardcore = !!state.parental.hardcoreUnlocked && !state.familyMode;
        const jPre = worldV === 2 ? jacFollowPre(state) : null; // ==== WORLD ==== T-36 W4b
        tickJacquelineAi(state, dt, heightAt, hardcore);
        // ==== WORLD begin ==== T-36 W4b: v2 companions keep to land (routes around rivers; called horses not in water)
        if (jPre) jacFollowPost(state, jPre, dt, terrainCtx, heightAt);
        if (worldV === 2) keepHorsesOnLand(state, terrainCtx, heightAt);
        // ==== WORLD end ====
        // Sync claimed online body pose into companions.jacqueline while she plays
        const jac = state.companions.jacqueline;
        if (jac.controller === 'player' && jac.online && state.player.id === 'jacqueline') {
          jac.x = state.player.position.x;
          jac.z = state.player.position.z;
          jac.y = heightAt(jac.x, jac.z);
          jac.yaw = state.player.yaw;
          jac.anim = state.player.anim;
        }
      }

      // Adam companion: carry on shoulders OR follow + help with same work
      const c = state.companion;
      if (c.carried) {
        c.x = p.position.x;
        c.z = p.position.z;
        c.y = p.position.y;
        c.yaw = p.yaw;
        c.anim = 'idle';
        c.helping = false;
      } else {
        // ==== LEAD begin ==== S-7c11316 Adam keeps up with the hero's real speed (shared/companion-follow.ts)
        followStep(c, p.position.x, p.position.z, Math.hypot(p.velocity.x, p.velocity.z), dt);
        // ==== LEAD end ====
        c.y = heightAt(c.x, c.z);
        // stay helping briefly while player works
        if (c.helping) {
          if (['swing_axe', 'swing_pick', 'use_tool'].includes(p.anim)) {
            c.anim = 'help';
            c.yaw = p.yaw;
            // stand beside player
            {
              const r = rightOf(p.yaw);
              c.x = p.position.x + r.x * 0.9;
              c.z = p.position.z + r.z * 0.9;
            }
            c.y = heightAt(c.x, c.z);
          } else {
            c.helping = false;
          }
        }
      }
      }
  };
  const mpTemplate: PlayerSlice = JSON.parse(JSON.stringify(captureSlice())) as PlayerSlice;

  const api: Game = {
    get waterLevel() {
      return waterLevel;
    },
    get state() {
      return state;
    },
    get events() {
      return pending;
    },
    heightAt,
    canPlace,
    command(cmd, playerId) {
      if (playerId !== undefined) {
        const bad = validateForPlayer(cmd, state.players[playerId], !!state.parental.hardcoreUnlocked && !state.familyMode);
        if (bad) {
          pending.push({ type: 'toast', key: `toast.mp_${bad}` });
          return false;
        }
        if (playerId !== state.activeId) return withPlayer(playerId, () => api.command(cmd, playerId));
      }
      { const ir = itemsCommand(state, cmd as never, { events: pending, bagCap }); if (ir !== undefined) return ir; } // ==== ITEMS ====
      if ((cmd as { type: string }).type === 'craftChain') return startChain(state, cmd as never, pending); // ==== LEAD ==== CRAFT-2 one-tap chain
      if ((cmd as { type: string }).type === 'horseGearOn') return gearOn(state, (cmd as { item?: unknown }).item, (cmd as { uid?: unknown }).uid, pending); // ==== LEAD ==== HORSE-2
      if ((cmd as { type: string }).type === 'horseGearOff') return gearOff(state, (cmd as { slot?: unknown }).slot, pending); // ==== LEAD ==== HORSE-2
      { const lr = loadoutCommand(state, cmd as never, pending); if (lr !== undefined) return lr; } // ==== LEAD ==== loadout
      if ((cmd as { type: string }).type === 'coinGift') return coinGift(state, cmd as never, pending); // ==== LEAD ==== S-e8a914e coins to a family member
      if ((cmd as { type: string }).type === 'familyGoal') return familyGoalCommand(state, cmd as never, pending); // ==== LEAD ==== S-7480564 family goal bar
      if (cmd.type === 'stable') return stableCommand(state, cmd, pending, heightAt); // ==== WORLD ==== WQ3 H1c stable panel
      if (cmd.type === 'horseBreed') return breedHorses(state, pending, cmd.mare, cmd.sire); // ==== WORLD ==== WQ3 H3 breeding
      if (cmd.type === 'horseList' || cmd.type === 'horseUnlist' || cmd.type === 'horseBuy' || cmd.type === 'horseStud') return horseMarketCommand(state, pending, cmd); // ==== WORLD ==== WQ3 H4a
      if (cmd.type === 'horseLead') return horseLead(state, pending, cmd); // ==== WORLD ==== WQ3 H5a
      if (cmd.type === 'horseCare') return horseCare(state, pending, cmd); // ==== WORLD ==== WQ3 H6a
      if (cmd.type === 'horseRetire') return horseRetire(state, pending, cmd, terrainCtx); // ==== WORLD ==== WQ3 H6b
      if (cmd.type === 'horseHitch') return horseHitch(state, pending, cmd, heightAt); // ==== WORLD ==== WQ3 H7
      if (cmd.type === 'roadsideUse') return roadsideUse(state, pending, terrainCtx); // ==== WORLD ==== WQ4 A2
      if (cmd.type === 'travellerTalk') return travellerTalkCmd(state, pending, terrainCtx); // ==== WORLD ==== WQ4 A6
      if (cmd.type === 'cartUnhitch') return cartUnhitch(state, pending); // ==== WORLD ==== WQ3 H8
      if (cmd.type === 'regionFind') return regionFindClaim(state, pending, terrainCtx); // ==== WORLD ==== T-33 T33a region finds
      if (cmd.type === 'boatBuild' || cmd.type === 'boatBoard' || cmd.type === 'boatLeave' || cmd.type === 'ferryBoard') return boatCommand(state, pending, cmd, terrainCtx); // ==== WORLD ==== WQ3 B1
      switch (cmd.type) {
        case 'move':
          walkDriven = false;
          moveX = cmd.x;
          moveZ = cmd.z;
          state.player.sprinting = !!cmd.sprint && Math.hypot(cmd.x, cmd.z) > 0.2;
          break;
        case 'look':
          state.player.yaw = cmd.yaw;
          state.player.pitch = Math.max(-1.2, Math.min(1.2, cmd.pitch));
          break;
        case 'jump':
          wantJump = true;
          break;
        case 'crouch':
          state.player.crouching = cmd.on;
          break;
        case 'useItem': {
          const use = (ITEMS[cmd.itemId] as { use?: { hunger?: number; thirst?: number; hp?: number } } | undefined)?.use;
          if (!use) break;
          if (!takeItem(state.inventory, cmd.itemId, 1)) break;
          const v = state.vitals;
          if (use.hunger) v.hunger = Math.min(100, v.hunger + use.hunger);
          if (use.thirst) v.thirst = Math.min(100, v.thirst + use.thirst);
          if (use.hp) v.hp = Math.min(v.maxHp, v.hp + use.hp);
          pending.push({ type: 'toast', key: 'toast.used' });
          break;
        }
        case 'stopWork':
          finishWork(false);
          break;
        case 'upgradeTool': {
          const tool = cmd.tool;
          if (!GATHER_TOOLS.includes(tool as never)) break;
          const lvl = state.toolLevels[tool] ?? 1;
          const cost = upgradeCost(lvl);
          if (!cost) {
            pending.push({ type: 'toast', key: 'toast.tool_max' });
            break;
          }
          const have = (id: string) => state.inventory.filter((r) => r.id === id).reduce((a, r) => a + r.qty, 0);
          if (!Object.entries(cost).every(([id, n]) => have(id) >= n)) {
            pending.push({ type: 'toast', key: 'toast.need' });
            break;
          }
          for (const [id, n] of Object.entries(cost)) takeItem(state.inventory, id as ItemId, n);
          state.toolLevels[tool] = lvl + 1;
          state.toolDurability[tool] = 100;
          pending.push({ type: 'toast', key: 'toast.tool_upgraded', args: { tool, level: lvl + 1 } });
          break;
        }
        case 'action': {
          autoJobSwitch(state, pending); // ==== LEAD ==== loadout: best tool for the job (off by default, never in Family)
          const tool = equipped();
          const p = state.player.position;
          if (!state.dialog && storyAction(state, storyEnv())) break;
          if (!state.dialog && nearestSignpost(state)) {
            state.panel = 'travel';
            break;
          }
          if (!state.dialog && pickLog(state, (q) => (state.inventory.some((r) => r.id === 'wood') || state.inventory.length < bagCap() ? (addItem(state.inventory, 'wood', q), true) : false), pending)) break; // ==== WORLD ==== W-C1
          if (!state.dialog && stableAction(state, pending, heightAt)) break; // ==== WORLD ==== WQ3 H1b: lead your horse in / out at a stable gate
          if (!state.dialog && horseTreat(state, pending)) break; // ==== WORLD ==== WQ3 H2a: hay / feed from the hand to a wild horse
          const hiredNear = state.npcs.some(
            (n) => n.hiredT > 0 && Math.hypot(n.x - p.x, n.z - p.z) < 9,
          );
          const helpBonus =
            (state.companion.helping || !state.companion.carried ? 1 : 0) + (hiredNear ? 1 : 0);
          // Talk to nearby native (≤2.5m, roughly facing) before gather/fight
          {
            const talkId = state.focusNativeId ?? state.nearNativeId;
            const talkN = talkId ? state.npcs.find((x) => x.id === talkId) : null;
            if (talkN && !talkN.hostile && !state.dialog) {
              const d = Math.hypot(talkN.x - p.x, talkN.z - p.z);
              if (d <= 2.5) {
                {
                  // inline dialogOpen (avoid recursive api.command)
                  state.focusNativeId = talkN.id;
                  state.nearNativeId = talkN.id;
                  state.dialog = openDialog(state, talkN);
                  state.panel = 'dialog';
                  talkN.tx = talkN.x;
                  talkN.tz = talkN.z;
                  talkN.yaw = Math.atan2(p.x - talkN.x, p.z - talkN.z);
                  talkN.anim = 'idle';
                  talkN.jobT = Math.max(talkN.jobT, 999);
                  if (talkN.role === 'child' || talkN.profession === 'child') {
                    pending.push({ type: 'toast', key: 'toast.dialog_child' });
                    state.dialog = null;
                    state.panel = null;
                    talkN.tx = talkN.homeX + (rng.next() - 0.5) * 8;
                    talkN.tz = talkN.homeZ + (rng.next() - 0.5) * 8;
                    talkN.anim = 'walk';
                  }
                  break;
                }
              }
            }
          }
          // Melee a nearby hostile (or any native if already fighting)
          {
            let bestN: NpcState | null = null;
            let bestD = 3.6;
            for (const n of state.npcs) {
              const d = Math.hypot(n.x - p.x, n.z - p.z);
              if (d < bestD && (n.hostile || state.nearNativeId === n.id)) {
                bestD = d;
                bestN = n;
              }
            }
            if (bestN && bestN.hostile) {
              if (!raidAllowed(state)) { gentleNativeSwing(state, bestN, pending); break; } // ==== COMBAT ==== S-99d50b1 Classic too
              if (state.familyMode) {
                bestN.anim = 'fight';
                state.vitals.fatigue = Math.min(100, state.vitals.fatigue + 12);
                pending.push({ type: 'toast', key: 'toast.fatigue' });
                break;
              }
              hitNative(bestN, playerMeleeDamage());
              break;
            }
          }
          // Harvest ready farm / feed pens (husbandry)
          {
            const ready = state.farms.find(
              (f) => f.ready && Math.hypot(f.x - p.x, f.z - p.z) < 3.5,
            );
            if (ready) {
              ready.ready = false;
              ready.growT = FARM_CFG.growSeconds * (1 - skillEffects(state).farmCut);
              addItem(state.inventory, FARM_CFG.yieldItem as ItemId, FARM_CFG.yieldQty);
              cropHarvest(state, ready, pending); // ==== ITEMS ==== I9 graded vegetables
              gainXp(6);
              pending.push({ type: 'toast', key: 'toast.farm_harvest', args: { qty: FARM_CFG.yieldQty } });
              preferItemsToast(pending, 0); // ==== ITEMS ==== I-B2e one harvest toast: vegetable grade + fiber
              break;
            }
            const nearPen = state.builds.find(
              (b) => b.id === 'pen' && Math.hypot(b.x - p.x, b.z - p.z) < 5,
            );
            if (nearPen && itemQty(state.inventory, 'feed') > 0 && takeItem(state.inventory, 'feed', 1)) {
              const wild = state.horses.find((h) => !h.tamed && Math.hypot(h.x - p.x, h.z - p.z) < 10);
              if (wild) {
                wild.tamed = true;
                pending.push({ type: 'toast', key: 'toast.husbandry_tame' });
              } else {
                pending.push({ type: 'toast', key: 'toast.husbandry_feed' });
              }
              break;
            }
          }
          // Gather from nearest matching resource node in front/around player
          if ((tool === 'axe' || tool === 'pick' || tool === 'sickle') && !state.player.work) {
            let nodeD = Infinity;
            for (const n of nearResources(state.resources, p.x, p.z, BALANCE.fauna.meleeRange)) { // ==== WORLD ==== T-36 W9b: only min(meleeRange, nodeD) is used
              if (n.hp > 0 && toolFits(n.kind, tool)) nodeD = Math.min(nodeD, Math.hypot(n.x - p.x, n.z - p.z));
            }
            if (meleeAnimal(tool, nodeD)) break;
          }
          const gatherKinds = (Object.keys(TOOL_FOR) as ResourceKind[]).filter((k) => toolFits(k, tool));
          if (gatherKinds.length) {
            // Pick prefers stone over scrap (camp scrap piles were stealing all hits)
            const kindPriority = (k: ResourceKind) => (k === 'carcass' ? -1 : k === 'stone' ? 0 : k === 'scrap' ? 2 : 1);
            let best: ResourceNode | null = null;
            let bestScore = Infinity;
            for (const n of nearResources(state.resources, p.x, p.z, 6.5)) { // ==== WORLD ==== T-36 W9b: grid, same order/result
              if (n.hp <= 0) continue;
              if (!gatherKinds.includes(n.kind)) continue;
              const d = Math.hypot(n.x - p.x, n.z - p.z);
              if (d > 6.5) continue;
              const score = kindPriority(n.kind) * 100 + d;
              if (score < bestScore) {
                bestScore = score;
                best = n;
              }
            }
            if (!best) {
              pending.push({ type: 'toast', key: 'toast.gather_far' });
              state.player.anim = ANIM_FOR[gatherKinds[0]];
              break;
            }
            const drop = DROP_FOR[best.kind];
            if (
              !state.inventory.some((r) => r.id === drop.id) &&
              state.inventory.length >= bagCap()
            ) {
              pending.push({ type: 'toast', key: 'toast.bag_full' });
              break;
            }
            {
              // Timed gathering (owner rule): tap = one full cycle (≥1 s), hold = continuous.
              const w = state.player.work;
              if (w && w.nodeId === best.id) {
                w.sinceHold = 0;
              } else {
                const work: WorkState = {
                  nodeId: best.id,
                  kind: best.kind,
                  t: 0,
                  cycle: cycleSeconds(best.kind),
                  sinceHold: 0,
                  carryUnits: 0,
                  carryItems: 0,
                  total: 0,
                  startX: p.x,
                  startZ: p.z,
                };
                state.player.work = work;
                state.player.yaw = Math.atan2(best.x - p.x, best.z - p.z);
              }
              state.player.anim = ANIM_FOR[best.kind];
              state.companion.anim = 'help';
              state.companion.helping = true;
              state.nearResourceId = best.id;
              void helpBonus;
            }
            break;
          }
          if (tool === 'hammer') {
            // Hammer without scrap nearby opens build
            state.panel = 'build';
            state.build.selected = 'foundation';
          } else {
            pending.push({ type: 'interact', targetId: 'world' });
          }
          break;
        }
        case 'setCharacter':
          if (cmd.id === 'jacqueline') {
            const jac = state.companions.jacqueline;
            if (jac.firstLoginAt == null) {
              // Never claim from a quick switch: only a real child first login may claim (claimJacqueline cmd).
              pending.push({ type: 'toast', key: 'toast.jac_already' });
            } else {
              playAsJacqueline(state, heightAt);
              state.childMode = true;
              pending.push({ type: 'toast', key: 'toast.jac_play' });
            }
          } else {
            // Leave Jacqueline body → offline sleep if already claimed
            parkJacquelineOffline(state);
            state.player.id = 'hero';
            state.player.slots = { shirt: '#9eb6d4', pants: '#7aa0c8', hair: '#1c1410', accent: '#e8b8c8' };
          }
          break;
        case 'serverJacqueline': {
          const j = state.companions.jacqueline;
          if (j.claimedBy === 'child-login') break;
          if (j.controller !== 'player') {
            j.controller = 'player';
            j.firstLoginAt = Date.now();
            j.claimedBy = 'server';
            j.mode = 'wait';
            j.helping = false;
            j.mountedBehind = false;
            j.lantern = false;
            j.emotion = null;
            if (!state.journal.includes('journal.jac_first')) state.journal.push('journal.jac_first');
          }
          j.online = cmd.online;
          j.invulnerable = !cmd.online;
          if (typeof cmd.x === 'number') j.x = cmd.x;
          if (typeof cmd.y === 'number') j.y = cmd.y;
          if (typeof cmd.z === 'number') j.z = cmd.z;
          if (typeof cmd.yaw === 'number') j.yaw = cmd.yaw;
          break;
        }
        case 'claimJacqueline': {
          if (claimJacqueline(state, heightAt)) {
            pending.push({ type: 'toast', key: 'toast.jac_firstlogin' });
          } else {
            pending.push({ type: 'toast', key: 'toast.jac_already' });
          }
          break;
        }
        // ==== COMBAT begin ====
        case 'strike':
          meleeStrike(state, state.activeId, state.player.position, state.player.yaw, playerMeleeDamage(), state.vitals.level, { events: pending, heightAt });
          break;
        case 'squireGive':
          squireGive(state, cmd, pending);
          break;
        // ==== COMBAT end ====
        case 'damage': {
          if (cmd.target !== 'jacqueline') break;
          const jac = state.companions.jacqueline;
          const before = jac.hp;
          applyJacquelineBodyDamage(jac, cmd.amount);
          if (before !== jac.hp) pending.push({ type: 'fx', name: 'gather', x: jac.x, y: jac.y + 1, z: jac.z });
          break;
        }
        case 'attack': {
          if (cmd.target !== 'jacqueline') break;
          const jac = state.companions.jacqueline;
          const woodBefore = state.inventory.find((i) => i.id === 'wood')?.qty ?? 0;
          const wardBefore = state.ward.on;
          const hpBefore = jac.hp;
          assaultOfflineJacquelineBody(state, playerMeleeDamage());
          if (hpBefore !== jac.hp || woodBefore !== (state.inventory.find((i) => i.id === 'wood')?.qty ?? 0)) {
            pending.push({ type: 'fx', name: 'gather', x: jac.x, y: jac.y + 1, z: jac.z });
          }
          if (wardBefore && !state.ward.on) {
            pending.push({ type: 'toast', key: 'toast.native_raid' });
          }
          break;
        }
        // ==== LEAD begin ==== J1 optional companion
        case 'setCompanion': {
          const jac = state.companions.jacqueline;
          if (cmd.present === (jac.present !== false)) break;
          jac.present = cmd.present;
          if (cmd.present && jac.controller === 'ai') {
            jac.x = state.player.position.x - 1.4;
            jac.z = state.player.position.z + 2.8;
            jac.y = heightAt(jac.x, jac.z);
          }
          pending.push({ type: 'toast', key: cmd.present ? 'toast.companion_on' : 'toast.companion_off' });
          break;
        }
        // ==== LEAD end ====
        case 'jacquelineOrder': {
          const jac = state.companions.jacqueline;
          if (jac.controller !== 'ai' || jac.present === false) break; // ==== LEAD ==== J1
          if (cmd.mode === 'guard') { orderGuard(state, pending); break; } // ==== COMBAT ==== K9 guard order (RU/EN banner)
          jac.mode = cmd.mode;
          pending.push({
            type: 'toast',
            key: cmd.mode === 'follow' ? 'toast.jac_follow' : 'toast.jac_wait',
          });
          break;
        }
        case 'toggleCarryAdam': {
          const c = state.companion;
          const d = Math.hypot(c.x - state.player.position.x, c.z - state.player.position.z);
          if (!c.carried && d > 3.2) {
            pending.push({ type: 'toast', key: 'toast.adam_far' });
            break;
          }
          c.carried = !c.carried;
          pending.push({ type: 'toast', key: c.carried ? 'toast.adam_carry' : 'toast.adam_down' });
          break;
        }
        case 'setCameraMode':
          state.cameraMode = cmd.mode;
          break;
        case 'hotbar':
          if (state.player.aiming && state.hotbar[((cmd.slot % 6) + 6) % 6] !== equipped()) { state.player.aiming = false; rangedAim(state, false); } // ==== COMBAT ==== S-02d72e3 a new tool ends the kept aim
          state.hotbarIndex = ((cmd.slot % 6) + 6) % 6;
          state.activeSlot = state.hotbarIndex;
          break;
        case 'setHotbarItem': {
          const slot = ((cmd.slot % 6) + 6) % 6;
          if (cmd.itemId && !offeredHere(state, cmd.itemId)) { pending.push({ type: 'toast', key: 'toast.family_safe' }); break; } // ==== COMBAT ==== K15 no crossbow in a gentle world's hotbar
          if (cmd.itemId === null || ITEMS[cmd.itemId]) {
            state.hotbar[slot] = cmd.itemId;
            state.hotbarIndex = slot;
            state.activeSlot = slot;
          }
          break;
        }
        case 'aim': {
          const tool = equipped();
          const okAim =
            tool === 'dart_rifle' || tool === 'net_gun' || tool === 'sling' || isBow(tool) || crossbowLive(state, tool); // ==== COMBAT ==== RANGED-1: sling + bow in every mode (gentle: stagger + calm only); K8c crossbow Hardcore only
          state.player.aiming = cmd.on && okAim;
          rangedAim(state, state.player.aiming); // ==== COMBAT ==== P0-4 draw clock
          if (state.player.aiming) state.player.anim = tool === 'dart_rifle' ? 'aim_dart' : 'throw_net';
          if (!state.player.aiming && equipped() !== 'dart_rifle' && equipped() !== 'net_gun') state.aimPath = [];
          break;
        }
        case 'fire': {
          const tool = equipped();
          if (state.familyMode && tool && !FAMILY_CAPTURE_TOOLS.includes(tool) && tool !== 'sling' && !isBow(tool)) { // ==== COMBAT ==== RANGED-1 sling / blunt arrows = scare / stagger / calm
            pending.push({ type: 'toast', key: 'toast.family_safe' });
            break;
          }
          if (!state.player.aiming && tool !== 'lasso' && tool !== 'dart_rifle' && tool !== 'net_gun') break;
          if (!rangedCanFire(state, tool, pending)) break; // ==== COMBAT ==== P0-4 reload / draw (nothing spent)
          if (tool === 'sling' && !slingHasStone(state, pending)) { state.player.aiming = false; break; } // ==== COMBAT ==== RANGED-1 stones (Family: free)
          if (!throwUse(state, tool, pending)) { state.player.aiming = false; break; } // ==== COMBAT ==== a throw wears a crafted sling/lasso; broken = no throw (Family: still works)
          const sling1 = tool === 'sling' ? slingThrow(state, pending) : null; // ==== COMBAT ==== RANGED-1 spin -> speed, cone, power
          if (!shotReady(state, tool, pending)) { state.player.aiming = false; break; } // ==== COMBAT ==== S-a3f9d80 a broken bow / crossbow does not shoot (Family: still does)
          const bow1 = isBow(tool) ? bowLoose(state, pending) : null; if (isBow(tool) && !bow1) break; // ==== COMBAT ==== RANGED-1 R2 draw -> loose (under 0.3 / no arrows: nothing spent)
          const xb1 = isCrossbow(tool) ? crossbowLoose(state, pending) : null; if (isCrossbow(tool) && !xb1) break; // ==== COMBAT ==== K8c gentle world / no bolts: nothing spent
          rangedShot(state, tool); // ==== COMBAT ==== P0-4 the reload starts
          shotWear(state, tool, pending); // ==== COMBAT ==== S-a3f9d80 a loosed arrow / bolt wears the bow / crossbow by 1
          const p = state.player;
          if (tool === 'lasso') {
            const ahead = forwardOf(p.yaw);
            if (hitMobAt(state, p.position.x + ahead.x * 5, p.position.y + 0.6, p.position.z + ahead.z * 5, 'lasso', { events: pending, heightAt }, 5)) {
              state.player.anim = 'throw_lasso';
              state.player.aiming = false;
              break;
            }
            const h =
              state.horses.find((hh) => Math.hypot(hh.x - p.position.x, hh.z - p.position.z) < 12) ??
              state.horses[0];
            if (h && Math.hypot(h.x - p.position.x, h.z - p.position.z) < 12) {
              h.tamed = true;
              state.player.anim = 'throw_lasso';
              pending.push({ type: 'toast', key: 'toast.lasso' });
            }
            state.player.aiming = false;
            break;
          }
          // Ballistic dart/net with gravity + wind (not hitscan)
          const speed = sling1 ? sling1.speed : bow1 ? bow1.speed : xb1 ? xb1.speed : rangedSpeed(tool); // ==== COMBAT ==== P0-4 data/ranged.json; RANGED-1 sling speed from the spin
          const sf = shotFrom(speed);
          if ((sling1 || bow1 || xb1) && (cmd as { lead?: number }).lead === 1) applyLead(state, sf); // ==== COMBAT ==== K2 touch: ≤ 1.5° toward where a moving target will be
          if (sling1 || bow1) slingSpread(state, sf, (sling1 ?? bow1)!); // ==== COMBAT ==== RANGED-1 seeded cone (mastery, movement, steadiness)
          if (xb1) slingSpread(state, sf, xb1); // ==== COMBAT ==== K8c small cone, movement widens it
          state.projectiles.push({
            id: `prj${uid++}`,
            kind: tool === 'net_gun' ? 'net' : 'dart',
            ...(tool === 'sling' ? { sling: 1 as const } : {}), // ==== COMBAT ==== sling stone
            ...(sling1 || bow1 ? { pw: (sling1 ?? bow1)!.mul, owner: state.activeId } : {}), // ==== COMBAT ==== RANGED-1 power + thrower (practice)
            ...(xb1 ? { pw: xb1.mul, owner: state.activeId } : {}), // ==== COMBAT ==== K8c grade
            ...(tool ? { tool } : {}), // ==== COMBAT ==== C-B3 ballistics of this tool
            x: sf.x,
            y: sf.y,
            z: sf.z,
            vx: sf.vx,
            vy: sf.vy,
            vz: sf.vz,
            life: ballisticOf(tool).life, // ==== COMBAT ==== C-B3
            trail: state.aimPath.slice(),
          });
          state.player.anim = tool === 'net_gun' ? 'throw_net' : 'aim_dart';
          if (tool !== 'dart_rifle' && tool !== 'net_gun' && !isCrossbow(tool)) { state.player.aiming = false; state.aimPath = []; } // ==== COMBAT ==== S-02d72e3 blowpipe / net keep the aim and the arc through a shot; S-6944de1 the crossbow too
          pending.push({ type: 'fx', name: 'throw', x: p.position.x, y: p.position.y + 1, z: p.position.z });
          break;
        }
        case 'setControls': {
          if (cmd.resetLayout) {
            state.controls = {
              lookSense: 1,
              invertY: false,
              btnScale: 1,
              opacity: 0.78,
              leftHand: false,
              autoCam: true,
            };
            break;
          }
          if (cmd.lookSense != null) state.controls.lookSense = Math.max(0.35, Math.min(2.2, cmd.lookSense));
          if (cmd.invertY != null) state.controls.invertY = !!cmd.invertY;
          if (cmd.btnScale != null) state.controls.btnScale = Math.max(0.8, Math.min(1.3, cmd.btnScale));
          if (cmd.opacity != null) state.controls.opacity = Math.max(0.35, Math.min(1, cmd.opacity));
          if (cmd.leftHand != null) state.controls.leftHand = !!cmd.leftHand;
          if (cmd.autoCam != null) state.controls.autoCam = !!cmd.autoCam;
          break;
        }
        case 'setCraftGoal':
          state.craftGoalId = cmd.goalId;
          break;
        case 'cycleCraftGoal':
          state.craftGoalId = nextPinnedGoal(state);
          break;
        case 'setCraftMapGoal': {
          state.craftGoalId = cmd.recipeId;
          pending.push({ type: 'toast', key: 'toast.goal_set' });
          break;
        }
        case 'craftFocus': { // ==== LEAD ==== CRAFT-2 stage 6
          focusTap(state, (id) => RECIPES.find((x) => x.id === id)?.output, pending);
          break;
        }
        case 'craftQueue': {
          const r = RECIPES.find((x) => x.id === cmd.recipeId);
          if (!r) break;
          if (!state.unlockedRecipes.includes(r.id) && (r.meta?.unlock ?? 'start') !== 'start') {
            pending.push({ type: 'toast', key: 'toast.craft_locked' });
            break;
          }
          if (!nearStation(state, r.meta?.station ?? 'none')) {
            pending.push({ type: 'toast', key: 'toast.craft_station', args: { station: r.meta?.station ?? 'none' } });
            break;
          }
          if (state.craftQueue.length >= CRAFT_QUEUE_MAX) {
            pending.push({ type: 'toast', key: 'toast.craft_queue_full' });
            break;
          }
          const qty = recipeSingle(r) ? 1 : Math.max(1, Math.min(CRAFT_BATCH_MAX, Math.floor(cmd.qty ?? 1)));
          const laborCost = (r.meta?.labor ?? 0) * qty;
          if (laborCost > 0 && state.labor.points < laborCost) {
            pending.push({ type: 'toast', key: 'toast.labor_low' });
            break;
          }
          if (!Object.entries(r.cost).every(([k, v]) => itemQty(state.inventory, k as ItemId) >= (v ?? 0) * qty)) {
            pending.push({ type: 'toast', key: 'toast.need' });
            break;
          }
          for (const [k, v] of Object.entries(r.cost)) {
            takeItem(state.inventory, k as ItemId, (v ?? 0) * qty);
          }
          if (laborCost > 0) state.labor.points = Math.max(0, state.labor.points - laborCost);
          const duration = recipeTime(r) * qty;
          state.craftQueue.push({ recipeId: r.id, qty, progress: 0, duration });
          pending.push({ type: 'toast', key: 'toast.craft_queued' });
          break;
        }
        case 'craftCancel': {
          const job = state.craftQueue[cmd.index];
          if (!job) break;
          const r = RECIPES.find((x) => x.id === job.recipeId);
          if (r) {
            for (const [k, v] of Object.entries(r.cost)) {
              addItem(state.inventory, k as ItemId, (v ?? 0) * job.qty);
            }
          }
          state.craftQueue.splice(cmd.index, 1);
          break;
        }
        case 'craft': {
          // Immediate craft (placeables / legacy). Timed batch jobs use craftQueue.
          const r = RECIPES.find((x) => x.id === cmd.recipeId);
          if (!r) break;
          if (!nearStation(state, r.meta?.station ?? 'none')) {
            pending.push({ type: 'toast', key: 'toast.need' });
            break;
          }
          if (!state.unlockedRecipes.includes(r.id) && (r.meta?.unlock ?? 'start') !== 'start') {
            pending.push({ type: 'toast', key: 'toast.craft_locked' });
            break;
          }
          const laborCost = r.meta?.labor ?? 0;
          if (laborCost > 0 && state.labor.points < laborCost) {
            pending.push({ type: 'toast', key: 'toast.labor_low' });
            break;
          }
          if (!Object.entries(r.cost).every(([k, v]) => itemQty(state.inventory, k as ItemId) >= (v ?? 0))) {
            pending.push({ type: 'toast', key: 'toast.need' });
            break;
          }
          for (const [k, v] of Object.entries(r.cost)) takeItem(state.inventory, k as ItemId, v ?? 0);
          if (laborCost > 0) state.labor.points = Math.max(0, state.labor.points - laborCost);
          completeRecipe(r, 1, 'toast.crafted');
          break;
        }
        case 'buildSelect':
          // Switching piece drops a pending craft deploy (refund) so materials are not lost silently.
          if (state.build.craftRefund && cmd.id !== state.build.selected) {
            for (const [k, v] of Object.entries(state.build.craftRefund)) {
              if ((v ?? 0) > 0) addItem(state.inventory, k as ItemId, v ?? 0);
            }
            state.build.craftRefund = null;
          }
          state.build.selected = cmd.id;
          state.build.pin = false;
          state.panel = cmd.id ? 'build' : state.panel;
          break;
        case 'buildRotate':
          state.build.rot = (state.build.rot + Math.PI / 2) % (Math.PI * 2);
          break;
        case 'buildGhost': {
          // G148: finger / tap pins the ghost on the ground (snap to piece grid)
          if (!state.build.selected) break;
          if (!Number.isFinite(cmd.x) || !Number.isFinite(cmd.z)) break;
          const snap = BUILDABLES.find((b) => b.id === state.build.selected)?.snap ?? 2;
          const gx = Math.round(cmd.x / snap) * snap;
          const gz = Math.round(cmd.z / snap) * snap;
          const maxR = 14;
          const pp = state.player.position;
          if (Math.hypot(gx - pp.x, gz - pp.z) > maxR) {
            pending.push({ type: 'toast', key: 'toast.build_far' });
            break;
          }
          state.build.ghostX = gx;
          state.build.ghostZ = gz;
          state.build.ghostY = heightAt(gx, gz);
          state.build.pin = true;
          state.build.canPlace = canPlace(state.build.selected, gx, state.build.ghostY, gz, state.build.rot).ok;
          break;
        }
        case 'buildPlace': {
          const b = state.build;
          if (!b.selected || !b.canPlace) {
            const why = b.selected ? canPlace(b.selected, b.ghostX, b.ghostY, b.ghostZ, b.rot).reason : undefined;
            pending.push({ type: 'toast', key: why === 'no_support' ? 'toast.no_support' : why === 'landmark' ? 'toast.landmark_near' : 'toast.cant_place' });
            break;
          }
          const def = BUILDABLES.find((x) => x.id === b.selected)!;
          const fromCraft = !!b.craftRefund;
          if (!fromCraft) {
            for (const [k, v] of Object.entries(buildCost(def, b.mat))) takeItem(state.inventory, k as ItemId, v ?? 0);
          } else {
            b.craftRefund = null;
          }
          const placed: PlacedBuild = {
            uid: `b${uid++}`,
            id: b.selected,
            mat: b.mat,
            hp: maxHp(b.mat),
            owner: state.activeId,
            ...(state.familyMode ? { access: 'family' as const } : {}),
            x: b.ghostX,
            y: b.ghostY,
            z: b.ghostZ,
            rot: b.rot,
            open: b.selected === 'door' ? false : undefined,
          };
          state.builds.push(placed);
          if (placed.id === 'workbench') state.workbenchTier = Math.max(state.workbenchTier, 1) as 1 | 2 | 3;
          if (placed.id === 'workbench_2') state.workbenchTier = Math.max(state.workbenchTier, 2) as 1 | 2 | 3;
          if (placed.id === 'workbench_3') state.workbenchTier = 3;
          if (placed.id === 'ward_cabinet') {
            state.ward.on = true;
            state.ward.upkeepDays = Math.max(state.ward.upkeepDays, UPKEEP_DAYS_PER_PAYMENT);
            pending.push({ type: 'toast', key: 'toast.ward_on' });
          }
          if (placed.id === 'cart') {
            state.cart = { id: placed.uid, x: placed.x, y: placed.y, z: placed.z, yaw: placed.rot, hitchedHorseId: null };
          }
          // ==== GROK:spawnBed begin ====
          if (claimSpawnFromBuild(state, placed)) {
            pending.push({ type: 'toast', key: 'toast.spawn_bag' });
          } else if (placed.id === 'cabin') {
            pending.push({ type: 'toast', key: 'toast.spawn_base' });
          }
          // ==== GROK:spawnBed end ====
          questEmit(state, `build:${placed.id}`, { events: pending });
          pending.push({ type: 'build', id: placed.uid }, { type: 'fx', name: 'place', x: placed.x, y: placed.y, z: placed.z });
          b.selected = null;
          b.pin = false;
          break;
        }
        case 'buildCancel':
          if (state.build.craftRefund) {
            for (const [k, v] of Object.entries(state.build.craftRefund)) {
              if ((v ?? 0) > 0) addItem(state.inventory, k as ItemId, v ?? 0);
            }
            state.build.craftRefund = null;
            pending.push({ type: 'toast', key: 'toast.build_refund' });
          }
          state.build.selected = null;
          state.build.pin = false;
          break;
        case 'buildUpgrade': {
          const result = upgradeBlock(state, cmd.uid, cmd.mat);
          if ('reason' in result) { // LEAD #366: `!result.ok` does not narrow here (root tsconfig is not strictNullChecks)
            pending.push({ type: 'toast', key: result.reason === 'cost' ? 'toast.need' : result.reason === 'rights' ? 'toast.locked' : 'toast.cant_place' });
            break;
          }
          const b = state.builds.find(x => x.uid === cmd.uid)!;
          pending.push({ type: 'toast', key: 'toast.repaired' }, { type: 'fx', name: 'place', x: b.x, y: b.y, z: b.z });
          break;
        }
        case 'buildRepair': {
          const b = nearBuild(cmd.uid);
          if (!b || !rightsCan(state, state.activeId, 'repair', b)) {
            pending.push({ type: 'toast', key: b ? 'toast.locked' : 'toast.cant_place' });
            break;
          }
          const full = maxHp(b.mat) * (b.landmark ? LANDMARK_HP_MUL : 1);
          if (hpOf(b) >= full) break;
          const item: ItemId = b.mat === 'wood' ? 'wood' : b.mat === 'stone' ? 'stone' : 'scrap';
          if (!takeItem(state.inventory, item, 1)) {
            pending.push({ type: 'toast', key: 'toast.need' });
            break;
          }
          b.hp = Math.min(full, hpOf(b) + full * 0.4);
          pending.push({ type: 'toast', key: 'toast.repaired' }, { type: 'fx', name: 'place', x: b.x, y: b.y, z: b.z });
          break;
        }
        case 'buildDemolish': {
          const b = nearBuild(cmd.uid);
          if (!b || !rightsCan(state, state.activeId, 'demolish', b)) {
            pending.push({ type: 'toast', key: b ? 'toast.locked' : 'toast.cant_place' });
            break;
          }
          const def = BUILDABLES.find((x) => x.id === b.id);
          if (def) {
            for (const [k, v] of Object.entries(buildCost(def, b.mat))) {
              const back = Math.floor((v ?? 0) / 2);
              if (back > 0) addItem(state.inventory, k as ItemId, back);
            }
          }
          pending.push({ type: 'fx', name: 'collapse', x: b.x, y: b.y + 1, z: b.z }, { type: 'toast', key: 'toast.demolished' });
          spillTo(state.inventory, b);
          logChange(state, state.activeId, 'demolish', b.id, b.owner && b.owner !== state.activeId ? `owner ${b.owner}` : undefined);
          // ==== GROK:spawnBed begin ====
          if (clearSpawnIfBuild(state, b.uid)) pending.push({ type: 'toast', key: 'toast.spawn_cleared' });
          // ==== GROK:spawnBed end ====
          removeBuild(b.uid);
          settleStructures();
          break;
        }
        case 'claimSpawn': {
          // ==== GROK:spawnBed begin ====
          const bag = claimNearestSpawn(state);
          pending.push({ type: 'toast', key: bag ? 'toast.spawn_bag' : 'toast.spawn_need' });
          // ==== GROK:spawnBed end ====
          break;
        }
        case 'buildLock': {
          const b = nearBuild(cmd.uid);
          if (!b || !LOCKABLE.has(b.id) || !rightsCan(state, state.activeId, 'lock', b)) {
            pending.push({ type: 'toast', key: b ? 'toast.locked' : 'toast.cant_place' });
            break;
          }
          if (cmd.on && !b.locked) {
            if (!takeItem(state.inventory, 'scrap', 1)) {
              pending.push({ type: 'toast', key: 'toast.need' });
              break;
            }
            b.owner = b.owner ?? state.activeId;
          }
          b.locked = cmd.on;
          logChange(state, state.activeId, cmd.on ? 'lock' : 'unlock', b.id);
          if (cmd.on) b.open = false;
          pending.push({ type: 'toast', key: cmd.on ? 'toast.lock_on' : 'toast.lock_off' });
          break;
        }
        case 'buildToggle': {
          const b = nearBuild(cmd.uid, 3.5);
          if (!b || !OPENABLE.has(b.id)) break;
          if (!rightsCan(state, state.activeId, 'use', b)) {
            pending.push({ type: 'toast', key: 'toast.locked' });
            break;
          }
          b.open = !b.open;
          break;
        }
        case 'containerPut':
        case 'containerTake': {
          const r = cmd.type === 'containerPut' ? moveIn(state, cmd.uid, cmd.item, cmd.qty, cmd.txId) : moveOut(state, cmd.uid, cmd.item, cmd.qty, cmd.txId);
          if ('reason' in r && r.reason !== 'dup') pending.push({ type: 'toast', key: r.reason === 'denied' ? 'toast.locked' : r.reason === 'full' ? 'toast.container_full' : 'toast.need' });
          break;
        }
        case 'buildKit': {
          const r = placeKit(state, cmd.id, state.build.ghostX, state.build.ghostZ, state.build.rot, state.build.mat, { heightAt, waterLevel, nextUid: () => `b${uid++}` });
          if (!('reason' in r)) {
            logChange(state, state.activeId, 'kit', cmd.id, `${r.placed} pieces`);
            pending.push({ type: 'toast', key: 'toast.kit_placed' }, { type: 'fx', name: 'place', x: state.build.ghostX, y: state.build.ghostY, z: state.build.ghostZ });
          } else pending.push({ type: 'toast', key: r.reason === 'cost' ? 'toast.need' : r.reason === 'no_support' ? 'toast.no_support' : r.reason === 'landmark' ? 'toast.landmark_near' : 'toast.cant_place' });
          break;
        }
        case 'buildAccess': {
          const b = nearBuild(cmd.uid);
          if (!b || !isAccess(cmd.access) || !rightsCan(state, state.activeId, 'setAccess', b)) {
            pending.push({ type: 'toast', key: b ? 'toast.locked' : 'toast.cant_place' });
            break;
          }
          b.owner = b.owner ?? state.activeId;
          b.access = cmd.access;
          logChange(state, state.activeId, 'access', b.id, cmd.access);
          pending.push({ type: 'toast', key: 'toast.access_set' });
          break;
        }
        case 'payUpkeep': {
          if (!state.ward.on) {
            pending.push({ type: 'toast', key: 'toast.need' });
            break;
          }
          if (state.ward.upkeepDays > UPKEEP_MAX_DAYS - UPKEEP_DAYS_PER_PAYMENT) {
            pending.push({ type: 'toast', key: 'toast.upkeep_full' });
            break;
          }
          for (const [k, v] of Object.entries(UPKEEP_COST)) {
            if (itemQty(state.inventory, k as ItemId) < (v ?? 0)) {
              pending.push({ type: 'toast', key: 'toast.need' });
              return true;
            }
          }
          for (const [k, v] of Object.entries(UPKEEP_COST)) takeItem(state.inventory, k as ItemId, v ?? 0);
          state.ward.upkeepDays += UPKEEP_DAYS_PER_PAYMENT;
          pending.push({ type: 'toast', key: 'toast.upkeep_paid' });
          break;
        }
        case 'setMat':
          state.build.mat = cmd.mat;
          break;
        case 'travel': {
          const from = nearestSignpost(state, 6);
          const dest = discoveredPosts(state).find((s) => s.id === cmd.to);
          if (!from || !dest || from.id === dest.id) break;
          const p = state.player;
          const yaw = Math.atan2(dest.x - state.camp.x, dest.z - state.camp.z);
          const nx = dest.x + Math.sin(yaw) * 2.6;
          const nz = dest.z + Math.cos(yaw) * 2.6;
          p.position.x = nx;
          p.position.z = nz;
          p.position.y = heightAt(nx, nz) + 1;
          p.velocity = { x: 0, y: 0, z: 0 };
          state.companion.x = nx - 1.5;
          state.companion.z = nz - 1.5;
          state.companion.y = heightAt(nx - 1.5, nz - 1.5);
          const jac = state.companions.jacqueline;
          if (jac.controller === 'ai') {
            jac.x = nx + 1.5;
            jac.z = nz - 1.5;
            jac.y = heightAt(jac.x, jac.z);
          }
          state.panel = null;
          pending.push({ type: 'toast', key: 'toast.travel_arrived' }, { type: 'sound', name: 'travel' });
          break;
        }
        case 'spendSkill': {
          const me = state.player.id;
          if (!(me in state.skills)) break;
          const r = ranksOf(state, me);
          if (!SKILL_BRANCHES.includes(cmd.branch) || r[cmd.branch] >= SKILL_MAX_RANK || skillPointsFree(state, me) < 1) {
            pending.push({ type: 'toast', key: 'toast.skill_no' });
            break;
          }
          r[cmd.branch] += 1;
          pending.push({ type: 'toast', key: 'toast.skill_up' });
          break;
        }
        case 'resetSkills': {
          const me = state.player.id;
          if (me in state.skills) state.skills[me] = { builder: 0, tracker: 0, trader: 0, farmer: 0, ...(state.skills[me]!.xp ? { xp: state.skills[me]!.xp } : {}) }; // ==== ITEMS ==== I8 respec keeps earned profession xp
          break;
        }
        case 'setChildMode':
          state.childMode = !!cmd.on;
          if (!state.childMode) state.walkTarget = null;
          break;
        case 'walkTo': {
          if (!state.childMode || !Number.isFinite(cmd.x) || !Number.isFinite(cmd.z)) break;
          const p = state.player.position;
          if (Math.hypot(cmd.x - p.x, cmd.z - p.z) < 0.8) break;
          state.walkTarget = { x: cmd.x, z: cmd.z, t: 0 };
          state.player.yaw = Math.atan2(cmd.x - p.x, cmd.z - p.z);
          break;
        }
        case 'callHorse': {
          // G150 ArcheAge: summon / whistle — horse appears beside you (within call range)
          const h = state.horses.find((x) => x.tamed);
          if (!h) break;
          ensureHorseAa(h);
          const p = state.player.position;
          const far = Math.hypot(h.x - p.x, h.z - p.z) > bondCallMax(h) && h.summoned; // ==== LEAD ==== HORSE-2 4c
          if (far) {
            pending.push({ type: 'toast', key: 'toast.horse_far' });
            break;
          }
          if (!summonHorseNear(state, heightAt)) {
            pending.push({ type: 'toast', key: 'toast.horse_far' });
            break;
          }
          pending.push({ type: 'toast', key: 'toast.horse_summon' });
          break;
        }
        case 'horseMode': {
          const h = state.horses.find((x) => x.tamed);
          if (!h) break;
          ensureHorseAa(h);
          h.follow = cmd.mode === 'stay' ? 'stay' : 'follow';
          pending.push({ type: 'toast', key: cmd.mode === 'stay' ? 'toast.horse_stay' : 'toast.horse_follow' });
          break;
        }
        case 'horseMove': { // ==== LEAD ==== HORSE-2 4b bond moves
          if (!startMove(state, cmd.move, pending)) pending.push({ type: 'toast', key: 'toast.horse_move_no' });
          break;
        }
        case 'horseDash': {
          if (!startHorseDash(state)) {
            pending.push({ type: 'toast', key: 'toast.horse_dash_no' });
            break;
          }
          pending.push({ type: 'toast', key: 'toast.horse_dash' });
          break;
        }
        case 'horseBagPut': {
          const r = horseBagPut(state, cmd.item, cmd.qty);
          pending.push({ type: 'toast', key: r.ok ? 'toast.horse_bag_put' : r.reason === 'heavy' ? 'toast.horse_bag_heavy' : r.reason === 'full' ? 'toast.horse_bag_full' : 'toast.horse_bag_need' });
          break;
        }
        case 'horseBagTake': {
          const r = horseBagTake(state, cmd.item, cmd.qty);
          pending.push({ type: 'toast', key: r.ok ? 'toast.horse_bag_take' : 'toast.horse_bag_need' });
          break;
        }
        case 'horseFeed': {
          const r = feedHorse(state, cmd.item);
          pending.push({
            type: 'toast',
            key: r.ok ? 'toast.horse_fed' : r.reason === 'full' ? 'toast.horse_fed_full' : r.reason === 'food' ? 'toast.horse_feed_bad' : 'toast.horse_bag_need',
          });
          break;
        }
        case 'horseDismiss': {
          const h = state.horses.find((x) => x.tamed);
          if (!h) break;
          ensureHorseAa(h);
          if (h.mounted || state.player.mounted) {
            h.mounted = false;
            state.player.mounted = false;
            if (state.player.anim === 'ride_horse') state.player.anim = 'idle';
          }
          h.summoned = false;
          h.follow = 'stay';
          h.dashT = 0;
          pending.push({ type: 'toast', key: 'toast.horse_dismiss' });
          break;
        }
        case 'mount': {
          // G147/G150: mount only when next to the summoned horse (ArcheAge: summon then mount)
          const h = state.horses.find((x) => x.tamed && !x.mounted) ?? state.horses.find((x) => x.tamed);
          if (!h?.tamed || h.mounted) break;
          ensureHorseAa(h);
          if (!h.summoned) {
            pending.push({ type: 'toast', key: 'toast.horse_dismiss' });
            break;
          }
          const dd = Math.hypot(h.x - state.player.position.x, h.z - state.player.position.z);
          if (dd > 4) {
            pending.push({ type: 'toast', key: 'toast.horse_far' });
            break;
          }
          if ((h.hp ?? 1) <= 0) {
            pending.push({ type: 'toast', key: 'toast.horse_downed' });
            break;
          }
          if (state.horses[0] !== h) {
            state.horses.splice(state.horses.indexOf(h), 1);
            state.horses.unshift(h);
          }
          h.mounted = true;
          state.player.mounted = true;
          state.player.anim = 'ride_horse';
          break;
        }
        case 'dismount': {
          // G147: clear the horse that is actually ridden (not always horses[0])
          const h = state.horses.find((x) => x.mounted) ?? (state.player.mounted ? state.horses[0] : undefined);
          if (h) {
            ensureHorseAa(h);
            h.mounted = false;
            h.dashT = 0;
          }
          state.player.mounted = false;
          if (state.player.anim === 'ride_horse') state.player.anim = 'idle';
          break;
        }
        case 'openPanel':
          if (state.dialog && cmd.panel !== 'dialog') {
            const dn = state.npcs.find((x) => x.id === state.dialog!.npcId);
            if (dn) {
              dn.jobT = 0;
              dn.taskKind = 'idle';
            }
            state.dialog = null;
            state.focusNativeId = null;
          }
          if (state.panel === 'away' && cmd.panel !== 'away') state.away = null;
          state.panel = cmd.panel;
          break;
        case 'setHeroLook':
          state.heroLook = sanitizeHeroLook(cmd.look, state.heroLook);
          break;
        case 'setQuality':
          state.quality = cmd.q;
          break;
        case 'setFamily':
          if (!cmd.on && !hardcoreGate(state, playerId)) { pending.push({ type: 'toast', key: 'toast.mp_hardcore_adults_only' }); break; } // ==== COMBAT ==== K7 adult + PIN
          state.familyMode = cmd.on;
          break;
        case 'newGame':
          mapId = cmd.mapId;
          state.mapId = cmd.mapId;
          rng = createRng(seed ^ (mapId === 'florida' ? 91 : 17));
          const nextTerrain = createHeightContext(seed, mapId, worldV);
          heightAt = nextTerrain.heightAt;
          Object.assign(lake, nextTerrain.lake);
          Object.assign(camp, nextTerrain.camp);
          waterLevel = nextTerrain.waterLevel;
          state.player.id = cmd.character === 'jacqueline' ? 'jacqueline' : 'hero';
          state.player.slots =
            state.player.id === 'hero'
              ? { shirt: '#9eb6d4', pants: '#7aa0c8', hair: '#1c1410', accent: '#e8b8c8' }
              : { shirt: '#3a3f45', pants: '#2c3340', hair: '#d8c48a', accent: '#d98aa8' };
          state.panel = null;
          state.animals = spawnFauna(mapId);
          {
            const living = spawnLivingWorld();
            state.npcs = living.npcs;
            state.villages = living.villages;
            regrantVillages(state); // ==== LEAD ==== starting capital for the new world's villages
            state.caravans = [];
            state.raids = [];
            state.simTime = 0;
            state.builds = living.villages.flatMap((v) =>
              v.buildings.map((b) => ({
                uid: b.id,
                id: 'foundation' as BuildId,
                mat: 'wood' as const,
                x: b.x,
                y: heightAt(b.x, b.z),
                z: b.z,
                rot: b.rot,
                native: true as const,
                stage: b.stage,
                villageBuildingType: b.type,
              })),
            );
          }
          state.resources = spawnResources();
          addWorld2Content(state.villages);
          state.nearResourceId = null;
          state.vitals = {
            hp: 100,
            maxHp: 100,
            stamina: 100,
            maxStamina: 100,
            hunger: 100,
            thirst: 100,
            warmth: 100,
            fatigue: 0,
            xp: 0,
            xpToNext: 40,
            level: 1,
          };
          state.labor = { points: 100, max: 100, lastWallMs: Date.now() };
          state.tradePack = null;
          state.projectiles = [];
          state.aimPath = [];
          state.cart = null;
          state.workbenchTier = 1;
          state.craftGoalId = null;
          state.speechBubble = null;
          state.season = seasonFor(mapId, 0);
          state.rainbowT = 0;
          state.guild = { id: 'local', name: 'Trailstead', members: [state.player.id] };
          state.farms = [];
          state.companion.carried = false;
          state.companion.x = state.player.position.x + 1.2;
          state.companion.z = state.player.position.z + 1.2;
          state.companion.y = heightAt(state.companion.x, state.companion.z);
          state.companion.anim = 'idle';
          // Fresh world: Jacqueline AI companion beside hero (until first child login)
          if (cmd.character === 'jacqueline') {
            // Starting as Jacqueline = first claim in this new game
            state.companions.jacqueline = defaultJacqueline(camp);
            claimJacqueline(state, heightAt);
          } else {
            state.companions.jacqueline = defaultJacqueline({
              x: state.player.position.x,
              y: heightAt(state.player.position.x, state.player.position.z),
              z: state.player.position.z,
            });
            state.companions.jacqueline.x = state.player.position.x - 1.4;
            state.companions.jacqueline.z = state.player.position.z + 2.8;
            if (cmd.companion === false) state.companions.jacqueline.present = false; // ==== LEAD ==== J1 solo world
            state.companions.jacqueline.y = heightAt(
              state.companions.jacqueline.x,
              state.companions.jacqueline.z,
            );
          }
          state.journal = ['journal.start'];
          {
            state.story = initialStory(computeStorySites(camp, lake, heightAt, waterLevel));
            const capital = (state.market as { capital?: unknown }).capital; // ==== LIVEOPS ==== W2-05 (Agent05 #1036): keep the starting-capital markers,
            state.market = initialMarket();
            if (capital) Object.assign(state.market, { capital }); // ==== LIVEOPS ==== W2-05: else a reload grants members + villages their capital again
            delete state.quests;
          }
          pending.push({ type: 'toast', key: 'toast.new_game' });
          break;
        case 'exportSave':
          state.saveCode = serializeState(state);
          pending.push({ type: 'toast', key: 'toast.saved' });
          break;
        case 'importSave': {
          const blob = deserializeSave(cmd.code);
          // ==== WORLD begin ====
          if (blob && !saveFitsWorld(blob, worldV)) { pending.push({ type: 'toast', key: 'toast.save_invalid' }); break; } // T-36 A4: never load a v1 world into v2 (or back)
          // ==== WORLD end ====
          if (!blob) { pending.push({ type: 'toast', key: saveErrorKey(cmd.code) }); break; } // ==== ITEMS ==== I10 say why
          if (!blob) {
            pending.push({ type: 'toast', key: 'toast.save_invalid' });
            break;
          }
          const lastWall = blob.state?.labor?.lastWallMs;
          const laborBefore = blob.state?.labor?.points ?? 0;
          applySaveBlob(state, blob);
          terrainLive.load(worldV === 2 ? state.terrainDelta : null); // ==== WORLD ==== T-36 WE10b
          state.saveCode = cmd.code;
          if (!cmd.silent) pending.push({ type: 'toast', key: 'toast.save_loaded' });
          const awaySec = typeof lastWall === 'number' ? (Date.now() - lastWall) / 1000 : 0;
          if (awaySec >= AWAY_MIN_SEC) {
            const rep = api.catchUp(awaySec);
            rep.laborGain = Math.max(0, state.labor.points - laborBefore);
            state.away = rep;
          }
          break;
        }
        case 'plantFarm': {
          const p = state.player.position;
          if (!takeItem(state.inventory, 'seed_fiber', 1)) {
            pending.push({ type: 'toast', key: 'toast.need' });
            break;
          }
          if (state.labor.points < 5) {
            addItem(state.inventory, 'seed_fiber', 1);
            pending.push({ type: 'toast', key: 'toast.labor_low' });
            break;
          }
          const fx = Math.round(p.x / 2) * 2;
          const fz = Math.round(p.z / 2) * 2;
          if (state.farms.some((f) => Math.hypot(f.x - fx, f.z - fz) < 2)) {
            addItem(state.inventory, 'seed_fiber', 1);
            pending.push({ type: 'toast', key: 'toast.cant_place' });
            break;
          }
          state.labor.points -= 5;
          state.farms.push({ id: `f${state.farms.length}`, x: fx, z: fz, growT: FARM_CFG.growSeconds * (1 - skillEffects(state).farmCut), ready: false });
          pending.push({ type: 'toast', key: FARM_CFG.toastPlant });
          break;
        }
        case 'packTrade': {
          if (state.tradePack?.packed) {
            pending.push({ type: 'toast', key: 'toast.pack_already' });
            break;
          }
          if (state.labor.points < 15) {
            pending.push({ type: 'toast', key: 'toast.labor_low' });
            break;
          }
          if (itemQty(state.inventory, 'wood') < 6 || itemQty(state.inventory, 'fiber') < 4) {
            pending.push({ type: 'toast', key: 'toast.need' });
            break;
          }
          takeItem(state.inventory, 'wood', 6);
          takeItem(state.inventory, 'fiber', 4);
          state.labor.points -= 15;
          state.tradePack = { packed: true, value: 55 };
          addItem(state.inventory, 'trade_pack', 1);
          pending.push({ type: 'toast', key: 'toast.pack_ready' });
          break;
        }
        case 'sellTrade': {
          if (!state.tradePack?.packed && !state.inventory.some((i) => i.id === 'trade_pack' && i.qty > 0)) {
            pending.push({ type: 'toast', key: 'toast.pack_none' });
            break;
          }
          const trader =
            state.npcs.find((n) => n.id === state.nearNativeId && n.role === 'trader') ??
            state.npcs.find((n) => n.role === 'trader' && Math.hypot(n.x - state.player.position.x, n.z - state.player.position.z) < 8);
          if (!trader) {
            pending.push({ type: 'toast', key: 'toast.pack_far' });
            break;
          }
          takeItem(state.inventory, 'trade_pack', 1);
          const value = Math.round((state.tradePack?.value ?? 40) * (1 + skillEffects(state).price));
          state.tradePack = null;
          state.captureScore += value;
          addItem(state.inventory, 'scrap', 3);
          addItem(state.inventory, 'meat', 2);
          gainXp(12);
          pending.push({ type: 'toast', key: 'toast.pack_sold', args: { value } });
          break;
        }
        case 'drink': {
          if (!takeItem(state.inventory, 'water_skin', 1)) {
            // Lake sip if standing in water
            if (!state.player.inWater) {
              pending.push({ type: 'toast', key: 'toast.need' });
              break;
            }
          }
          state.vitals.thirst = Math.min(100, state.vitals.thirst + 45);
          pending.push({ type: 'toast', key: 'toast.drink' });
          break;
        }
        case 'eat': {
          if (!takeItem(state.inventory, 'meat', 1) && !takeItem(state.inventory, 'fiber', 2)) {
            pending.push({ type: 'toast', key: 'toast.need' });
            break;
          }
          state.vitals.hunger = Math.min(100, state.vitals.hunger + 40);
          pending.push({ type: 'toast', key: 'toast.eat' });
          break;
        }
        case 'snapAnimal': {
          const p = state.player;
          const a = photoTarget(state.animals, p.position.x, p.position.z, p.yaw);
          if (!a) {
            pending.push({ type: 'toast', key: 'toast.photo_none' });
            break;
          }
          const fresh = !state.album.includes(a.kind);
          if (fresh) {
            state.album.push(a.kind);
            gainXp(10);
          }
          pending.push({ type: 'toast', key: fresh ? 'toast.photo_new' : 'toast.photo_again', args: { kind: a.kind } });
          break;
        }
        case 'cartLoad':
        case 'cartUnload': {
          const c = cartNearPlayer();
          if (!c) {
            pending.push({ type: 'toast', key: 'toast.cart_far' });
            break;
          }
          const id = cmd.item as ItemId;
          const want = Math.max(0, Math.floor(cmd.qty));
          c.cargo = c.cargo ?? {};
          if (cmd.type === 'cartLoad') {
            const n = Math.min(want, itemQty(state.inventory, id), CART_CAPACITY - cargoCount(c));
            if (n <= 0) {
              pending.push({ type: 'toast', key: cargoCount(c) >= CART_CAPACITY ? 'toast.cart_full' : 'toast.need' });
              break;
            }
            takeItem(state.inventory, id, n);
            c.cargo[id] = (c.cargo[id] ?? 0) + n;
          } else {
            const n = Math.min(want, c.cargo[id] ?? 0);
            if (n <= 0) break;
            addItem(state.inventory, id, n);
            takeFromCart(c, id, n);
          }
          pending.push({ type: 'toast', key: 'toast.cart_moved' });
          break;
        }
        case 'sellToTrader': {
          const p = state.player.position;
          const trader = state.npcs.find((n) => n.role === 'trader' && Math.hypot(n.x - p.x, n.z - p.z) < 8);
          if (!trader) {
            pending.push({ type: 'toast', key: 'toast.pack_far' });
            break;
          }
          const id = cmd.item as ItemId;
          const n = Math.min(Math.max(0, Math.floor(cmd.qty)), itemQty(state.inventory, id));
          if (n <= 0 || id === 'trade_pack') {
            pending.push({ type: 'toast', key: 'toast.need' });
            break;
          }
          const day = Math.floor(state.simTime / DAY_SEC);
          const rec = state.traderSales[trader.id]?.day === day ? state.traderSales[trader.id]! : { day, n: 0 };
          const wish = traderWish(trader.id, day) === id;
          const bonusN = wish ? Math.max(0, Math.min(n, 10 - rec.n)) : 0;
          const coins = traderQuote(state, id, n, bonusN); // ==== ITEMS ==== E12b online price: falls with every unit sold, recovers
          if (coins < 1) { pending.push({ type: 'toast', key: 'toast.trader_small' }); break; } // ==== ITEMS ==== E12 keep goods
          traderSold(state, id, n); // ==== ITEMS ==== E12b
          takeItem(state.inventory, id, n);
          state.coins += coins;
          rec.n += bonusN;
          state.traderSales[trader.id] = rec;
          pending.push({ type: 'toast', key: 'toast.trader_paid', args: { coins } });
          break;
        }
        case 'hitchCart': {
          if (!state.cart) {
            pending.push({ type: 'toast', key: 'toast.need' });
            break;
          }
          const horse = state.horses.find((h) => h.tamed && Math.hypot(h.x - state.cart!.x, h.z - state.cart!.z) < 6);
          if (!horse) {
            pending.push({ type: 'toast', key: 'toast.cart_need_horse' });
            break;
          }
          state.cart.hitchedHorseId = horse.id;
          pending.push({ type: 'toast', key: 'toast.cart_hitched' });
          break;
        }
        case 'invMove': {
          const { from, to } = cmd;
          if (from < 0 || to < 0 || from >= state.inventory.length || to >= state.inventory.length) break;
          const tmp = state.inventory[from]!;
          state.inventory[from] = state.inventory[to]!;
          state.inventory[to] = tmp;
          break;
        }
        case 'setProfile':
          if (!profileGate(state, cmd.profile, Date.now())) { pending.push({ type: 'toast', key: 'toast.pin_need' }); break; } // ==== COMBAT ==== L15 child→adult needs the PIN
          state.parental.profile = cmd.profile;
          break;
        case 'storyAdvance':
        case 'storySkip':
        case 'storyChoice':
        case 'setControlProfile':
        case 'storyMini':
          storyCommand(state, cmd, storyEnv());
          break;
        case 'npcHold': // ==== STORY-SUBS L2 ==== D-2 the speaker walks up and stands still while the line plays
          npcHoldCommand(state, cmd.id, cmd.seconds);
          break;
        case 'questScene':
        case 'questSignal':
          questCommand(state, cmd, { events: pending });
          break;
        case 'setPin': {
          if (!pinChangeGate(state, Date.now())) { pending.push({ type: 'toast', key: 'toast.pin_need' }); break; } // ==== COMBAT ==== L15 changing a PIN needs it
          if (!/^\d{4,6}$/.test(cmd.pin)) {
            pending.push({ type: 'toast', key: 'toast.pin_bad' });
            break;
          }
          state.parental.pinHash = hashPin(cmd.pin);
          pending.push({ type: 'toast', key: 'toast.pin_set' });
          break;
        }
        case 'unlockPin': {
          if (!verifyPin(state.parental, cmd.pin)) {
            pending.push({ type: 'toast', key: 'toast.pin_wrong' });
            break;
          }
          state.parental.pinOkUntil = Date.now() + 5 * 60_000;
          if (cmd.action === 'hardcore') {
            // Child / Jacqueline profile: Hardcore permanently unavailable
            if (state.parental.profile === 'child' || state.player.id === 'jacqueline') {
              pending.push({ type: 'toast', key: 'toast.jac_no_hardcore' });
              break;
            }
            state.parental.hardcoreUnlocked = true;
          }
          pending.push({ type: 'toast', key: 'toast.pin_ok' });
          break;
        }
        case 'setBreakMinutes':
          if (needsPinFor(state.parental, 'settings') && Date.now() > state.parental.pinOkUntil) {
            pending.push({ type: 'toast', key: 'toast.pin_need' });
            break;
          }
          state.parental.breakMinutes = Math.max(15, Math.min(120, cmd.minutes));
          break;
        case 'setQuietHours':
          if (needsPinFor(state.parental, 'settings') && Date.now() > state.parental.pinOkUntil) {
            pending.push({ type: 'toast', key: 'toast.pin_need' });
            break;
          }
          state.parental.quietStartHour = ((cmd.start % 24) + 24) % 24;
          state.parental.quietEndHour = ((cmd.end % 24) + 24) % 24;
          break;
        case 'ackBreak':
          state.parental.lastBreakRemindAt = Date.now();
          state.parental.playStartedAt = Date.now();
          break;
        case 'chatSend': {
          const vEn = validateChatMessage(cmd.text, 'en');
          const vRu = validateChatMessage(cmd.text, 'ru');
          let text: string | null = null;
          if (vEn.ok) text = vEn.text;
          else if (vRu.ok) text = vRu.text;
          else {
            pending.push({ type: 'toast', key: 'toast.chat_blocked' });
            break;
          }
          // G172: World (default) vs Party channel
          const ch = cmd.ch === 'party' ? 'party' : 'world';
          state.chatLog.push({ from: state.nickname, text, t: Date.now(), ch });
          state.speechBubble = { text, from: state.nickname, until: Date.now() + 4000 };
          if (state.chatLog.length > 40) state.chatLog.shift();
          break;
        }
        case 'setNickname': {
          if (!validateNickname(cmd.name, 'en') && !validateNickname(cmd.name, 'ru')) {
            pending.push({ type: 'toast', key: 'toast.nick_bad' });
            break;
          }
          state.nickname = cmd.name;
          break;
        }
        case 'petCommand': {
          state.pet.task = cmd.act === 'feed' || cmd.act === 'walk' ? (cmd.act === 'walk' ? 'walk' : state.pet.task) : cmd.act === 'help' ? 'help' : cmd.act;
          if (cmd.act === 'feed') {
            if (!takeItem(state.inventory, 'meat', 1) && !takeItem(state.inventory, 'feed', 1)) {
              pending.push({ type: 'toast', key: 'toast.need' });
              break;
            }
            state.pet.hunger = Math.min(100, state.pet.hunger + 35);
            state.pet.mood = Math.min(100, state.pet.mood + 10);
            pending.push({ type: 'toast', key: 'toast.pet_feed' });
          } else if (cmd.act === 'walk') {
            state.pet.mood = Math.min(100, state.pet.mood + 15);
            pending.push({ type: 'toast', key: 'toast.pet_walk' });
          } else if (cmd.act === 'find') {
            const near = state.resources.find((r) => r.hp > 0 && Math.hypot(r.x - state.player.position.x, r.z - state.player.position.z) < 40);
            if (near) {
              state.pet.x = near.x;
              state.pet.z = near.z;
              state.nearResourceId = near.id;
              pending.push({ type: 'toast', key: 'toast.pet_find' });
            }
          } else if (cmd.act === 'help') {
            state.companion.helping = true;
            pending.push({ type: 'toast', key: 'toast.pet_help' });
          }
          break;
        }
        case 'helperSend':
          state.coop.helperInbox.push({ kind: cmd.kind, payload: cmd.payload.slice(0, 80), t: Date.now() });
          if (cmd.kind === 'gift') {
            const row = state.coop.sharedStorage.find((i) => i.id === 'fiber');
            if (row) row.qty += 2;
            else state.coop.sharedStorage.push({ id: 'fiber', qty: 2 });
          }
          pending.push({ type: 'toast', key: 'toast.helper_sent' });
          break;
        case 'coopSeat':
          state.coop.seat = cmd.seat;
          if (cmd.seat === 'child') state.parental.profile = 'child';
          break;
        case 'setA11y': {
          if (cmd.key === 'textScale' && typeof cmd.value === 'number')
            state.a11y.textScale = Math.max(0.85, Math.min(1.4, cmd.value));
          else if (cmd.key !== 'textScale' && typeof cmd.value === 'boolean') state.a11y[cmd.key] = cmd.value;
          break;
        }
        case 'setAudio':
          state.audio.master = Math.max(0, Math.min(1, cmd.master));
          state.audio.muted = cmd.muted;
          break;
        case 'setBatterySaver':
          state.batterySaver = cmd.on;
          if (cmd.on && (state.quality === 'high' || state.quality === 'ultra')) state.quality = 'medium';
          break;
        case 'scienceUnlock': {
          if (state.scienceUnlocked.includes(cmd.nodeId)) break;
          state.scienceUnlocked.push(cmd.nodeId);
          pending.push({ type: 'toast', key: 'toast.science' });
          break;
        }
        case 'villageSelect':
          state.selectedVillageId = cmd.id;
          if (cmd.id) state.panel = 'village';
          break;
        case 'villageTrade': {
          const key = cmd.key as keyof typeof STOCK_ITEM;
          const item = STOCK_ITEM[key];
          if (!item) break;
          const cartHere = cartNearPlayer();
          const caravan = cartHere?.hitchedHorseId ? CARAVAN_BONUS : 0;
          marketVillageTrade(
            state,
            marketEnv(),
            cmd,
            {
              give: (_k, n) => giveTrade(state, state.inventory, item, n, cmd.villageId), // ==== ITEMS ==== I-H2 bought tools are instances, I-H14 village mark
              take: (_k, n) => {
                const inBag = tradeQty(state.inventory, item); // ==== ITEMS ==== W2-07 s3: like-new tools count
                const inCart = cartHere?.cargo?.[item] ?? 0;
                if (inBag + inCart < n) return false;
                const fromBag = Math.min(inBag, n);
                if (fromBag > 0) takeTrade(state.inventory, item, fromBag, state.market); // ==== ITEMS ==== W2-07 s3
                if (n > fromBag) takeFromCart(cartHere!, item, n - fromBag);
                return true;
              },
            },
            caravan,
          );
          break;
        }
        case 'packBuy':
          packBuy(state, marketEnv(), cmd);
          break;
        case 'packDeliver':
          packDeliver(state, marketEnv(), cmd);
          break;
        case 'packCancel': // ==== GROK ==== G138 abandon haul
          packCancel(state, marketEnv(), cmd);
          break;
        case 'packSteal':
          packSteal(state, marketEnv(), cmd);
          break;
        case 'exchangeOpen':
          exchangeOpen(state, marketEnv(), cmd);
          break;
        case 'exchangeOffer':
          exchangeOffer(state, marketEnv(), cmd);
          break;
        case 'exchangeConfirm':
          exchangeConfirm(state, marketEnv(), cmd);
          break;
        case 'exchangeCancel':
          exchangeCancel(state, marketEnv(), cmd);
          break;
        case 'familyPut':
          familyMove(state, marketEnv(), 'put', cmd);
          break;
        case 'familyTake':
          familyMove(state, marketEnv(), 'take', cmd);
          break;
        case 'parcelSend':
          parcelSend(state, marketEnv(), cmd);
          break;
        case 'parcelClaim':
          parcelClaim(state, marketEnv(), cmd);
          break;
        case 'villageDeliver':
        case 'villageGift': {
          const v = state.villages.find((x) => x.id === cmd.villageId);
          if (!v) break;
          const key = cmd.key as StockKey;
          const itemMap: Partial<Record<StockKey, ItemId>> = {
            wood: 'wood',
            stone: 'stone',
            fiber: 'fiber',
            food: 'meat',
            hide: 'hide',
            goods: 'scrap',
          };
          const item = itemMap[key];
          if (!item || !takeItem(state.inventory, item, cmd.amount)) {
            pending.push({ type: 'toast', key: 'toast.need' });
            break;
          }
          if (cmd.type === 'villageDeliver' && v.project) {
            deliverToProject(v, { [key]: cmd.amount }, 1 + skillEffects(state).project);
            pending.push({ type: 'toast', key: 'toast.village_deliver' });
          } else {
            v.stock[key] += cmd.amount;
            v.relations.player = Math.min(100, (v.relations.player ?? 0) + 4);
            pending.push({ type: 'toast', key: 'toast.village_gift' });
          }
          break;
        }
        case 'villageHelpRaid': {
          const raid = state.raids.find((r) => r.id === cmd.raidId);
          if (!raid) break;
          if (cmd.side === 'peace') {
            raid.phase = 'retreat';
            const a = state.villages.find((v) => v.id === raid.fromId);
            const b = state.villages.find((v) => v.id === raid.toId);
            if (a && b) {
              a.relations[b.id] = Math.min(100, (a.relations[b.id] ?? 0) + 15);
              b.relations[a.id] = Math.min(100, (b.relations[a.id] ?? 0) + 15);
              a.relations.player = Math.min(100, (a.relations.player ?? 0) + 5);
              b.relations.player = Math.min(100, (b.relations.player ?? 0) + 5);
            }
            pending.push({ type: 'toast', key: 'toast.village_peace' });
          } else if (cmd.side === 'defend') {
            raid.strength = Math.max(1, raid.strength - 3);
            const b = state.villages.find((v) => v.id === raid.toId);
            if (b) b.relations.player = Math.min(100, (b.relations.player ?? 0) + 8);
          } else {
            raid.strength += 3;
            const a = state.villages.find((v) => v.id === raid.fromId);
            if (a) a.relations.player = Math.min(100, (a.relations.player ?? 0) + 6);
          }
          break;
        }
        case 'toggleWard':
          if (!state.ward.on) {
            if (!takeItem(state.inventory, 'scrap', 2)) {
              pending.push({ type: 'toast', key: 'toast.need' });
              break;
            }
            state.ward.on = true;
            pending.push({ type: 'toast', key: 'toast.ward_on' });
          } else {
            state.ward.on = false;
          }
          break;
        case 'dialogOpen': {
          const n = state.npcs.find((x) => x.id === cmd.npcId);
          if (!n) break;
          state.focusNativeId = n.id;
          state.nearNativeId = n.id;
          state.dialog = openDialog(state, n);
          state.panel = 'dialog';
          // Face player and pause job
          n.tx = n.x;
          n.tz = n.z;
          n.yaw = Math.atan2(state.player.position.x - n.x, state.player.position.z - n.z);
          n.anim = 'idle';
          n.jobT = Math.max(n.jobT, 999);
          if (n.role === 'child' || n.profession === 'child') {
            pending.push({ type: 'toast', key: 'toast.dialog_child' });
            state.dialog = null;
            state.panel = null;
            // Child waves and flees
            n.tx = n.homeX + (rng.next() - 0.5) * 8;
            n.tz = n.homeZ + (rng.next() - 0.5) * 8;
            n.anim = 'walk';
          }
          break;
        }
        case 'dialogClose':
          if (state.dialog) {
            const n = state.npcs.find((x) => x.id === state.dialog!.npcId);
            if (n) {
              n.jobT = 0;
              n.taskKind = 'idle';
            }
          }
          state.dialog = null;
          if (state.panel === 'dialog') state.panel = null;
          break;
        case 'dialogTab': {
          if (!state.dialog) break;
          const n = state.npcs.find((x) => x.id === state.dialog!.npcId);
          if (!n) break;
          if ((cmd.tab === 'peace' || cmd.tab === 'war') && !isElder(n)) {
            state.dialog.tab = 'root';
            state.dialog.lineKey = 'elderOnly';
            pending.push({ type: 'toast', key: 'toast.dialog_elder' });
            break;
          }
          if (cmd.tab === 'closed') {
            const dn = state.npcs.find((x) => x.id === state.dialog!.npcId);
            if (dn) {
              dn.jobT = 0;
              dn.taskKind = 'idle';
            }
            state.dialog = null;
            state.focusNativeId = null;
            if (state.panel === 'dialog') state.panel = null;
            break;
          }
          state.dialog.tab = cmd.tab;
          if (cmd.tab === 'trade') state.dialog.lineKey = 'trade';
          else if (cmd.tab === 'hire') state.dialog.lineKey = 'hire';
          else if (cmd.tab === 'war') state.dialog.lineKey = 'war';
          else if (cmd.tab === 'peace') state.dialog.lineKey = 'peace';
          else if (cmd.tab === 'info') state.dialog.lineKey = 'greet';
          else if (cmd.tab === 'gift') state.dialog.lineKey = 'greet';
          else if (cmd.tab === 'quests') state.dialog.lineKey = 'greet';
          else state.dialog.lineKey = 'greet';
          break;
        }
        case 'dialogGift': {
          if (!state.dialog) break;
          const n = state.npcs.find((x) => x.id === state.dialog!.npcId);
          if (!n) break;
          const res = applyGift(state, n, cmd.itemId);
          pending.push({
            type: 'toast',
            key: res.ok ? 'toast.native_gift' : 'toast.need',
            args: res.ok ? { delta: res.delta } : undefined,
          });
          break;
        }
        case 'dialogTradeSet': {
          if (!state.dialog) break;
          const bag = state.dialog.offer[cmd.side === 'give' ? 'give' : 'take'];
          if (cmd.qty <= 0) delete bag[cmd.itemId];
          else bag[cmd.itemId] = cmd.qty;
          break;
        }
        case 'earthwork': runEarthwork(state, terrainBase, terrainLive, cmd, pending); break; // ==== WORLD ==== T-36 WE10c
        case 'earthRestore': runEarthRestore(state, terrainLive, cmd, pending); break; // ==== WORLD ==== W16
        case 'dialogTradeConfirm': {
          if (!state.dialog) break;
          const v = state.villages.find((x) => x.id === state.dialog!.villageId);
          if (!v) break;
          const rel = relationOf(state, v.id);
          if (v.atWar) {
            pending.push({ type: 'toast', key: 'toast.dialog_war_block' });
            break;
          }
          const check = applyTrade(v, state.inventory, state.dialog.offer, rel);
          if (!check.ok) {
            pending.push({ type: 'toast', key: check.reason && check.reason !== 'need' ? `toast.barter_${check.reason}` : 'toast.need' }); // ==== WORLD ==== G47: why, as the barter window says
            break;
          }
          executeTrade(
            v,
            (id, q) => takeItem(state.inventory, id as ItemId, q),
            (id, q) => addItem(state.inventory, id as ItemId, q),
            state.dialog.offer,
          );
          setRelation(state, v.id, rel + 2);
          state.dialog.offer = { give: {}, take: {} };
          pending.push({ type: 'toast', key: 'toast.native_trade' });
          break;
        }
        case 'dialogHireConfirm': {
          if (!state.dialog) break;
          const n = state.npcs.find((x) => x.id === state.dialog!.npcId);
          const v = state.villages.find((x) => x.id === state.dialog!.villageId);
          if (!n || !v) break;
          if (n.role === 'child' || n.role === 'elder' || n.profession === 'child' || n.profession === 'elder') {
            pending.push({ type: 'toast', key: 'toast.native_no_hire' });
            break;
          }
          const cost = hireCostFor(v);
          const payId = cost.key === 'food' ? 'meat' : cost.key === 'tools' ? 'scrap' : cost.key;
          if (!takeItem(state.inventory, payId as ItemId, cost.amount)) {
            // try stock key directly
            if (!takeItem(state.inventory, cost.key as ItemId, cost.amount)) {
              pending.push({ type: 'toast', key: 'toast.need' });
              break;
            }
          }
          if (cost.key in v.stock) v.stock[cost.key] += cost.amount;
          else v.stock.goods += Math.ceil(cost.amount / 2);
          n.hiredT = cost.days * 120; // game-day seconds
          n.mood = 'hire';
          n.hostile = false;
          n.job = 'social';
          setRelation(state, v.id, relationOf(state, v.id) + 8);
          pending.push({ type: 'toast', key: 'toast.native_hire' });
          break;
        }
        case 'dialogPeace': {
          if (!state.dialog) break;
          const n = state.npcs.find((x) => x.id === state.dialog!.npcId);
          if (!n || !isElder(n)) {
            pending.push({ type: 'toast', key: 'toast.dialog_elder' });
            break;
          }
          const res = applyPeace(state, state.dialog.villageId);
          pending.push({ type: 'toast', key: res.ok ? 'toast.dialog_peace' : 'toast.dialog_peace_fail' });
          break;
        }
        case 'dialogAlly': {
          if (!state.dialog) break;
          const n = state.npcs.find((x) => x.id === state.dialog!.npcId);
          if (!n || !isElder(n)) {
            pending.push({ type: 'toast', key: 'toast.dialog_elder' });
            break;
          }
          const res = applyAlliance(state, state.dialog.villageId);
          pending.push({ type: 'toast', key: res.ok ? 'toast.dialog_ally' : 'toast.dialog_ally_fail' });
          break;
        }
        case 'dialogWar': {
          if (!state.dialog) break;
          const n = state.npcs.find((x) => x.id === state.dialog!.npcId);
          if (!n || !isElder(n)) {
            pending.push({ type: 'toast', key: 'toast.dialog_elder' });
            break;
          }
          declareWar(state, state.dialog.villageId);
          pending.push({ type: 'toast', key: 'toast.dialog_war' });
          break;
        }
        case 'dialogQuestAccept': {
          if (!state.dialog) break;
          const q = acceptQuest(state, state.dialog.villageId);
          pending.push({ type: 'toast', key: q.ok ? 'toast.dialog_quest' : 'toast.dialog_no_quest' });
          break;
        }
        case 'dialogQuestTurnIn': {
          const ok = turnInQuest(state).ok;
          pending.push({ type: 'toast', key: ok ? 'toast.dialog_quest_done' : 'toast.need' });
          break;
        }
        case 'nativeAct': {
          const n = state.npcs.find((x) => x.id === state.nearNativeId || x.id === state.focusNativeId);
          if (!n) break;
          if (cmd.act === 'talk') {
            state.focusNativeId = n.id;
            state.nearNativeId = n.id;
            state.dialog = openDialog(state, n);
            state.panel = 'dialog';
            n.tx = n.x;
            n.tz = n.z;
            n.yaw = Math.atan2(state.player.position.x - n.x, state.player.position.z - n.z);
            n.anim = 'idle';
            n.jobT = Math.max(n.jobT, 999);
            if (n.role === 'child' || n.profession === 'child') {
              pending.push({ type: 'toast', key: 'toast.dialog_child' });
              state.dialog = null;
              state.panel = null;
              n.tx = n.homeX + (rng.next() - 0.5) * 8;
              n.tz = n.homeZ + (rng.next() - 0.5) * 8;
              n.anim = 'walk';
            }
            break;
          }
          if (cmd.act === 'fight') {
            if (!raidAllowed(state)) { gentleNativeSwing(state, n, pending); break; } // ==== COMBAT ==== S-99d50b1 harm only in Hardcore
            hitNative(n, playerMeleeDamage());
            break;
          }
          if (cmd.act === 'raid') {
            // Smash-and-grab: steal goods, enrage the village
            if (!raidAllowed(state)) { pending.push({ type: 'toast', key: RAID_REFUSED_KEY }); break; } // ==== COMBAT ==== S-1e31130 Hardcore only
            n.hostile = true;
            n.mood = 'raid';
            angerVillage(n.villageId);
            lootNative(n);
            gainXp(6);
            state.vitals.stamina = Math.max(0, state.vitals.stamina - BALANCE.stamina.heavy);
            // Chance the target fights back immediately
            if (n.role !== 'child') {
              state.vitals.hp = Math.max(1, state.vitals.hp - (8 + Math.floor(rng.next() * 10)));
              n.anim = 'fight';
              n.tx = state.player.position.x;
              n.tz = state.player.position.z;
            }
            // Loot a nearby native crate/build if any
            const crate = state.builds.find(
              (b) => b.native && (b.id === 'crate' || b.id === 'workbench') && Math.hypot(b.x - n.x, b.z - n.z) < 10,
            );
            if (crate) {
              addItem(state.inventory, 'scrap', 1);
              addItem(state.inventory, 'wood', 2);
              breakRaidedCrate(state, crate, heightAt); // ==== COMBAT ==== S-1e31130 its contents spill, never vanish
              const bi = state.builds.indexOf(crate);
              if (bi >= 0) state.builds.splice(bi, 1);
            }
            pending.push({ type: 'toast', key: 'toast.native_raid' });
            state.player.anim = 'swing_axe';
            break;
          }
          if (n.hostile) {
            pending.push({ type: 'toast', key: 'toast.native_hostile' });
            break;
          }
          if (cmd.act === 'trade') {
            // Wood/scrap for hides & fiber — traders give better deals
            const payWood = n.role === 'trader' ? 1 : 2;
            const payScrap = n.role === 'trader' ? 0 : 0;
            if (!takeItem(state.inventory, 'wood', payWood)) {
              pending.push({ type: 'toast', key: 'toast.native_need_wood' });
              break;
            }
            if (payScrap && !takeItem(state.inventory, 'scrap', payScrap)) {
              addItem(state.inventory, 'wood', payWood); // refund
              pending.push({ type: 'toast', key: 'toast.need' });
              break;
            }
            addItem(state.inventory, 'fiber', n.role === 'trader' ? 4 : 2);
            addItem(state.inventory, 'hide', n.role === 'hunter' ? 2 : 1);
            if (n.role === 'trader') addItem(state.inventory, 'meat', 1);
            if (n.role === 'rancher') addItem(state.inventory, 'seed_fiber', 2);
            n.mood = 'trade';
            n.cool = Math.max(n.cool, 3);
            pending.push({ type: 'toast', key: 'toast.native_trade' });
          } else if (cmd.act === 'hire') {
            if (n.role === 'child' || n.role === 'elder') {
              pending.push({ type: 'toast', key: 'toast.native_no_hire' });
              break;
            }
            if (!takeItem(state.inventory, 'scrap', 1) && !takeItem(state.inventory, 'meat', 1)) {
              pending.push({ type: 'toast', key: 'toast.need' });
              break;
            }
            n.mood = 'hire';
            n.hostile = false;
            n.hiredT = 75;
            n.job = 'social';
            n.jobT = 75;
            {
              const f = forwardOf(state.player.yaw);
              n.tx = state.player.position.x + f.x * 2.2;
              n.tz = state.player.position.z + f.z * 2.2;
            }
            pending.push({ type: 'toast', key: 'toast.native_hire' });
          } else if (cmd.act === 'gift') {
            if (!takeItem(state.inventory, 'meat', 1) && !takeItem(state.inventory, 'fiber', 2)) {
              pending.push({ type: 'toast', key: 'toast.need' });
              break;
            }
            n.mood = 'care';
            n.hostile = false;
            // Gifts can calm a wary village a bit
            for (const o of state.npcs) {
              if (o.villageId === n.villageId && o.mood === 'raid' && rng.next() < 0.4) o.mood = 'idle';
            }
            pending.push({ type: 'toast', key: 'toast.native_gift' });
          } else {
            n.mood = 'care';
            pending.push({ type: 'toast', key: 'toast.native_care' });
          }
          break;
        }
      }
      return true;
    },
    tick(dt) {
      applyCompanionFeature(state.companions?.jacqueline); // ==== LEAD ==== owner 2026-12-07: companion off for now
      tickScoped(dt, 'all');
      for (const m of Object.values(state.players)) {
        if (m.id !== state.activeId && m.online) withPlayer(m.id, () => tickScoped(dt, 'player'));
      }
    },
    worldTick(dt) {
      tickScoped(dt, 'world');
    },
    playerTick(dt) {
      tickScoped(dt, 'player');
    },
    step() {
      api.tick(TICK_DT);
    },
    addPlayer(id, o) {
      if (!id || state.players[id]) return false;
      if (o.profile === 'child' && !!state.parental.hardcoreUnlocked && !state.familyMode) return false;
      const n = Object.keys(state.players).length;
      state.players[id] = { id, profile: o.profile, char: o.char, online: true, host: false };
      state.slices[id] = freshSlice(o.char, n);
      state.slices[id]!.player.position.y = heightAt(state.slices[id]!.player.position.x, state.slices[id]!.player.position.z) + 1;
      grantStartCapital(state); // ==== LEAD ==== starting capital: the new member's own purse
      faceClearView(state, state.slices[id]!.player, worldV); // ==== WORLD ==== W32 S-883adec: a v2 guest's camera does not start behind a camp tree
      return true;
    },
    removePlayer(id) {
      const m = state.players[id];
      if (!m || m.host) return false;
      if (state.activeId === id) return false;
      delete state.players[id];
      delete state.slices[id];
      return true;
    },
    setOnline(id, online) {
      const m = state.players[id];
      if (!m) return false;
      m.online = online;
      if (!online) {
        const run = () => {
          moveX = 0;
          moveZ = 0;
          wantJump = false;
          walkDriven = false;
          state.walkTarget = null;
          state.player.sprinting = false;
          state.player.velocity.x = 0;
          state.player.velocity.z = 0;
          state.player.anim = 'idle';
        };
        withPlayer(id, run);
      }
      return true;
    },
    damagePlayer(id, amount) {
      const m = state.players[id];
      if (!m || !m.online || amount <= 0) return false;
      return withPlayer(id, () => {
        const v = state.vitals;
        const safe = state.familyMode || m.profile === 'child';
        v.hp = Math.max(safe ? 1 : 0, v.hp - amount);
        return true;
      });
    },
    playerView(id) {
      if (id === state.activeId) return captureSlice();
      return state.slices[id] ?? null;
    },
    serialize() {
      return JSON.stringify(jsonState());
    },
    deserialize(data) {
      let parsed: { state: GameState; weatherT: number; uid: number; discTimer: number; villageSeqs: VillageSeqs; rng: number; villageRng: number };
      try {
        parsed = JSON.parse(data);
      } catch {
        return false;
      }
      if (!parsed?.state?.players) return false;
      // ==== WORLD begin ==== T-36 W7: a room snapshot only restores into a game of its own world version
      if (!snapshotFitsWorld(parsed, worldV)) return false;
      // ==== WORLD end ====
      const target = state as unknown as Record<string, unknown>;
      for (const k of Object.keys(target)) delete target[k];
      Object.assign(target, parsed.state);
      terrainLive.load(worldV === 2 ? state.terrainDelta : null); // ==== WORLD ==== T-36 WE10b: room snapshot ground
      ensureStory(state, computeStorySites(camp, lake, heightAt, waterLevel));
      ensureQuests(state);
      markVillageLandmarks(state.villages);
      migrateBuilds(state);
      normalizeAllExperience(state); // ==== ITEMS ==== PROGRESSION-2 legacy fractional progress (room restore)
      sliceWorn(state); // ==== ITEMS ==== I2 old rooms: every member gets own worn-gear fields
      grantStartCapital(state); // ==== LEAD ==== starting capital once for rooms made before it existed
      state.labor.lastWallMs = Date.now();
      for (const sl of Object.values(state.slices)) sl.labor.lastWallMs = Date.now();
      weatherT = parsed.weatherT;
      uid = parsed.uid;
      discTimer = parsed.discTimer;
      villageSeqs = parsed.villageSeqs;
      rng.setState(parsed.rng);
      villageRng.setState(parsed.villageRng);
      moveX = 0;
      moveZ = 0;
      wantJump = false;
      walkDriven = false;
      return true;
    },
    markSnapshot() {
      snapshots.set(state.tickNo, jsonState());
      for (const k of [...snapshots.keys()]) if (k < state.tickNo - 200) snapshots.delete(k);
      return state.tickNo;
    },
    diffSince(tick) {
      const cur = jsonState();
      const base = snapshots.get(tick);
      if (!base) return { from: tick, to: state.tickNo, full: true, state: cur };
      const d = diffJson(base, cur);
      return { from: tick, to: state.tickNo, full: false, set: d.set, del: d.del };
    },
    stateHash() {
      return hashJson(jsonState());
    },
    drainEvents() {
      questScan = 0;
      return pending.splice(0, pending.length);
    },
    fastForward(days: number) {
      fastForwardDays(
        state,
        days,
        {
          heightAt,
          rng: villageRng,
          familyMode: state.familyMode,
          hardcore: !!state.parental.hardcoreUnlocked && !state.familyMode,
          playerPos: state.player.position,
          simTime: state.simTime,
          toast: (key, args) => pending.push({ type: 'toast', key, args }),
          wet: villagerWetAt, // ==== WORLD ==== T-36 villagers keep dry feet (v2)
        },
        villageSeqs,
      );
    },
    villageHash() {
      return hashVillages(state);
    },
    catchUp(offlineSec: number) {
      const sim = Math.min(AWAY_CAP_SEC, Math.max(0, offlineSec));
      const count: Record<string, number> = {};
      const stock0 = sumVillageStock(state.villages);
      const pop0 = state.villages.reduce((n, v) => n + v.population.length, 0);
      catchUpVillages(
        state,
        offlineSec,
        {
          heightAt,
          rng: villageRng,
          familyMode: state.familyMode,
          hardcore: !!state.parental.hardcoreUnlocked && !state.familyMode,
          playerPos: state.player.position,
          simTime: state.simTime,
          toast: (key) => {
            count[key] = (count[key] ?? 0) + 1;
          },
        },
        villageSeqs,
      );
      let farmsReady = 0;
      for (const f of state.farms) {
        if (f.ready) continue;
        f.growT -= sim;
        if (f.growT <= 0) {
          f.ready = true;
          farmsReady++;
        }
      }
      const stock1 = sumVillageStock(state.villages);
      return {
        awaySec: Math.round(offlineSec),
        simSec: Math.round(sim),
        farmsReady,
        farmsTotal: state.farms.length,
        laborGain: 0,
        built: count['toast.village_built'] ?? 0,
        tiers: count['toast.village_tier'] ?? 0,
        caravans: count['toast.village_caravan'] ?? 0,
        raids: count['toast.village_raid'] ?? 0,
        repelled: count['toast.village_raid_repel'] ?? 0,
        wars: count['toast.village_war'] ?? 0,
        popDelta: state.villages.reduce((n, v) => n + v.population.length, 0) - pop0,
        stock: {
          food: Math.round(stock1.food - stock0.food),
          wood: Math.round(stock1.wood - stock0.wood),
          stone: Math.round(stock1.stone - stock0.stone),
          coins: Math.round(stock1.coins - stock0.coins),
        },
      };
    },
  };

  state.player.position.y = heightAt(state.player.position.x, state.player.position.z) + 1;

  if (opts.save) {
    if (typeof opts.save === 'string') {
      const blob = deserializeSave(opts.save);
      if (blob) applySaveBlob(state, blob);
    } else if (typeof opts.save === 'object') {
      applySaveBlob(state, opts.save as Parameters<typeof applySaveBlob>[1]);
    }
    terrainLive.load(worldV === 2 ? state.terrainDelta : null); // ==== WORLD ==== T-36 WE10b
  }
  repairAccidentalJacquelineClaim(state, heightAt);

  return api;
}

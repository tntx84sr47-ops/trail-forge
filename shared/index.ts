export { goalMarkers } from './goals.ts';
export type { GoalMarker } from './goals.ts';
export { AWAY_CAP_SEC, AWAY_MIN_SEC, awayEmpty } from './away.ts';
export type { AwayReport } from './away.ts';
export { SKILL_BRANCHES, SKILL_MAX_RANK, skillEffects, skillPointsFree, ranksOf, spentPoints } from './skills.ts';
export type { SkillBranch, SkillRanks } from './skills.ts';
export { createGame } from './create-game.ts';
export {
  serializeState,
  deserializeSave,
  applySaveBlob,
  encodeSaveCode,
  decodeSaveCode,
  migrateSave,
  saveFilePayload,
  codeFromSaveText,
  SAVE_VERSION,
} from './save.ts';
export { createHeightContext, hash, fbm, noise2 } from './terrain.ts';
export { createRng } from './rng.ts';
export { addItem, takeItem, itemQty } from './inventory.ts';
export { forwardOf, rightOf, wishFromInput, offsetAlong } from './math.ts';
export {
  seedVillages,
  tickVillages,
  catchUpVillages,
  hashVillages,
  fastForwardDays,
  evaluateTier,
  deliverToProject,
  playerTrade,
  marketQuote,
  costForStage,
  totalCostToDone,
  DAY_SEC,
  STAGE_COST,
  TIER_REQ,
  BUILDING_META,
} from './villages/index.ts';
export type {
  VillageState,
  VillageStock,
  VillageBuilding,
  VillageTier,
  StockKey,
  CaravanState,
  RaidState,
  BuildStage,
  VillageBuildingType,
} from './villages/index.ts';
export {
  hintsFor,
  formatGoalLine,
  PROGRESSION_GOALS,
  GOAL_META,
  LOCAL_PLAYER_ID,
  defaultGoalId,
  resolveGoalId,
  goalSatisfied,
  nearStation,
  canAfford,
  recipeForGoal,
  nextPinnedGoal,
} from './hints.ts';
export type { CraftableHint, GoalHint, HintsResult, ProgressionGoalId } from './hints.ts';
export * from './types.ts';
export * from './building.ts';
export * from './trade-route.ts';
export * from './seasons.ts';
export * from './audio-plan.ts';
export * from './horse-aa.ts';
export * from './spawn-bed.ts';
export {
  validateChatMessage,
  validateNickname,
  listPhrases,
  listEmoji,
  listNicknames,
  defaultNickname,
  localizeNickname,
  phraseKey,
  phraseFromKey,
} from './chat.ts';

export {
  defaultParental,
  hashPin,
  verifyPin,
  needsPinFor,
  shouldRemindBreak,
  inQuietHours,
} from './parental.ts';
export type { ParentalState, ProfileKind } from './parental.ts';
export {
  defaultJacqueline,
  tickJacquelineAi,
  claimJacqueline,
  playAsJacqueline,
  parkJacquelineOffline,
  reactCaptureJoy,
  jacquelineOfflineSleep,
  jacquelinePresenceKind,
  jacquelineBodyProtected,
  applyJacquelineBodyDamage,
  assaultOfflineJacquelineBody,
} from './jacqueline.ts';
export type { JacquelineState, JacController, JacMode } from './jacqueline.ts';
export {
  VILLAGE_SPECS,
  PROFILE_MUL,
  WEAK_MUL,
  productionMul,
  unitPrice,
  sellableAmount,
  applyTrade,
  executeTrade,
  simulateVillageDays,
  craftLoopProfit,
  demandFor,
  specFor,
} from './economy.ts';
export type { VillageSpec, EconKey } from './economy.ts';
export {
  openDialog,
  pickLine,
  relationOf,
  setRelation,
  stanceOf,
  isElder,
  hireCostFor,
  applyGift,
  applyPeace,
  applyAlliance,
  declareWar,
  villageInfoText,
  acceptQuest,
  turnInQuest,
} from './dialog.ts';
export type { DialogState, DialogTab, DialogOffer } from './dialog.ts';
export {
  ITEMS,
  HOTBAR_TOOLS,
  RECIPES,
  BUILDABLES,
  ANIMALS,
  PLANTS,
  TOOL_FOR,
  DROP_FOR,
  TOAST_FOR,
  ANIM_FOR,
  FARM_CFG,
  ALBUM_CARDS,
} from './data.ts';
export type { ItemId, ItemDef, Recipe, BuildId, BuildMat, Buildable, ResourceKind } from './data.ts';
export * from './hero-look.ts';
export { BALANCE, levelStats, clampLevel } from './balance.ts';
export type { LevelStats } from './balance.ts';
export { signposts, nearestSignpost, discoveredPosts, updateDiscovery, SIGNPOST_USE_RADIUS, HORSE_BY_SECONDS, type Signpost } from './travel.ts';
export {
  TICK_HZ,
  TICK_DT,
  HOST_ONLY,
  validateForPlayer,
  applyStateDiff,
  diffJson,
  hashJson,
  jsonEqual,
} from './multi.ts';
export type { PlayerMeta, PlayerProfile, PlayerChar, StateDiff, Rejection, Json } from './multi.ts';
export {
  storyTargets,
  storyTargetNear,
  storyPin,
  ilClip,
  ilProgress,
  ilWorking,
  onlineHumans,
  MUSEUM_SLOTS,
  MINI_GAMES,
  COSTS as STORY_COSTS,
  IL_PERIOD,
  IL_WORK_SEC,
  CANON_SCENES,
  CANON_PAGES,
  castReady,
  castAdam,
  jacquelineCastOff,
} from './story.ts';
export type { CastQuest, StoryState, StoryTarget, StorySites, StoryStep } from './story.ts';
export { PROFILES, PROFILE_IDS, applyProfile } from './profiles.ts';
export type { ProfileId, ProfileDef } from './profiles.ts';
export {
  TRADE_KEYS,
  STOCK_ITEM,
  SPREAD,
  PACK_UNITS,
  PACK_LP,
  EXCHANGE_R,
  POSTAGE,
  initialMarket,
  ensureMarket,
  villageMarket,
  marketNear,
  marketRows,
  buyQuote,
  sellQuote,
  packRoutes,
  packPayout,
  packSpeedMul,
  exchangeOf,
  partnerOf,
  exchangeCandidates,
  canUseFamilyStore,
  parcelsFor,
} from './market.ts';
export type { MarketState, TradePack, Exchange, Offer, Parcel, PackRoute, QuoteRow, TradeKey, VillageMarket } from './market.ts';
export * from './rights.ts';
export * from './container.ts';
export * from './blueprints.ts';
export { BOSS_DEFS, BOSS_IDS, spawnBoss, hurtBoss, hitBossAt, tickBosses, bossesOf } from './combat/bosses.ts';
export type { BossState, BossDef } from './combat/bosses.ts';
export {
  APPEARANCE_VERSION,
  APPEARANCE_KEYS,
  APPEARANCE_LIMITS,
  BODY_KINDS,
  BODY_SCALE,
  PALETTES,
  PART_NAMES,
  STARTER_HATS,
  bodyKind,
  decodeAppearance,
  defaultAppearance,
  encodeAppearance,
  randomAppearance,
  sanitizeAppearance,
  toHeroLook,
} from './appearance.ts';
export type { Appearance, AppearanceKey, BodyKind } from './appearance.ts';

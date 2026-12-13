import type { ItemId } from './data.ts';
import type { BuildId, BuildMat } from './data.ts';
import type { PlayerMeta, StateDiff } from './multi.ts';

export type MapId = 'moontrail' | 'florida';
export type CameraMode = 'third' | 'first';
export type CharId = 'hero' | 'jacqueline';

export type GameCommand =
  | { type: 'move'; x: number; z: number; sprint?: boolean }
  | { type: 'look'; yaw: number; pitch: number }
  | { type: 'jump' }
  | { type: 'crouch'; on: boolean }
  | { type: 'action' }
  | { type: 'stopWork' }
  | { type: 'equip'; itemId: ItemId }
  | { type: 'unequip'; slot: GearSlot }
  | { type: 'repair'; slot?: GearSlot; itemId?: ItemId; index?: number } // ==== ITEMS begin ====
  | import('./repair.ts').ItemsCommand // ==== ITEMS end ====
  | { type: 'useItem'; itemId: ItemId }
  | { type: 'upgradeTool'; tool: ItemId }
  | { type: 'setCharacter'; id: CharId }
  | { type: 'setCameraMode'; mode: CameraMode }
  | { type: 'hotbar'; slot: number }
  | { type: 'setHotbarItem'; slot: number; itemId: ItemId | null }
  | import('./loadout.ts').LoadoutCommand // ==== LEAD ==== loadout
  | import('./coin-gift.ts').CoinGiftCmd // ==== LEAD ==== S-e8a914e
  | import('./family-goal.ts').FamilyGoalCmd // ==== LEAD ==== S-7480564
  | { type: 'aim'; on: boolean }
  | { type: 'fire' }
  | { type: 'craft'; recipeId: string }
  | { type: 'setCraftGoal'; goalId: string | null }
  | { type: 'cycleCraftGoal' }
  | { type: 'buildSelect'; id: BuildId | null }
  | { type: 'buildRotate' }
  | { type: 'buildPlace' }
  | { type: 'buildCancel' }
  /** G148: pin the ghost to a ground point (finger drag / tap) — Rust-like aim. */
  | { type: 'buildGhost'; x: number; z: number }
  | { type: 'buildRepair'; uid: string }
  | { type: 'buildUpgrade'; uid: string; mat: BuildMat }
  | { type: 'buildDemolish'; uid: string }
  | { type: 'buildLock'; uid: string; on: boolean }
  | { type: 'buildToggle'; uid: string }
  | { type: 'payUpkeep' }
  | { type: 'setMat'; mat: BuildMat }
  | { type: 'mount' }
  | { type: 'dismount' }
  | { type: 'rideGear'; gear: 'stop' | 'walk' | 'trot' | 'canter' | 'gallop' } // ==== GROK ==== ride pace
  | { type: 'openPanel'; panel: PanelId | null }
  | { type: 'travel'; to: string }
  | { type: 'setChildMode'; on: boolean }
  | { type: 'spendSkill'; branch: 'builder' | 'tracker' | 'trader' | 'farmer' }
  | { type: 'resetSkills' }
  | { type: 'walkTo'; x: number; z: number }
  | { type: 'serverJacqueline'; online: boolean; x?: number; y?: number; z?: number; yaw?: number }
  | { type: 'callHorse' }
  /** G150 ArcheAge: Follow / Stay while the horse is on foot. */
  | { type: 'horseMode'; mode: 'follow' | 'stay' }
  /** G150 ArcheAge: Dash +50% speed for a few seconds while mounted. */
  | { type: 'horseDash' }
  /** HORSE-2 stage 4b: a bond move (brake / drift / rear / piaffe) while riding. */ // ==== LEAD ====
  | { type: 'horseMove'; move: 'skid' | 'drift' | 'rear' | 'piaffe' } // ==== LEAD ====
  /** G150 ArcheAge: dismiss / unsummon the tamed horse. */
  | { type: 'horseDismiss' }
  /** G153: claim nearest bed/tent as Rust-like sleeping bag (respawn). */
  | { type: 'claimSpawn' }
  | { type: 'setQuality'; q: Quality }
  | { type: 'setHeroLook'; look: Partial<import('./hero-look.ts').HeroLook> }
  | { type: 'setFamily'; on: boolean }
  | { type: 'newGame'; mapId: MapId; character: CharId; companion?: boolean }
  | { type: 'setCompanion'; present: boolean } // ==== LEAD ==== J1: bring Jacqueline in or send her home (record kept)
  | { type: 'exportSave' }
  | { type: 'importSave'; code: string; silent?: boolean }
  | { type: 'toggleWard' }
  | { type: 'nativeAct'; act: 'trade' | 'hire' | 'gift' | 'care' | 'fight' | 'raid' | 'talk' }
  | { type: 'dialogOpen'; npcId: string }
  | { type: 'dialogClose' }
  | { type: 'dialogTab'; tab: import('./dialog.ts').DialogTab }
  | { type: 'dialogGift'; itemId: string }
  | { type: 'dialogTradeSet'; side: 'give' | 'take'; itemId: string; qty: number }
  | { type: 'dialogTradeConfirm' }
  | { type: 'dialogHireConfirm' }
  | { type: 'dialogPeace' }
  | { type: 'dialogAlly' }
  | { type: 'dialogWar' }
  | { type: 'dialogQuestAccept' }
  | { type: 'dialogQuestTurnIn' }
  | { type: 'craftQueue'; recipeId: string; qty?: number }
  | { type: 'craftFocus' } // ==== LEAD ==== CRAFT-2 stage 6: tap on a focus mark
  | { type: 'craftCancel'; index: number }
  | { type: 'setCraftMapGoal'; recipeId: string }
  | { type: 'toggleCarryAdam' }
  | { type: 'jacquelineOrder'; mode: 'follow' | 'wait' | 'guard' } // ==== COMBAT ==== K9 guard order
  | { type: 'claimJacqueline' }
  | { type: 'plantFarm' }
  | { type: 'snapAnimal' }
  | { type: 'cartLoad'; item: string; qty: number }
  | { type: 'cartUnload'; item: string; qty: number }
  | { type: 'sellToTrader'; item: string; qty: number }
  | { type: 'packTrade' }
  | { type: 'sellTrade' }
  | { type: 'drink' }
  | { type: 'eat' }
  | { type: 'hitchCart' }
  | { type: 'invMove'; from: number; to: number }
  | { type: 'setProfile'; profile: 'child' | 'adult' }
  | { type: 'storyAdvance' }
  | { type: 'npcHold'; id: string; seconds: number } // ==== STORY-SUBS L2 ====
  | { type: 'storySkip' }
  | { type: 'horseBagPut'; item: string; qty: number }
  | { type: 'horseBagTake'; item: string; qty: number }
  | { type: 'horseFeed'; item: string }
  | { type: 'storyChoice'; id: string }
  | { type: 'setControlProfile'; profile: import('./profiles.ts').ProfileId }
  | { type: 'storyMini'; id: string }
  | { type: 'containerPut'; uid: string; item: string; qty: number; txId?: string }
  | { type: 'containerTake'; uid: string; item: string; qty: number; txId?: string }
  | { type: 'buildKit'; id: string }
  | { type: 'buildAccess'; uid: string; access: 'personal' | 'family' | 'public' }
  | { type: 'questScene'; id: string }
  | { type: 'questSignal'; key: string; n?: number }
  | { type: 'setPin'; pin: string }
  | { type: 'unlockPin'; pin: string; action: 'hardcore' | 'settings' | 'purchase' | 'external' }
  | { type: 'setBreakMinutes'; minutes: number }
  | { type: 'setQuietHours'; start: number; end: number }
  | { type: 'ackBreak' }
  | { type: 'chatSend'; text: string; ch?: 'world' | 'party' }
  | { type: 'setNickname'; name: string }
  | { type: 'petCommand'; act: 'follow' | 'fetch' | 'find' | 'help' | 'feed' | 'walk' }
  | { type: 'helperSend'; kind: 'goal' | 'gift'; payload: string }
  | { type: 'coopSeat'; seat: 'parent' | 'child' }
  | { type: 'setA11y'; key: 'textScale' | 'contrast' | 'oneHand' | 'colorblind' | 'vibrate'; value: number | boolean }
  | { type: 'setAudio'; master: number; muted: boolean }
  | { type: 'setBatterySaver'; on: boolean }
  | { type: 'scienceUnlock'; nodeId: string }
  | {
      type: 'setControls';
      lookSense?: number;
      invertY?: boolean;
      btnScale?: number;
      opacity?: number;
      leftHand?: boolean;
      autoCam?: boolean;
      resetLayout?: boolean;
    }
  | { type: 'villageSelect'; id: string | null }
  | { type: 'villageTrade'; villageId: string; side: 'buy' | 'sell'; key: string; amount: number; txId?: string }
  | { type: 'packBuy'; villageId: string; key: string; to?: string; txId?: string }
  | { type: 'packDeliver'; txId?: string }
  | { type: 'packCancel'; txId?: string } // ==== GROK ==== G138 abandon haul
  | { type: 'packSteal'; from: string; txId?: string }
  | { type: 'exchangeOpen'; with: string; txId?: string }
  | { type: 'exchangeOffer'; id: string; items: Record<string, number>; coins: number }
  | { type: 'exchangeConfirm'; id: string; rev: number }
  | { type: 'exchangeCancel'; id: string }
  | { type: 'familyPut'; coins?: number; item?: string; qty?: number; txId?: string }
  | { type: 'familyTake'; coins?: number; item?: string; qty?: number; txId?: string }
  | { type: 'parcelSend'; villageId: string; to: string; item: string; qty: number; txId?: string }
  | { type: 'parcelClaim'; id: string; txId?: string }
  | { type: 'villageDeliver'; villageId: string; key: string; amount: number }
  | { type: 'villageGift'; villageId: string; key: string; amount: number }
  | { type: 'villageHelpRaid'; raidId: string; side: 'defend' | 'attack' | 'peace' }
  | { type: 'damage'; target: 'jacqueline'; amount: number }
  | { type: 'attack'; target: 'jacqueline' }
  // ==== COMBAT begin ====
  | { type: 'strike' }
  | { type: 'squireGive'; to: string; itemId: string; qty?: number; uid?: string } // SQ2 the child hands ammo / food / a tool to the grown-up
  // ==== COMBAT end ====
  | import('./earthworks-bill.ts').EarthCommand // ==== WORLD ==== T-36 WE10c (ITEMS bill, v2 only)
  | import('./world/earthworks-hook.ts').EarthRestoreCommand // ==== WORLD ==== W16 restore ground (adults, free, no refund)
  | import('./world/stables.ts').StableCommand // ==== WORLD ==== WQ3 H1c stable panel
  | import('./world/horse-breed.ts').BreedCommand // ==== WORLD ==== WQ3 H3 breeding
  | import('./world/horse-market.ts').HorseMarketCommand // ==== WORLD ==== WQ3 H4a horse market
  | import('./world/horse-lead.ts').HorseLeadCommand // ==== WORLD ==== WQ3 H5a
  | import('./world/horse-care.ts').HorseCareCommand // ==== WORLD ==== WQ3 H6a
  | import('./world/horse-retire.ts').HorseRetireCommand // ==== WORLD ==== WQ3 H6b
  | import('./world/horse-hitch.ts').HorseHitchCommand // ==== WORLD ==== WQ3 H7
  | import('./world/roadside.ts').RoadsideCommand // ==== WORLD ==== WQ4 A2
  | import('./world/travellers.ts').TravellerCommand // ==== WORLD ==== WQ4 A6
  | import('./world/cart-tow.ts').CartTowCommand // ==== WORLD ==== WQ3 H8
  | import('./world/region-packs.ts').RegionFindCommand // ==== WORLD ==== T-33 T33a
  | import('./world/boats.ts').BoatCommand // ==== WORLD ==== WQ3 B1
  ;

export type PanelId =
  | 'inventory'
  | 'craft'
  | 'blueprints'
  | 'build'
  | 'journal'
  | 'album'
  | 'pause'
  | 'menu'
  | 'report'
  | 'whatsnew'
  | 'chat'
  | 'parental'
  | 'photo'
  | 'science'
  | 'controls'
  | 'minigames'
  | 'village'
  | 'craftmap'
  | 'travel'
  | 'away'
  | 'skills'
  | 'together'
  | 'minigames'
  | 'cart'
  | 'market'
  | 'exchange'
  | 'hero'
  | 'dialog';
export type Quality = 'low' | 'medium' | 'high' | 'ultra';

/** Events carry an optional owner (`pid`) so a multi-player server can route toasts to the right member. */
export type GameEvent = GameEventBase & { pid?: string };
type GameEventBase =
  | { type: 'land'; soft: boolean }
  | { type: 'splash' }
  | { type: 'interact'; targetId: string }
  | { type: 'toast'; key: string; args?: Record<string, string | number> }
  | { type: 'capture'; animalId: string; zone: string; distance: number; score: number }
  | { type: 'chop'; x: number; z: number }
  | { type: 'build'; id: string }
  | { type: 'fx'; name: string; x: number; y: number; z: number }
  | { type: 'sound'; name: string }
  | { type: 'gatherHit'; kind: string; item: string; qty: number; x: number; y: number; z: number; felled: boolean }
  | { type: 'craft'; item: string; icon?: string; qty?: number; x?: number; y?: number; z?: number }
  /** One hammer/knife stroke while the craft queue runs (sparks + sound). */
  | { type: 'craftHit'; x: number; y: number; z: number; station: string }
  /** O1: story beats for the client (lantern lit, bridge built, station done, Il freed, fawn seen, row/cast). */
  | { type: 'story'; name: string; x: number; z: number }
  /** B1 stage 2: boss beats (spawn, telegraph with its shape, attack, hit, stagger, phase, tire, rest, calmed, defeated). */
  | {
      type: 'boss';
      name: string;
      uid: string;
      boss: string;
      x: number;
      z: number;
      yaw: number;
      phase?: number;
      attack?: string;
      shape?: 'circle' | 'cone' | 'strip';
      radius?: number;
      length?: number;
      angle?: number;
      dur?: number;
      how?: string;
      sec?: number; best?: number; record?: boolean; // ==== COMBAT ==== CQ4-7 finish time (rematch-twist.ts)
    }
  /** B1: mob beats for the client (spawn, notice, telegraph with its shape, attack, hit, tire, rest, dissolve, calmed, gone). */
  | {
      type: 'mob';
      name: string;
      uid: string;
      mob: string;
      x: number;
      z: number;
      yaw: number;
      shape?: 'circle' | 'cone' | 'strip';
      radius?: number;
      length?: number;
      angle?: number;
      dur?: number;
      how?: string;
    };

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface InvStack {
  id: ItemId;
  qty: number;
  /** T-18: quality grade 0..4; absent = Standard stack. Graded stacks never merge with plain ones. */
  g?: 0 | 1 | 2 | 3 | 4;
  /** T-18: current durability of a unique durable item (qty is then 1). Absent = full / not durable. */
  dur?: number;
  /** ==== ITEMS begin ==== T-18: unique instance id, maker id, active tool instance flag. ==== ITEMS end ==== */
  uid?: string; by?: string; eq?: 1; sg?: import('./quality.ts').Sidegrade; // ==== ITEMS ==== I5b refit
}

export interface AnimalState {
  id: string;
  kind: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  anim: string;
  fear: number;
  /** Rust-like melee (Hardcore only kills; Family only scares). */
  hp?: number;
  maxHp?: number;
  dead?: boolean;
  deadT?: number;
  hitCd?: number;
  homeX?: number;
  homeZ?: number;
  biteCd?: number;
  retreatT?: number;
}

export type GearSlot = 'head' | 'chest' | 'legs' | 'hands' | 'feet' | 'bag';

export interface HorseState {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  mounted: boolean;
  /** ==== GROK ==== visual gait while this horse is ridden */
  pace?: 'stop' | 'walk' | 'trot' | 'canter' | 'gallop';
  tamed: boolean;
  /** G150 ArcheAge follow mode when dismounted. */
  follow?: 'follow' | 'stay';
  /** Seconds of Dash left / cooldown left. */
  dashT?: number;
  dashCd?: number;
  /** false = dismissed (unsummoned); callHorse summons again. */
  summoned?: boolean;
  /** Optional display name over the horse. */
  name?: string;
  /** G157: living mount — hit points (Family never kills the mount). */
  hp?: number;
  maxHp?: number;
  /** G168: stamina for Dash; hunger drains while riding. */
  stamina?: number;
  maxStamina?: number;
  hunger?: number;
  maxHunger?: number;
  /** G157: saddlebag (weight-capped personal stash on the horse). */
  bag?: InvStack[];
  bagWeight?: number;
  /** HORSE-2 stage 4b (LEAD): the bond move running now, seconds left, rest before the next one. */
  move?: 'skid' | 'drift' | 'rear' | 'piaffe'; moveT?: number; moveCd?: number; // ==== LEAD ====
}

export type NpcJob = 'wander' | 'gather' | 'build' | 'social' | 'rest' | 'hunt' | 'care' | 'home';

export type VillageProfession =
  | 'lumberjack'
  | 'mason'
  | 'forager'
  | 'hunter'
  | 'fisher'
  | 'farmer'
  | 'porter'
  | 'builder'
  | 'trader'
  | 'guard'
  | 'child'
  | 'elder';

export type NpcTaskKind =
  | 'idle'
  | 'goto_resource'
  | 'harvest'
  | 'carry_stock'
  | 'build'
  | 'farm'
  | 'guard'
  | 'trade'
  | 'raid'
  | 'care'
  | 'yard'
  | 'child_play';

export interface NpcState {
  id: string;
  role: 'trader' | 'rancher' | 'child' | 'hunter' | 'elder' | 'migrant';
  mood: 'trade' | 'raid' | 'hire' | 'care' | 'idle';
  gender: 'f' | 'm';
  palette: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  homeX: number;
  homeZ: number;
  villageId: string;
  job: NpcJob;
  jobT: number;
  tx: number;
  tz: number;
  anim: 'idle' | 'walk' | 'work' | 'build' | 'fight';
  age: number;
  cool: number;
  hp: number;
  maxHp: number;
  hostile: boolean;
  hiredT: number;
  /** Seconds since the hired helper last brought a resource. */
  hireWorkT?: number;
  /** Living-village profession (V2). */
  profession: VillageProfession;
  cargo: { resource: import('./villages/types.ts').StockKey; amount: number } | null;
  taskKind: NpcTaskKind;
  taskTargetId: string | null;
  /** Seconds left in the current visible work cycle (4–8 s) */
  workT?: number;
  /** Loads gathered since the last drop-off */
  loads?: number;
  knockedOutT: number;
  /** ==== STORY-SUBS L2 ==== D-2: seconds left of «stand and speak» (npcHold); undefined = free. */
  hold?: number;
}

export interface PlacedBuild {
  uid: string;
  id: BuildId;
  mat: BuildMat;
  x: number;
  y: number;
  z: number;
  rot: number;
  open?: boolean;
  native?: boolean;
  /** Durability left (Q2); missing = full for the material. */
  hp?: number;
  /** Member id that placed the piece. */
  owner?: string;
  locked?: boolean;
  /** W1: personal / family / public. Missing = legacy (locked → personal, else public). */
  access?: import('./rights.ts').Access;
  /** W1: contents of a container piece (crate); see shared/container.ts. */
  store?: { slots: InvStack[] };
  /** W1: kept by the world (×100 HP, heals, no decay, no building nearby, never demolished). */
  landmark?: boolean;
  /** Staged village construction (V3). */
  stage?: import('./villages/types.ts').BuildStage;
  villageBuildingType?: import('./villages/types.ts').VillageBuildingType;
  sdur?: number; // ==== ITEMS ==== T-18: station durability (workbench), missing = full
}

import type { ResourceKind } from './data.ts';

export interface ResourceNode {
  id: string;
  kind: ResourceKind;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  respawn: number;
}

export interface FarmPlot {
  id: string;
  x: number;
  z: number;
  growT: number;
  ready: boolean;
  fert?: 1; hv?: number; // ==== ITEMS ==== I9 fertilized until the next harvest, harvest count (crop roll)
}

/** A gathered item lying on the ground: it pops out of the node and must be picked up (walk over it). */
export interface GroundDrop {
  id: string;
  item: string;
  qty: number;
  x: number;
  y: number;
  z: number;
  /** Where it popped from (for the toss animation). */
  fx: number;
  fy: number;
  fz: number;
  t: number;
  row?: InvStack; // ==== ITEMS ==== T-18: a dropped unique item, kept whole
}

export interface Projectile {
  id: string;
  kind: 'dart' | 'net';
  sling?: 1; // ==== COMBAT ==== a sling stone (shared/combat/sling.ts), not a sleep dart
  tool?: string; // ==== COMBAT ==== C-B3 the tool that shot it (drag / wind from data/ranged.json; absent = legacy)
  pw?: number; // ==== COMBAT ==== RANGED-1 hit multiplier (spin, mastery)
  owner?: string; // ==== COMBAT ==== RANGED-1 who threw it (practice)
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  /** Sampled points for aim trajectory preview (world space). */
  trail?: { x: number; y: number; z: number }[];
}

export interface CartState {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hitchedHorseId: string | null;
  /** Goods on the cart (Q3), up to CART_CAPACITY items. */
  cargo?: Partial<Record<string, number>>;
}

export const SLICE_KEYS = [
  'player',
  'inventory',
  'vitals',
  'labor',
  'coins',
  'hotbar',
  'hotbarIndex',
  'activeSlot',
  'craftQueue',
  'toolDurability',
  'panel',
  'dialog',
  'walkTarget',
  'equipment', 'equipQ', // ==== ITEMS ==== I2: worn gear belongs to one member (was shared by the whole room)
  'loadout', // ==== LEAD ==== loadout preferences belong to one member
] as const;
export type SliceKey = (typeof SLICE_KEYS)[number];
export type PlayerSlice = Pick<GameState, SliceKey> & {
  input: { moveX: number; moveZ: number; wantJump: boolean; walkDriven: boolean };
};

export interface GameState {
  /** M3: room members. The single-player save has exactly one host entry. */
  players: Record<string, PlayerMeta>;
  /** Which member the top-level per-player fields (player, inventory, …) currently belong to. */
  activeId: string;
  /** Per-player fields of every member except `activeId`. */
  slices: Record<string, PlayerSlice>;
  /** Fixed 20 Hz server ticks since world creation. */
  tickNo: number;
  seed: number;
  mapId: MapId;
  worldV?: 1 | 2;
  terrainDelta?: import('./world/terrain-delta.ts').TerrainDelta | null; // ==== WORLD ==== T-36 WE10b earthworks (absent = none)
  logs?: import('./world/logs.ts').FelledLog[]; // ==== WORLD ==== W-C1 felled trees until picked up (absent = none)
  horseLife?: import('./world/horse-life.ts').HorseLifeState; // ==== WORLD ==== WQ3 H1a unique horses (absent = rolled on first tick)
  boats?: import('./world/boats.ts').BoatState[]; // ==== WORLD ==== WQ3 B1 rowing boats
  timeOfDay: number;
  weather: 'clear' | 'rain' | 'storm' | 'fog';
  wind: number;
  quality: Quality;
  familyMode: boolean;
  localeReady: true;
  player: {
    id: CharId;
    position: Vec3;
    velocity: Vec3;
    yaw: number;
    pitch: number;
    grounded: boolean;
    crouching: boolean;
    sprinting: boolean;
    inWater: boolean;
    anim: string;
    aiming: boolean;
    mounted: boolean;
    /** ==== GROK begin ==== ride pace + camera ease. Absent pace = the old full ride. */
    rideGear?: 'stop' | 'walk' | 'trot' | 'canter' | 'gallop';
    rideEase?: number;
    rideEaseSide?: -1 | 0 | 1;
    /** ==== GROK end ==== */
    /** Deep water: swimming (float at the surface, Crouch = dive, Jump = up). */
    swimming?: boolean;
    /** Timed gathering in progress (null = not working). */
    work?: import('./gather.ts').WorkState | null;
    slots: { shirt: string; pants: string; hair: string; accent: string };
  };
  cameraMode: CameraMode;
  camp: Vec3;
  lake: Vec3;
  hotbar: (ItemId | null)[];
  hotbarIndex: number;
  /** Alias of hotbarIndex for probes / Claude acceptance (R5). */
  activeSlot: number;
  inventory: InvStack[];
  animals: AnimalState[];
  horses: HorseState[];
  npcs: NpcState[];
  villages: import('./villages/types.ts').VillageState[];
  /** B1: mobs, resting players, spawner state (world state, synced like the rest). */
  combat?: import('./combat/mobs.ts').CombatState;
  /** Q1: quest engine state (chapters 3–16); absent in saves from before Q1. */
  quests?: import('./quests.ts').QuestsState;
  /** W1: last sensitive acts on buildings and stores (who did what), newest last, capped. */
  changeLog?: import('./rights.ts').ChangeLogEntry[];
  caravans: import('./villages/types.ts').CaravanState[];
  raids: import('./villages/types.ts').RaidState[];
  selectedVillageId: string | null;
  /** Fast-travel points the player has visited ('camp' + village ids). */
  discovered: string[];
  /** K5: child profile — bigger buttons, minimal HUD, auto-run, tap-to-walk, simpler texts. */
  childMode: boolean;
  /** K7: skill ranks per family member. */
  skills: Record<string, import('./skills.ts').SkillRanks>;
  /** K6: summary of the catch-up simulation after a long absence (not saved). */
  away: import('./away.ts').AwayReport | null;
  walkTarget: { x: number; z: number; t: number } | null;
  /** Elapsed sim seconds (deterministic clock). */
  simTime: number;
  /** Soft currency for village market trades. */
  coins: number;
  builds: PlacedBuild[];
  farms: FarmPlot[];
  build: {
    selected: BuildId | null;
    rot: number;
    mat: BuildMat;
    ghostX: number;
    ghostY: number;
    ghostZ: number;
    canPlace: boolean;
    /** G148: when true, ghost stays where the finger aimed (not glued to look direction). */
    pin: boolean;
    /** G148: materials already taken by craft — Place is free; Cancel refunds this bag. */
    craftRefund: Partial<Record<ItemId, number>> | null;
  };
  ward: { on: boolean; upkeepDays: number; radius: number };
  /** G153: Rust-like sleeping bag — knock-out wakes here (bed/tent). Absent = starter camp. */
  spawnBed?: import('./spawn-bed.ts').SpawnBed;
  panel: PanelId | null;
  journal: string[];
  /** O1: world-level story progress (shared by the whole family, not a per-player slice). */
  story: import('./story.ts').StoryState;
  /** E1: world-level trade state (packs, exchanges, family store, parcels, applied transaction ids). */
  market: import('./market.ts').MarketState;
  /** O1: this phone's control profile. Local like the controls it sets, never synced. */
  controlProfile: import('./profiles.ts').ProfileId;
  album: string[];
  saveCode: string;
  captureScore: number;
  nearNativeId: string | null;
  /** Sticky talk target — survives brief distance flicker while dialog open. */
  focusNativeId: string | null;
  nearResourceId: string | null;
  dialog: import('./dialog.ts').DialogState | null;
  craftSeq?: number;
  craftQueue: { recipeId: string; qty: number; progress: number; duration: number; fHit?: number; fDone?: number /* ==== LEAD ==== CRAFT-2 6 focus */ }[];
  toolDurability: Partial<Record<ItemId, number>>;
  /** Worn equipment (Rust-like clothing/armor). */
  equipment: Partial<Record<GearSlot, ItemId>>;
  /** T-18: quality grade + durability of the worn piece per slot (absent = Standard, full). */
  equipQ?: Partial<Record<GearSlot, { g: 0 | 1 | 2 | 3 | 4; dur: number; uid?: string; by?: string; sg?: import('./quality.ts').Sidegrade }>>; // ==== ITEMS ==== I5b sg
  itemSeq?: number; // ==== ITEMS ==== T-18 uid counter
  loadout?: import('./loadout.ts').LoadoutPrefs; // ==== LEAD ==== locked slots, presets, switch-on-interact (absent = defaults)
  bossPay?: Record<string, { t: number; c: number }>; // ==== ITEMS ==== OD-1b boss coin bucket per member (simTime, coins)
  /** Tool tier 1..5 (balance.gather.toolTiers): faster and bigger yields. */
  toolLevels: Partial<Record<ItemId, number>>;
  unlockedRecipes: string[];
  resources: ResourceNode[];
  vitals: {
    hp: number;
    maxHp: number;
    stamina: number;
    maxStamina: number;
    hunger: number;
    thirst: number;
    warmth: number;
    fatigue: number;
    xp: number;
    xpToNext: number;
    level: number;
    gatherAcc?: number;
    /** Seconds of air left under water. */
    breath?: number;
    maxBreath?: number;
  };
  /** Labor points (ArcheAge-style): spend on farms/trade; regen online + offline. */
  labor: {
    points: number;
    max: number;
    /** Wall-clock ms when labor was last synced (offline regen). */
    lastWallMs: number;
  };
  /** Packed trade cargo awaiting delivery to a trader NPC. */
  tradePack: { packed: boolean; value: number } | null;
  projectiles: Projectile[];
  drops?: GroundDrop[];
  /** Aim arc preview while holding Aim (dart drop + wind). */
  aimPath: { x: number; y: number; z: number }[];
  /** Animal the current aim would hit (crosshair turns red). */
  aimTargetId: string | null;
  cart: CartState | null;
  /** Trade-NPC wish sales per day: npcId -> {day, n}. */
  traderSales: Record<string, { day: number; n: number }>;
  /** Local guild stub (single-player placeholder). */
  guild: { id: string; name: string; members: string[] };
  workbenchTier: 1 | 2 | 3;
  /** Mobile look / layout prefs (persisted by HUD). */
  controls: {
    lookSense: number;
    invertY: boolean;
    btnScale: number;
    opacity: number;
    leftHand: boolean;
    autoCam: boolean;
  };
  /** Pinned craft-hint goal (A1); null = auto next in progression. */
  craftGoalId: string | null;
  /** Accepted village delivery quest (H11); drives the world goal marker. */
  activeQuest: { villageId: string; key: string; remain: number } | null;
  /** Ephemeral speech bubble from chat (separate from craft thought cloud). */
  speechBubble: { text: string; from: string; until: number } | null;
  season: 'wet' | 'dry';
  rainbowT: number;
  /** Player-authored appearance of the adult hero (character editor). */
  heroLook: import('./hero-look.ts').HeroLook;
  parental: {
    profile: 'child' | 'adult';
    pinHash: string;
    breakMinutes: number;
    quietStartHour: number;
    quietEndHour: number;
    playStartedAt: number;
    lastBreakRemindAt: number;
    hardcoreUnlocked: boolean;
    pinOkUntil: number;
  };
  nickname: string;
  /** G172: ch world = everyone · party = family/local party */
  chatLog: { from: string; text: string; t: number; ch?: 'world' | 'party' }[];
  pet: {
    id: 'luna' | 'bagel';
    x: number;
    y: number;
    z: number;
    yaw: number;
    hunger: number;
    mood: number;
    task: 'idle' | 'follow' | 'fetch' | 'find' | 'help' | 'walk';
  };
  coop: {
    seat: 'parent' | 'child';
    sharedStorage: { id: string; qty: number }[];
    helperInbox: { kind: 'goal' | 'gift'; payload: string; t: number }[];
  };
  a11y: {
    textScale: number;
    contrast: boolean;
    oneHand: boolean;
    colorblind: boolean;
    vibrate: boolean;
  };
  audio: { master: number; muted: boolean };
  batterySaver: boolean;
  scienceUnlocked: string[];
  companion: {
    id: 'adam';
    x: number;
    y: number;
    z: number;
    yaw: number;
    carried: boolean;
    anim: string;
    helping: boolean;
    /** ==== LEAD ==== S-7c11316: Adam's current speed (m/s), part of the state so a save/restore or a replay continues the same run */
    v?: number;
  };
  /** J1–J3: Jacqueline AI companion until first child login, then player body. */
  companions: {
    jacqueline: import('./jacqueline.ts').JacquelineState;
  };
}

export interface Game {
  readonly state: GameState;
  readonly events: GameEvent[];
  heightAt(x: number, z: number): number;
  /** Lake surface height — single source of truth for rules AND the drawn water (Claude). */
  readonly waterLevel: number;
  canPlace(id: BuildId, x: number, y: number, z: number, rot: number): { ok: boolean; reason?: string };
  /** Returns false when a multi-player command was rejected (unknown/offline/foreign/not allowed). */
  command(cmd: GameCommand, playerId?: string): boolean;
  /** Whole step for the active player + the world (single-player path); guests are advanced by step(). */
  tick(dt: number): void;
  /** M4: shared world only (weather, animals, NPCs, villages, farms, decay, resource respawn); once per step. */
  worldTick(dt: number): void;
  /** M4: the ACTIVE player's rules only (vitals, movement, swimming, craft queue, timed gathering). */
  playerTick(dt: number): void;
  /** M3: one fixed 20 Hz server step (world + every online player). */
  step(): void;
  addPlayer(id: string, opts: { profile: 'adult' | 'child'; char: CharId }): boolean;
  removePlayer(id: string): boolean;
  setOnline(id: string, online: boolean): boolean;
  /** Server-side damage. Offline players and Family/child players cannot die. */
  damagePlayer(id: string, amount: number): boolean;
  /** Read-only view of one member's per-player fields. */
  playerView(id: string): PlayerSlice | null;
  /** Lossless JSON snapshot of the entire world including every member. */
  serialize(): string;
  deserialize(data: string): boolean;
  /** Remember the current state as a diff base; returns the tick number. */
  markSnapshot(): number;
  diffSince(tick: number): StateDiff;
  stateHash(): string;
  drainEvents(): GameEvent[];
  /** Test-only: advance village sim by N game days. */
  fastForward(days: number): void;
  villageHash(): string;
  catchUp(offlineSec: number): import('./away.ts').AwayReport;
}

export interface CreateGameOpts {
  /** Deployment-owned sky timing (shared/world-climate.ts); never a client command. LEAD: owner climate request. */
  skyClock?: Partial<import('./world-climate.ts').SkyClockSettings>;
  seed?: number;
  /** 1 = the original small map, 2 = the 2×2 km world of data/world-map.json (T-26, opt-in until it is complete). */
  worldV?: 1 | 2;
  mapId?: MapId;
  save?: unknown;
  heroLook?: Partial<import('./hero-look.ts').HeroLook>;
  economy?: Partial<import('./economy-hooks.ts').EconomyHooks>; // ==== ITEMS ==== I-C8 injectable economy hooks (default = online)
}

export interface SaveBlob {
  v: number;
  seed: number;
  mapId: MapId;
  score: number;
  // ==== WORLD begin ====
  worldV?: 1 | 2; // T-36 A4: absent = v1 (every older save); see shared/migrate/world-version.ts
  // ==== WORLD end ====
  state?: Partial<GameState>;
}
import type { Rng } from '../rng.ts';
import type { GameState, NpcState, ResourceNode } from '../types.ts';
import { productionMul } from '../economy.ts';
import {
  BUILDING_META,
  BUILD_STAGES,
  TIER_ORDER,
  TIER_REQ,
  costForStage,
  gatherYield,
  nextStage,
  priceFor,
} from './catalog.ts';
import type {
  BuildStage,
  StockKey,
  VillageBuilding,
  VillageBuildingType,
  VillageProfession,
  VillageState,
  VillageStock,
  VillageTier,
} from './types.ts';
import { STOCK_KEYS, emptyStock, stockSum } from './types.ts';
import { vbNameRu } from './building-names.ts';
import { applyBuildingDamage, makeVillageLandmark, LANDMARK_TYPES } from '../rights.ts';
import { DETOUR_YAWS, shoreSpots, waterYaw } from '../world/npc-water.ts';
import { yardKindOf, yardSpot } from '../world/village-yard.ts';
import { arriveRadius, SOLID_LOOK_M, villageSolids } from '../world/village-solids.ts';
import { applyDayErrand, dayErrand, tickDayErrand, type Weather } from '../world/village-day.ts'; // T-36 WQ2 the villagers' day, weather
import { jobBrain } from './brain.ts'; // W-C2b villagers' job decisions on a behaviour tree
import { isKeeper } from '../shop-keeper.ts'; // ==== LEAD ==== G-5b
import { npcHoldStep } from '../npc-hold.ts'; // ==== STORY-SUBS L2 ====
import { followRoad, paceAt } from '../world/caravan-route.ts'; // WORLD MAP-REAL-26 (-27: pace)

export interface VillageTickCtx {
  heightAt: (x: number, z: number) => number;
  rng: Rng;
  familyMode: boolean;
  hardcore: boolean;
  playerPos: { x: number; z: number };
  simTime: number;
  toast: (key: string, args?: Record<string, string | number>) => void;
  /** T-36: lake / river water deeper than a splash; villagers steer around it (absent: no check). */
  wet?: ((x: number, z: number) => boolean) | null;
}

const VISIBLE_NPC_CAP = 40;
const NEAR_M = 150;
const COUNCIL_EVERY = 8;
const WORK_NEAR_M = 25;
const WORK_MAX_TRIP_M = 45;
const WORK_MIN_S = 4;
const WORK_MAX_S = 8;
const YARD_PROFS: ReadonlySet<string> = new Set(['lumberjack', 'mason', 'forager', 'porter', 'builder']);
const BUILD_AT_M = 1.7; // T-36 WQ1: a builder stands at the wall, not in the middle (finished, it would be inside)
const SHORE = 'shore'; // T-36 N5: taskTargetId of a fisher's 'yard' errand at the water's edge (no yield)
const LOADS_PER_TRIP = 3;
const AGG_EVERY = 60;
const DAY_SEC = 120; // game day length for foodDays math
const BUILD_REST_SEC = DAY_SEC * 2.5;

function pushEvent(v: VillageState, t: number, kind: string, textRu: string, textEn: string) {
  v.events.push({ t, kind, textRu, textEn });
  if (v.events.length > 30) v.events.splice(0, v.events.length - 30);
}

function addStock(v: VillageState, key: StockKey, amount: number): number {
  if (amount <= 0) return 0;
  const free = Math.max(0, v.stockCap - (v.stock[key] ?? 0));
  const add = Math.min(amount, free);
  if (add <= 0) return 0;
  v.stock[key] += add;
  return add;
}

function _takeStock(v: VillageState, need: Partial<VillageStock>): boolean {
  for (const k of STOCK_KEYS) {
    if ((need[k] ?? 0) > v.stock[k]) return false;
  }
  for (const k of STOCK_KEYS) {
    const n = need[k] ?? 0;
    if (n) v.stock[k] -= n;
  }
  return true;
}
void _takeStock; // kept for council spend path / tests

function recomputeCaps(v: VillageState) {
  let housing = 2;
  let stockCap = 40;
  let guards = 0;
  let moraleBonus = 0;
  let foodProd = 0;
  for (const b of v.buildings) {
    if (b.stage !== 'done') continue;
    const m = BUILDING_META[b.type];
    housing += m.housing * b.level;
    stockCap += m.stockCap * b.level;
    guards += m.guards * b.level;
    moraleBonus += m.morale;
    foodProd += m.foodPerDay * b.level;
  }
  v.housingCap = housing;
  v.stockCap = stockCap;
  v.guards = guards;
  const pop = v.population.length;
  const consume = Math.max(1, pop * 0.35);
  v.foodDays = (v.stock.food + foodProd * 2) / consume;
  v.morale = Math.max(0, Math.min(100, 40 + moraleBonus + Math.min(20, v.foodDays * 2) - v.threat * 0.25));
}

function countHouses(v: VillageState) {
  return v.buildings.filter((b) => b.type === 'house' && b.stage === 'done').length;
}

export function evaluateTier(v: VillageState): VillageTier {
  let best: VillageTier = 'camp';
  for (const tier of TIER_ORDER) {
    const req = TIER_REQ[tier];
    if (v.population.length < req.pop) break;
    if (countHouses(v) < req.houses) break;
    if (v.stockCap < req.stockCap) break;
    if (req.need && !req.need.every((t) => v.buildings.some((b) => b.type === t && b.stage === 'done'))) break;
    best = tier;
  }
  return best;
}

function findSite(
  v: VillageState,
  _type: VillageBuildingType,
  heightAt: (x: number, z: number) => number,
  rng: Rng,
): { x: number; z: number; rot: number } | null {
  for (let attempt = 0; attempt < 24; attempt++) {
    const ang = rng.next() * Math.PI * 2;
    const r = 5 + rng.next() * Math.max(6, v.radius * 0.55);
    const x = v.center.x + Math.cos(ang) * r;
    const z = v.center.z + Math.sin(ang) * r;
    const y = heightAt(x, z);
    if (y < 0.6) continue; // water-ish
    let overlap = false;
    for (const b of v.buildings) {
      if (Math.hypot(b.x - x, b.z - z) < 3.2) {
        overlap = true;
        break;
      }
    }
    if (overlap) continue;
    return { x, z, rot: Math.floor(rng.next() * 4) * (Math.PI / 2) };
  }
  return null;
}

function overfull(v: VillageState): boolean {
  return (['wood', 'stone', 'fiber', 'food'] as StockKey[]).some((k) => (v.stock[k] ?? 0) > v.stockCap * 0.85);
}

function desiredBuild(v: VillageState): VillageBuildingType | null {
  const done = (t: VillageBuildingType) => v.buildings.filter((b) => b.type === t && b.stage === 'done').length;
  const pop = v.population.length;
  if (done('field') < 1) return 'field';
  if (v.foodDays < 3 && done('field') < 2 + Math.floor(pop / 12)) return 'field';
  if (!done('warehouse') || (overfull(v) && done('warehouse') < 3)) return 'warehouse';
  if (pop >= v.housingCap - 1) return 'house';
  if (v.threat > 45 && !done('palisade')) return 'palisade';
  if (v.threat > 60 && !done('tower')) return 'tower';
  if (!done('hall')) return 'hall';
  if (!done('market')) return 'market';
  if (!done('workshop')) return 'workshop';
  if (done('house') < TIER_REQ.town.houses && pop >= 8) return 'house';
  if (!done('forge')) return 'forge';
  if (!done('tower')) return 'tower';
  return 'house';
}

/** Adopt an orphaned half-built building (seed blueprints leave some) before planning a new one. */
function resumeProject(v: VillageState): boolean {
  const open = v.buildings.find((b) => b.stage !== 'done');
  if (!open) return false;
  const need: Partial<VillageStock> = {};
  let on = false;
  for (const st of ['plan', 'foundation', 'frame', 'walls', 'roof'] as const) {
    if (st === open.stage) on = true;
    if (!on) continue;
    for (const k of STOCK_KEYS) {
      const c = costForStage(st)[k] ?? 0;
      if (c) need[k] = (need[k] ?? 0) + c;
    }
  }
  v.project = { type: open.type, buildingId: open.id, need, delivered: emptyStock() };
  return true;
}

/** Keys the current build stage is waiting for (stock + already delivered is not enough). */
export function projectShortage(v: VillageState): Partial<Record<StockKey, number>> {
  const out: Partial<Record<StockKey, number>> = {};
  if (!v.project) return out;
  const b = v.buildings.find((x) => x.id === v.project!.buildingId);
  if (!b || b.stage === 'done') return out;
  const cost = costForStage(b.stage);
  for (const k of STOCK_KEYS) {
    const need = cost[k] ?? 0;
    if (!need) continue;
    const have = (v.project.delivered[k] ?? 0) + Math.max(0, (v.stock[k] ?? 0) - BUILD_FLOOR[k]);
    if (have < need) out[k] = Math.ceil(need - have);
  }
  return out;
}

function openProject(v: VillageState, ctx: VillageTickCtx, idSeq: { n: number }) {
  if (v.project || v.foodDays < 1.5 || (v.buildRestT ?? 0) > 0) return;
  if (resumeProject(v)) return;
  const want = desiredBuild(v);
  if (want) startProject(v, want, ctx, idSeq);
}

function startProject(v: VillageState, type: VillageBuildingType, ctx: VillageTickCtx, idSeq: { n: number }) {
  const site = findSite(v, type, ctx.heightAt, ctx.rng);
  if (!site) return;
  const id = `vb${idSeq.n++}`;
  const b: VillageBuilding = {
    id,
    type,
    level: 1,
    x: site.x,
    z: site.z,
    rot: site.rot,
    hp: 25,
    maxHp: 100,
    stage: 'plan',
    progress: 0,
  };
  if (LANDMARK_TYPES.has(type)) makeVillageLandmark(b);
  v.buildings.push(b);
  const need = { ...costForStage('plan'), ...costForStage('foundation'), ...costForStage('frame') };
  v.project = { type, buildingId: id, need, delivered: emptyStock() };
  pushEvent(v, ctx.simTime, 'project', `${v.name.ru} планирует: ${vbNameRu(type)}`, `${v.name.en} plans ${type}`);
}

function advanceBuild(v: VillageState, builder: NpcState, ctx: VillageTickCtx, dt: number) {
  // W-C2: the project is over (finished by another builder, or gone): stand idle until the next decision, not 'walk' in place
  const done = () => {
    builder.taskKind = 'idle';
    builder.taskTargetId = null;
    builder.tx = builder.x;
    builder.tz = builder.z;
    builder.anim = 'idle';
    // standing inside the house they just finished: step out past its wall first
    const s = villageSolids(v);
    const i = s.at(builder.x, builder.z);
    if (i >= 0) {
      const c = s.list[i]!;
      const a = Math.atan2(builder.x - c.x, builder.z - c.z);
      builder.tx = c.x + Math.sin(a) * (c.r + 0.7);
      builder.tz = c.z + Math.cos(a) * (c.r + 0.7);
    }
  };
  if (!v.project) return done();
  const b = v.buildings.find((x) => x.id === v.project!.buildingId);
  if (!b || b.stage === 'done') {
    v.project = null;
    return done();
  }
  const dist = Math.hypot(builder.x - b.x, builder.z - b.z);
  // W-C2: a builder who reached the spot at the wall builds there. The walk "arrives" up to 0.6 m short of a spot 1.7 m
  // out (more next to another house), so a plain 2.2 m check left them walking in place for minutes with no progress.
  const atSpot = Math.hypot(builder.tx - builder.x, builder.tz - builder.z) <= 0.75 && dist <= BUILD_AT_M + 2.5;
  if (dist > 2.2 && !atSpot) {
    const a = Math.atan2(builder.x - b.x, builder.z - b.z); // T-36 WQ1: work at the wall on the side they come from
    builder.tx = b.x + Math.sin(a) * BUILD_AT_M;
    builder.tz = b.z + Math.cos(a) * BUILD_AT_M;
    builder.taskKind = 'build';
    builder.taskTargetId = b.id; // T-36 N6: work has a target (QA air-work flag)
    builder.anim = 'walk';
    return;
  }
  const stageCost = costForStage(b.stage);
  // Ensure delivered covers this stage — keep a soft stock floor so builds don't zero the warehouse
  for (const k of STOCK_KEYS) {
    const need = stageCost[k] ?? 0;
    const have = v.project.delivered[k] ?? 0;
    if (have < need) {
      const miss = need - have;
      const floor = BUILD_FLOOR[k];
      const take = Math.min(miss, Math.max(0, v.stock[k] - floor));
      if (take > 0) {
        v.stock[k] -= take;
        v.project.delivered[k] = have + take;
      }
    }
  }
  let ready = true;
  for (const k of STOCK_KEYS) {
    if ((v.project.delivered[k] ?? 0) < (stageCost[k] ?? 0)) ready = false;
  }
  if (!ready) {
    builder.anim = 'idle';
    builder.taskKind = 'idle';
    return;
  }
  builder.anim = 'build';
  builder.taskKind = 'build';
  builder.taskTargetId = b.id;
  if (dist > 0.3) builder.yaw = Math.atan2(b.x - builder.x, b.z - builder.z); // face the work
  b.progress = Math.min(1, b.progress + dt * 0.22);
  if (b.progress >= 1) {
    // spend stage materials from delivered
    for (const k of STOCK_KEYS) {
      const c = stageCost[k] ?? 0;
      v.project.delivered[k] = Math.max(0, (v.project.delivered[k] ?? 0) - c);
    }
    const ns = nextStage(b.stage);
    if (!ns || ns === 'done') {
      b.stage = 'done';
      b.progress = 1;
      b.hp = b.maxHp;
      pushEvent(v, ctx.simTime, 'built', `${v.name.ru} достроила: ${vbNameRu(b.type)}`, `${v.name.en} finished ${b.type}`);
      ctx.toast('toast.village_built', { name: v.name.ru, type: b.type });
      v.project = null;
      v.buildRestT = BUILD_REST_SEC;
      recomputeCaps(v);
      const tier = evaluateTier(v);
      if (tier !== v.tier) {
        v.tier = tier;
        pushEvent(v, ctx.simTime, 'tier', `${v.name.ru} → ${tier}`, `${v.name.en} → ${tier}`);
        ctx.toast('toast.village_tier', { name: v.name.ru, tier });
      }
    } else {
      b.stage = ns;
      b.progress = 0;
      b.hp = Math.min(b.maxHp, b.hp + 15);
    }
  }
}

/** Soft stock floors — council steers jobs toward the biggest deficit. */
const SOFT_STOCK: Record<StockKey, number> = {
  wood: 40,
  stone: 28,
  fiber: 22,
  food: 48,
  hide: 12,
  tools: 4,
  goods: 6,
  coins: 10,
};

/** Stock the builders leave alone so a project never zeroes the warehouse. */
const BUILD_FLOOR: Record<StockKey, number> = {
  wood: 4,
  stone: 2,
  fiber: 2,
  food: 999,
  hide: 4,
  tools: 1,
  goods: 2,
  coins: 5,
};

function stockDeficit(v: VillageState, key: StockKey): number {
  return Math.max(0, SOFT_STOCK[key] - (v.stock[key] ?? 0));
}

/** T-36 N5: the village has a dry shore spot within reach (cached per village centre). */
function villageShore(v: VillageState, ctx: VillageTickCtx): boolean {
  return !!ctx.wet && shoreSpots(ctx.wet, v.center.x, v.center.z).length > 0;
}

function rebalanceProfessions(v: VillageState, members: NpcState[], rng: Rng, shore = false) {
  const flexible = members.filter(
    (n) => n.profession !== 'child' && n.profession !== 'elder' && n.hiredT <= 0 && !n.cargo,
  );
  if (!flexible.length) return;
  const nFlex = flexible.length;

  const ranked = (['wood', 'food', 'stone', 'fiber', 'hide'] as StockKey[])
    .map((k) => ({ k, d: stockDeficit(v, k) }))
    .sort((a, b) => b.d - a.d);
  const short = projectShortage(v);

  const want: VillageProfession[] = [];
  const pushMany = (p: VillageProfession, n: number) => {
    for (let i = 0; i < n; i++) want.push(p);
  };
  if (v.project) pushMany('builder', nFlex >= 7 ? 2 : 1);
  // Food first: farmers scale with population and drop as the larder fills
  const foodLow = v.foodDays < 5 || stockDeficit(v, 'food') > 10;
  pushMany('farmer', Math.max(1, Math.ceil(nFlex * (foodLow ? 0.35 : 0.2))));
  if (v.foodDays < 3) pushMany('hunter', 1);
  // Whatever the current build stage is missing gets dedicated hands — specialisation must not starve a project
  const share = Math.max(1, Math.ceil(nFlex * 0.25));
  if (short.wood) pushMany('lumberjack', share);
  if (short.stone) pushMany('mason', share);
  if (short.fiber) pushMany('forager', share);
  if (short.hide) pushMany('hunter', 1);
  for (const { k, d } of ranked) {
    if (d < 4) continue;
    if (k === 'wood') pushMany('lumberjack', Math.max(1, Math.ceil(nFlex * 0.25)));
    else if (k === 'stone') pushMany('mason', 1);
    else if (k === 'fiber') pushMany('forager', 1);
    else if (k === 'food') pushMany('farmer', 1);
    else if (k === 'hide') pushMany('hunter', 1);
  }
  if (stockSum(v.stock) > 70) {
    pushMany('trader', 1);
    pushMany('porter', 1);
  }
  if (v.threat > 50) pushMany('guard', 1);
  if (shore && nFlex >= 4) pushMany('fisher', 1); // T-36 N5: a village by the water keeps one fisher (+1.6 food/day)
  while (want.length < nFlex) {
    const top = ranked[0]?.k ?? 'wood';
    want.push(top === 'food' ? 'farmer' : top === 'stone' ? 'mason' : top === 'fiber' ? 'forager' : 'lumberjack');
  }
  for (let i = want.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    const tmp = want[i]!;
    want[i] = want[j]!;
    want[j] = tmp;
  }
  // Keep existing assignments where the role is still wanted (no daily job churn)
  const pool = [...want];
  const unassigned: NpcState[] = [];
  for (const n of flexible) {
    const idx = pool.indexOf(n.profession);
    if (idx >= 0) pool.splice(idx, 1);
    else unassigned.push(n);
  }
  unassigned.forEach((n, i) => {
    n.profession = pool[i % Math.max(1, pool.length)] ?? 'lumberjack';
  });
  // T-36 WQ2: the fisher must not hang on the shuffle (the day's errands change how often the rng is drawn): if the
  // wish list was longer than the village, take one from a trade that has two (not mid-cycle), so the fisher always exists
  if (shore && nFlex >= 4 && !flexible.some((n) => n.profession === 'fisher')) {
    const count = (p: string) => flexible.filter((n) => n.profession === p).length;
    const spare = flexible.find((n) => n.profession !== 'builder' && n.profession !== 'guard' && count(n.profession) >= 2 && !((n.workT ?? 0) > 0));
    if (spare) spare.profession = 'fisher';
  }
}

/** Passive craft from assigned workers — keeps stock ≥ consumption even when nodes are busy. */
function passiveProduce(v: VillageState, npcs: NpcState[], dt: number) {
  const members = npcs.filter((n) => n.villageId === v.id && n.knockedOutT <= 0);
  const count = (p: VillageProfession) => members.filter((n) => n.profession === p).length;
  const dayFrac = dt / DAY_SEC;
  // Per-worker daily yields (tuned so gather ≥ food/build drain)
  addStock(v, 'wood', count('lumberjack') * 3.2 * productionMul(v.id, 'wood') * dayFrac);
  addStock(v, 'stone', count('mason') * 2.2 * productionMul(v.id, 'stone') * dayFrac);
  addStock(v, 'fiber', count('forager') * 2.0 * productionMul(v.id, 'fiber') * dayFrac);
  addStock(v, 'hide', count('hunter') * 1.2 * productionMul(v.id, 'hide') * dayFrac);
  addStock(v, 'food', count('fisher') * 1.6 * productionMul(v.id, 'food') * dayFrac);
  addStock(v, 'food', count('hunter') * 1.1 * productionMul(v.id, 'food') * dayFrac);
  const fields = v.buildings.filter((b) => b.type === 'field' && b.stage === 'done').length;
  addStock(
    v,
    'food',
    (fields * 3.5 + Math.min(count('farmer'), fields * 3) * 2.8) * productionMul(v.id, 'food') * dayFrac,
  );
}

/** W-C2c: taskTargetId of a villager sitting down for a while ('rest:<seat>'); the client draws them seated. */
export const REST = 'rest:';

/** Where the seats are: round a finished hearth, else round the village middle. */
export function restCentre(v: VillageState): { x: number; z: number; r: number } {
  const h = v.buildings.find((b) => b.type === 'hearth' && b.stage === 'done');
  return h ? { x: h.x, z: h.z, r: 2.1 } : { x: v.center.x, z: v.center.z, r: 3.6 };
}

const REST_SEATS = 9;
function restSeat(n: NpcState, v: VillageState, members: NpcState[], ctx: VillageTickCtx): { i: number; x: number; z: number } | null {
  const c = restCentre(v);
  const solids = villageSolids(v);
  const taken = new Set(members.filter((o) => o !== n && String(o.taskTargetId ?? '').startsWith(REST)).map((o) => o.taskTargetId));
  let h = 0;
  for (let k = 0; k < n.id.length; k++) h = (h * 31 + n.id.charCodeAt(k)) >>> 0;
  for (let k = 0; k < REST_SEATS; k++) {
    const i = (h + k) % REST_SEATS;
    if (taken.has(`${REST}${i}`)) continue;
    const a = (i / REST_SEATS) * Math.PI * 2;
    const x = c.x + Math.sin(a) * c.r;
    const z = c.z + Math.cos(a) * c.r;
    if (ctx.wet?.(x, z) || solids.at(x, z) >= 0) continue;
    return { i, x, z };
  }
  return null;
}

/** One villager's job decision (W-C2b): the context every leaf of VILLAGER_TREE (brain.ts) reads. */
export interface JobCtx {
  n: NpcState;
  v: VillageState;
  members: NpcState[];
  resources: ResourceNode[];
  ctx: VillageTickCtx;
  tod: number;
  weather: Weather;
}

/**
 * W-C2b — the leaves of the villagers' job tree, in the order the hand-written chain ran them (bit-identical: the
 * same rng draws in the same order). Each returns true when it decided this villager's errand (the tree stops there),
 * false to pass on to the next branch.
 */
export type JobLeaf = 'Busy' | 'DayErrand' | 'Child' | 'Elder' | 'Carry' | 'Build' | 'Guard' | 'Fisher' | 'Food' | 'Gather' | 'Trade' | 'Rest' | 'Idle';

export const JOB_LEAVES: Record<JobLeaf, (J: JobCtx) => boolean> = {
  Busy(J) {
    const { n } = J;
    if ((n.taskKind === 'harvest' || n.taskKind === 'yard') && (n.workT ?? 0) > 0) return true;
    return false;
  },
  DayErrand(J) {
    const { n, v, ctx, tod, weather } = J;
    if (applyDayErrand(n, v, tod, ctx.wet, weather)) return true; // T-36 WQ2: water at dawn, meals, supper, bed (guards keep watch)
    if (String(n.taskTargetId ?? '').startsWith('day:')) n.taskTargetId = null; // the errand's time is over
    return false;
  },
  Child(J) {
    const { n, v, ctx } = J;
    if (n.profession === 'child') {
      n.taskKind = 'child_play';
      n.tx = v.center.x + (ctx.rng.next() - 0.5) * 8;
      n.tz = v.center.z + (ctx.rng.next() - 0.5) * 8;
      return true;
    }
    return false;
  },
  Elder(J) {
    const { n, members } = J;
    if (n.profession === 'elder') {
      n.taskKind = 'care';
      const child = members.find((c) => c.profession === 'child');
      if (child) {
        n.tx = child.x;
        n.tz = child.z;
      }
      return true;
    }
    return false;
  },
  Carry(J) {
    const { n, v } = J;
    if (n.cargo && !(n.taskKind === 'goto_resource' && (n.loads ?? 0) < LOADS_PER_TRIP)) {
      n.taskKind = 'carry_stock';
      n.tx = v.center.x;
      n.tz = v.center.z;
      return true;
    }
    return false;
  },
  Build(J) {
    const { n, v } = J;
    if (n.profession === 'builder' && v.project) {
      const b = v.buildings.find((x) => x.id === v.project!.buildingId);
      if (b) {
        n.taskKind = 'build';
        n.taskTargetId = b.id;
        const a = Math.atan2(n.x - b.x, n.z - b.z);
        n.tx = b.x + Math.sin(a) * BUILD_AT_M;
        n.tz = b.z + Math.cos(a) * BUILD_AT_M;
        return true;
      }
    }
    return false;
  },
  Guard(J) {
    const { n, v, ctx } = J;
    if (n.profession === 'guard' || (v.threat > 55 && stockDeficit(v, 'food') < 10)) {
      if (n.profession === 'guard' || ctx.rng.next() < 0.2) {
        n.taskKind = 'guard';
        n.tx = v.center.x + (ctx.rng.next() - 0.5) * v.radius;
        n.tz = v.center.z + (ctx.rng.next() - 0.5) * v.radius;
        return true;
      }
    }
    // T-36 N5: a fisher goes to the water's edge and fishes there. The food is the passive per-fisher income
    // (passiveProduce), so the errand itself yields nothing. No water near: the old errands.
    return false;
  },
  Fisher(J) {
    const { n, v, ctx } = J;
    if (n.profession === 'fisher' && ctx.wet) {
      // already going to or fishing at a spot: keep it (no re-pick on the way, no hopping between casts)
      if (n.taskKind === 'yard' && n.taskTargetId === SHORE) return true;
      const spots = shoreSpots(ctx.wet, v.center.x, v.center.z);
      if (spots.length) {
        const s = spots[Math.floor(ctx.rng.next() * spots.length)]!;
        n.taskKind = 'yard';
        n.taskTargetId = SHORE;
        n.tx = s.x;
        n.tz = s.z;
        n.workT = 0;
        return true;
      }
    }
    return false;
  },
  Food(J) {
    const { n, v, ctx } = J;
    if (
      (stockDeficit(v, 'food') > 6 || v.foodDays < 4) &&
      (n.profession === 'farmer' || n.profession === 'hunter' || n.profession === 'fisher')
    ) {
      const field = v.buildings.find((b) => b.type === 'field' && b.stage === 'done');
      if (field && n.profession === 'farmer') {
        n.taskKind = 'farm';
        n.taskTargetId = field.id;
        n.tx = field.x;
        n.tz = field.z;
        return true;
      }
      n.taskKind = 'goto_resource';
      n.taskTargetId = null; // no node: ends idle on arrival (never a stale target)
      n.tx = v.center.x + (ctx.rng.next() - 0.5) * 40;
      n.tz = v.center.z + (ctx.rng.next() - 0.5) * 40;
      return true;
    }
    return false;
  },
  Gather(J) {
    const { n, v, members, resources, ctx } = J;
    const kindPref =
      n.profession === 'lumberjack'
        ? 'tree'
        : n.profession === 'mason'
          ? 'stone'
          : n.profession === 'forager'
            ? 'fiber'
            : null;
    if (kindPref || n.profession === 'porter' || n.profession === 'builder') {
      const want =
        kindPref ??
        (stockDeficit(v, 'wood') >= stockDeficit(v, 'stone') ? 'tree' : 'stone');
      // W-C2: one villager per node where possible (three on one tree: two stood chopping air when the third felled it)
      const solids = villageSolids(v);
      const taken = new Set(members.filter((o) => o !== n && (o.taskKind === 'goto_resource' || o.taskKind === 'harvest')).map((o) => o.taskTargetId));
      const ranked = resources
        .filter((r) => r.hp > 0 && r.kind === want && !(solids && solids.at(r.x, r.z) >= 0)) // W-C2: not one inside a house's footprint (reached only at the wall, 2 m off: chopping air)
        .map((r) => ({ r, d: Math.hypot(r.x - n.x, r.z - n.z) + (taken.has(r.id) ? 12 : 0) }))
        .sort((a, b) => a.d - b.d);
      const pick = ranked.find((x) => x.d <= WORK_NEAR_M) ?? ranked.find((x) => x.d <= WORK_MAX_TRIP_M);
      if (pick) {
        n.taskKind = 'goto_resource';
        n.taskTargetId = pick.r.id;
        n.tx = pick.r.x;
        n.tz = pick.r.z;
        return true;
      }
      // Nothing within a sane walk: work the village's own stockpile instead of marching across the map
      n.taskKind = 'yard';
      n.taskTargetId = `yard:${want}`;
      // T-36 N6: around the village's fixed yard spot for this kind (the client draws the block / stone / bundle)
      const spot = yardSpot(v, yardKindOf(n.taskTargetId), ctx.wet ?? undefined);
      const a = ctx.rng.next() * Math.PI * 2;
      const rr = 1.3 + ctx.rng.next() * 0.5;
      n.tx = spot.x + Math.cos(a) * rr;
      n.tz = spot.z + Math.sin(a) * rr;
      return true;
    }
    return false;
  },
  Trade(J) {
    const { n, v } = J;
    if (n.profession === 'trader') {
      n.taskKind = 'trade';
      const market = v.buildings.find((b) => b.type === 'market');
      n.tx = market ? market.x : v.center.x;
      n.tz = market ? market.z : v.center.z;
      return true;
    }
    return false;
  },
  /**
   * W-C2c natural idle: someone with nothing to do may sit down for a while on a seat round the hearth (or round
   * the village middle when there is none) instead of standing about. 35 % at a council to sit, 85 % to stay seated
   * (councils run every 8 s: about 50 s on average), one villager per seat, dry and outside the houses.
   */
  Rest(J) {
    const { n, v, members, ctx } = J;
    const resting = String(n.taskTargetId ?? '').startsWith(REST);
    if (resting && Math.hypot(n.tx - n.x, n.tz - n.z) > 0.7) return true; // still on the way to the seat
    if (ctx.rng.next() >= (resting ? 0.85 : 0.35)) {
      if (resting) n.taskTargetId = null; // stands up
      return false;
    }
    if (resting) return true;
    const seat = restSeat(n, v, members, ctx);
    if (!seat) return false;
    n.taskKind = 'idle';
    n.taskTargetId = `${REST}${seat.i}`;
    n.tx = seat.x;
    n.tz = seat.z;
    return true;
  },
  Idle(J) {
    const { n, v, ctx } = J;
    n.taskKind = 'idle';
    n.tx = v.center.x + (ctx.rng.next() - 0.5) * 10;
    n.tz = v.center.z + (ctx.rng.next() - 0.5) * 10;
    return true;
  },
};

function assignCouncil(v: VillageState, npcs: NpcState[], resources: ResourceNode[], ctx: VillageTickCtx, idSeq: { n: number }, tod = 0.38, weather: Weather = 'clear') {
  recomputeCaps(v);
  const members = npcs.filter((n) => n.villageId === v.id && n.knockedOutT <= 0 && n.hiredT <= 0 && !isKeeper(n)); // ==== LEAD ==== G-5b keepers get no council task
  if (!members.length) return;

  rebalanceProfessions(v, members, ctx.rng, villageShore(v, ctx));

  openProject(v, ctx, idSeq);

  for (const n of members) jobBrain().step({ n, v, members, resources, ctx, tod, weather }); // W-C2b: VILLAGER_TREE (mistreevous)
}

function tickNpcNear(
  n: NpcState,
  v: VillageState | undefined,
  state: GameState,
  ctx: VillageTickCtx,
  dt: number,
) {
  if (n.knockedOutT > 0) {
    n.knockedOutT = Math.max(0, n.knockedOutT - dt);
    n.anim = 'idle';
    return;
  }
  if (n.hiredT > 0 || isKeeper(n)) return; // handled by host game for player helpers (==== LEAD ==== G-5b: and shopkeepers)
  // ==== STORY-SUBS L2 begin ==== D-2: a villager who speaks a quest line walks up and stands still while it plays, then is free again
  if (n.hold !== undefined && npcHoldStep(n, state, dt) === 'stand') return;
  // ==== STORY-SUBS L2 end ====

  // T-36: someone standing in the water with nowhere to go (spawned there in old v1 worlds) walks out toward the
  // centre — only when the centre is dry (some v1 seeds put a whole village in the lake: left as it is)
  if (ctx.wet && v && Math.hypot(n.tx - n.x, n.tz - n.z) <= 0.6 && ctx.wet(n.x, n.z) && !ctx.wet(v.center.x, v.center.z)) {
    n.tx = v.center.x;
    n.tz = v.center.z;
  }
  const dx = n.tx - n.x;
  const dz = n.tz - n.z;
  const dist = Math.hypot(dx, dz);
  // T-36 WQ1: finished buildings are solid for villagers; a target inside one is reached at its edge
  const solids = v ? villageSolids(v) : null;
  const arrive = solids ? arriveRadius(solids, n.tx, n.tz) : 0.6;
  if (dist > (n.taskKind === 'build' && arrive <= 0.6 ? 0.3 : arrive)) { // W-C2: a builder walks right up to the wall spot (≤ 2 m from the middle)
    const spd = n.profession === 'child' ? 1.3 : n.profession === 'elder' ? 0.85 : n.cargo ? 1.05 : 1.35;
    const want = Math.atan2(dx, dz);
    let yaw: number | null = want;
    const dryNow = !!ctx.wet && !ctx.wet(n.x, n.z);
    const freeNow = !!solids && solids.list.length > 0 && solids.at(n.x, n.z) < 0; // inside one already: walk out freely
    if (dryNow || freeNow) {
      // keep dry feet and go round houses: straight on, else the smallest turn that stays clear (walks along the shore)
      const step = spd * Math.max(dt, 0.25);
      const look = Math.min(SOLID_LOOK_M, dist);
      yaw = null;
      for (const off of DETOUR_YAWS) {
        const a = want + off;
        const sx = Math.sin(a);
        const cz = Math.cos(a);
        if (dryNow && ctx.wet!(n.x + sx * step, n.z + cz * step)) continue;
        if (freeNow && (solids!.at(n.x + sx * step, n.z + cz * step) >= 0 || solids!.at(n.x + sx * look, n.z + cz * look) >= 0)) continue;
        yaw = a;
        break;
      }
    }
    if (yaw === null) {
      // water or walls all around ahead: give the errand up here; the next decision picks a new one
      n.tx = n.x;
      n.tz = n.z;
      if (n.taskKind === 'goto_resource' || n.taskKind === 'harvest') {
        n.taskKind = 'idle';
        n.taskTargetId = null;
      }
      n.anim = 'idle';
      return;
    }
    n.yaw = yaw;
    // ==== WORLD ==== W21: never step past the spot. Fast-forward / catch-up tick 1 s at a time (1.35 m per step); a
    // builder who must get within 0.3 m of the wall overshot it back and forth for ever and the village froze.
    const stride = Math.min(spd * dt, dist);
    n.x += Math.sin(n.yaw) * stride;
    n.z += Math.cos(n.yaw) * stride;
    n.anim = 'walk';
    n.y = ctx.heightAt(n.x, n.z);
    return;
  }

  if (!v) {
    n.anim = 'idle';
    return;
  }

  if (tickDayErrand(n, v, dt)) return; // T-36 WQ2: at the well / hearth / in bed

  if (n.taskKind === 'goto_resource' || n.taskKind === 'harvest') {
    const node = state.resources.find((r) => r.id === n.taskTargetId && r.hp > 0);
    if (!node || Math.hypot(node.x - n.x, node.z - n.z) > 1.6) { // W-C2: out of an axe's reach = no work there
      n.taskKind = 'idle';
      n.taskTargetId = null;
      n.workT = 0;
      n.anim = 'idle'; // T-36 N6: never a frame of 'work' with nothing to work on
      return;
    }
    n.anim = 'work';
    if (n.taskKind !== 'harvest' || !(n.workT && n.workT > 0)) {
      n.workT = WORK_MIN_S + ctx.rng.next() * (WORK_MAX_S - WORK_MIN_S);
    }
    n.taskKind = 'harvest';
    n.workT = (n.workT ?? 0) - dt;
    if (n.workT <= 0) {
      n.workT = 0;
      node.hp = 0;
      node.respawn = 28 + ctx.rng.next() * 36;
      const gy =
        node.kind === 'tree'
          ? gatherYield('tree')
          : node.kind === 'stone'
            ? gatherYield('stone')
            : gatherYield('fiber');
      const amt = Math.max(1, Math.round(gy.amount * productionMul(v.id, gy.key)));
      n.cargo = { resource: gy.key, amount: (n.cargo?.amount ?? 0) + amt };
      n.loads = (n.loads ?? 0) + 1;
      n.taskTargetId = null;
      n.anim = 'idle'; // T-36 N6: the node is down; walking on next frame
      if (n.loads < LOADS_PER_TRIP) {
        const want = node.kind;
        const next = state.resources
          .filter((r) => r.hp > 0 && r.kind === want && r.id !== node.id)
          .map((r) => ({ r, d: Math.hypot(r.x - n.x, r.z - n.z) }))
          .filter((x) => x.d <= WORK_NEAR_M)
          .sort((p, q) => p.d - q.d)[0];
        if (next) {
          n.taskKind = 'goto_resource';
          n.taskTargetId = next.r.id;
          n.tx = next.r.x;
          n.tz = next.r.z;
          return;
        }
      }
      n.taskKind = 'carry_stock';
      n.tx = v.center.x;
      n.tz = v.center.z;
    }
    return;
  }

  if (n.taskKind === 'yard' && n.taskTargetId === SHORE) {
    if ((n.workT ?? 0) < 0) {
      n.anim = 'idle';
      n.workT = Math.min(0, (n.workT ?? 0) + dt);
      return;
    }
    if (!(n.workT && n.workT > 0)) {
      const yaw = ctx.wet ? waterYaw(ctx.wet, n.x, n.z) : null;
      if (yaw === null) {
        // not at the water after all (errand cut short on the way): no fishing on dry land
        n.taskKind = 'idle';
        n.taskTargetId = null;
        n.workT = 0;
        n.anim = 'idle';
        return;
      }
      n.yaw = yaw;
      n.workT = WORK_MIN_S + ctx.rng.next() * (WORK_MAX_S - WORK_MIN_S); // one cast-and-reel, the same 4–8 s beat as other work
    }
    n.anim = 'work';
    n.workT -= dt;
    if (n.workT <= 0) {
      n.workT = -2; // a short break to rebait, then the next decision
      if (dayErrand(n, v, state.timeOfDay ?? 0.38, ctx.wet, state.weather ?? 'clear')) {
        // WQ2: storm / supper / bed: reel in and go (instead of hoping the council lands in the break)
        n.taskKind = 'idle';
        n.taskTargetId = null;
        n.workT = 0;
        n.anim = 'idle';
        v.councilT = Math.min(v.councilT, 0.4);
      }
    }
    return;
  }

  if (n.taskKind === 'yard') {
    if ((n.workT ?? 0) < 0) {
      n.anim = 'idle';
      n.workT = Math.min(0, (n.workT ?? 0) + dt);
      return;
    }
    n.anim = 'work';
    if (!(n.workT && n.workT > 0)) {
      n.workT = WORK_MIN_S + ctx.rng.next() * (WORK_MAX_S - WORK_MIN_S);
      const spot = yardSpot(v, yardKindOf(n.taskTargetId), ctx.wet ?? undefined); // T-36 N6: face the pile, not the air
      n.yaw = Math.atan2(spot.x - n.x, spot.z - n.z);
    }
    n.workT -= dt;
    if (n.workT <= 0) {
      n.workT = -1.5;
      const want = String(n.taskTargetId ?? 'yard:tree').slice(5);
      if (!YARD_PROFS.has(n.profession) || dayErrand(n, v, state.timeOfDay ?? 0.38, ctx.wet, state.weather ?? 'clear')) {
        // WQ2: also when the day or the weather wants them elsewhere (storm, supper, bed): the council rarely lands in the pause
        v.councilT = Math.min(v.councilT, 0.4);
        // T-36 WQ1: the village gave them another trade meanwhile (a forager became the fisher): free them at once,
        // instead of hoping the council lands in the 1.5 s pause (it often never did)
        n.taskKind = 'idle';
        n.taskTargetId = null;
        n.workT = 0;
        n.anim = 'idle';
      }
      const gy = gatherYield(want === 'stone' ? 'stone' : want === 'fiber' ? 'fiber' : 'tree');
      addStock(v, gy.key, Math.max(1, Math.round(gy.amount * 0.5 * productionMul(v.id, gy.key))));
    }
    return;
  }

  if (n.taskKind === 'carry_stock' && n.cargo) {
    const added = addStock(v, n.cargo.resource, n.cargo.amount);
    if (v.project && added > 0) {
      const k = n.cargo.resource;
      v.project.delivered[k] = (v.project.delivered[k] ?? 0) + Math.min(added, n.cargo.amount);
    }
    n.cargo = null;
    n.loads = 0;
    n.taskKind = 'idle';
    n.anim = 'idle';
    v.councilT = Math.min(v.councilT, 0.4);
    return;
  }

  if (n.taskKind === 'farm') {
    n.anim = 'work';
    if (ctx.rng.next() < dt * 0.4) {
      const gy = gatherYield('farm');
      addStock(v, gy.key, Math.max(1, Math.round(gy.amount * productionMul(v.id, gy.key))));
    }
    return;
  }

  if (n.taskKind === 'build') {
    advanceBuild(v, n, ctx, dt);
    return;
  }

  if (n.taskKind === 'guard' || n.taskKind === 'trade' || n.taskKind === 'care' || n.taskKind === 'child_play') {
    n.anim = n.taskKind === 'guard' ? 'idle' : 'idle';
    return;
  }

  n.anim = 'idle';
  if (String(n.taskTargetId ?? '').startsWith(REST)) {
    const c = restCentre(v); // W-C2c: seated facing the hearth / the middle (the circle talks)
    n.yaw = Math.atan2(c.x - n.x, c.z - n.z);
  }
}

function foodTick(v: VillageState, dt: number) {
  const pop = Math.max(1, v.population.length);
  // Consumption only — production comes from passiveProduce / farms
  const consume = (pop * 0.22 * dt) / DAY_SEC;
  v.stock.food = Math.max(0, v.stock.food - consume);
  recomputeCaps(v);
}

function growthTick(v: VillageState, npcs: NpcState[], ctx: VillageTickCtx, idSeq: { n: number }, dt: number) {
  // Birth / migration — soft housing headroom (+2) so camps can still grow into new houses
  if (
    v.foodDays >= 3 &&
    v.population.length < v.housingCap + 2 &&
    v.morale >= 40 &&
    ctx.rng.next() < dt * 0.009
  ) {
    const id = `n${idSeq.n++}`;
    const isChild = ctx.rng.next() < 0.55;
    const prof: VillageProfession = isChild
      ? 'child'
      : (['farmer', 'lumberjack', 'porter', 'builder'] as VillageProfession[])[Math.floor(ctx.rng.next() * 4)]!;
    const ang = ctx.rng.next() * Math.PI * 2;
    const x = v.center.x + Math.cos(ang) * 4;
    const z = v.center.z + Math.sin(ang) * 4;
    npcs.push({
      id,
      role: isChild ? 'child' : 'migrant',
      mood: 'idle',
      gender: ctx.rng.next() < 0.5 ? 'f' : 'm',
      palette: Math.floor(ctx.rng.next() * 4),
      x,
      y: ctx.heightAt(x, z),
      z,
      yaw: ang,
      homeX: v.center.x,
      homeZ: v.center.z,
      villageId: v.id,
      job: 'wander',
      jobT: 2,
      tx: x,
      tz: z,
      anim: 'idle',
      age: isChild ? 0 : 70,
      cool: 20,
      hp: isChild ? 28 : 55,
      maxHp: isChild ? 28 : 55,
      hostile: false,
      hiredT: 0,
      profession: prof,
      cargo: null,
      taskKind: 'idle',
      taskTargetId: null,
      knockedOutT: 0,
    });
    v.population.push(id);
    pushEvent(v, ctx.simTime, 'birth', `${v.name.ru}: +1 житель`, `${v.name.en}: +1 resident`);
  }

  // Emigration only in deep famine (keeps villages ≥ ~70% start pop in normal runs)
  const famineRate = v.stock.food <= 0 ? 0.05 : 0.008;
  if (v.foodDays < 0.6 && v.population.length > 4 && ctx.rng.next() < dt * famineRate) {
    const leavers = npcs.filter((n) => n.villageId === v.id && n.profession !== 'child' && n.hiredT <= 0 && !isKeeper(n)); // ==== LEAD ==== G-5b
    const leave = leavers[Math.floor(ctx.rng.next() * leavers.length)];
    if (leave) {
      const idx = npcs.indexOf(leave);
      if (idx >= 0) npcs.splice(idx, 1);
      v.population = v.population.filter((id) => id !== leave.id);
      pushEvent(v, ctx.simTime, 'leave', `${v.name.ru}: житель ушёл от голода`, `${v.name.en}: resident left (hunger)`);
      v.morale = Math.max(0, v.morale - 6);
    }
  }

  // Children grow
  for (const n of npcs) {
    if (n.villageId !== v.id) continue;
    n.age += dt;
    if (n.profession === 'child' && n.age > 90) {
      n.profession = (['farmer', 'lumberjack', 'builder', 'porter'] as VillageProfession[])[
        Math.floor(ctx.rng.next() * 4)
      ]!;
      n.role = 'migrant';
    }
  }
}

function tickCaravans(state: GameState, ctx: VillageTickCtx, dt: number) {
  for (const c of state.caravans) {
    const to = state.villages.find((v) => v.id === c.toId);
    const from = state.villages.find((v) => v.id === c.fromId);
    if (!to || !from) {
      c.progress = 1;
      continue;
    }
    const dx = to.center.x - c.x;
    const dz = to.center.z - c.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 3) {
      // deliver
      for (const k of STOCK_KEYS) {
        const amt = c.cargo[k] ?? 0;
        if (amt) addStock(to, k, amt);
      }
      to.relations[from.id] = Math.min(100, (to.relations[from.id] ?? 0) + 8);
      from.relations[to.id] = Math.min(100, (from.relations[to.id] ?? 0) + 8);
      pushEvent(to, ctx.simTime, 'caravan', `Караван из ${from.name.ru} прибыл`, `Caravan from ${from.name.en} arrived`);
      ctx.toast('toast.village_caravan', { from: from.name.ru, to: to.name.ru });
      c.progress = 1;
    } else {
      const spd = c.horse ? 3.2 : 2.2;
      if (!followRoad(c, from, to, spd * (state.worldV === 2 ? paceAt(c, from, to, { heightAt: ctx.heightAt, wet: ctx.wet, weather: state.weather }) : 1) * dt, state.worldV === 2)) { // WORLD MAP-REAL-26/27: keep to the trails (v2), pace by grade, weather, water
        c.yaw = Math.atan2(dx, dz);
        c.x += Math.sin(c.yaw) * spd * dt;
        c.z += Math.cos(c.yaw) * spd * dt;
      }
      c.progress = Math.min(0.99, c.progress + dt * 0.01);
    }
  }
  state.caravans = state.caravans.filter((c) => c.progress < 1);
}

function maybeLaunchCaravan(state: GameState, ctx: VillageTickCtx, idSeq: { n: number }) {
  if (state.caravans.length >= 4) return;
  // A stalled project's missing input outranks general soft-stock deficits; famine outranks both
  type Need = { to: VillageState; key: StockKey; deficit: number; urgent: boolean };
  const needs: Need[] = [];
  const inbound = (to: VillageState, key: StockKey) =>
    state.caravans.reduce((n, c) => n + (c.toId === to.id ? (c.cargo[key] ?? 0) : 0), 0);
  for (const to of state.villages) {
    const short = projectShortage(to);
    for (const key of ['wood', 'food', 'stone', 'fiber', 'hide'] as StockKey[]) {
      const famine = key === 'food' && to.foodDays < 3;
      const stall = short[key] ?? 0;
      const deficit = Math.max(stockDeficit(to, key), stall ? stall + 10 : 0, famine ? 30 : 0);
      if (deficit >= 8 && deficit > inbound(to, key)) needs.push({ to, key, deficit: deficit + (famine ? 40 : 0) + (stall ? 15 : 0), urgent: famine || stall > 0 });
    }
  }
  needs.sort((a, b) => b.deficit - a.deficit);
  for (const need of needs) {
    const keep = need.urgent ? SOFT_STOCK[need.key] * 0.25 : SOFT_STOCK[need.key] * 0.75;
    const from = state.villages
      .filter((v) => v.id !== need.to.id && (v.relations[need.to.id] ?? 0) > -40 && !v.atWar)
      .filter((v) => v.stock[need.key] > keep + 6)
      .sort((a, b) => b.stock[need.key] - a.stock[need.key])[0];
    if (!from) continue;
    if (!need.urgent && ctx.rng.next() > 0.55) continue;
    const floor = need.urgent ? SOFT_STOCK[need.key] * 0.25 : SOFT_STOCK[need.key] * 0.55;
    const amt = Math.min(need.urgent ? 20 : 14, Math.floor(from.stock[need.key] - floor), Math.ceil(need.deficit * 0.7));
    if (amt < 3) continue;
    from.stock[need.key] -= amt;
    const trader = state.npcs.find((n) => n.villageId === from.id && n.profession === 'trader');
    state.caravans.push({
      id: `cv${idSeq.n++}`,
      fromId: from.id,
      toId: need.to.id,
      x: from.center.x,
      z: from.center.z,
      yaw: Math.atan2(need.to.center.x - from.center.x, need.to.center.z - from.center.z),
      cargo: { [need.key]: amt },
      progress: 0,
      members: trader ? [trader.id] : [],
      horse: from.tier !== 'camp',
    });
    pushEvent(from, ctx.simTime, 'caravan_out', `${from.name.ru} отправила караван`, `${from.name.en} sent a caravan`);
    break;
  }
}

function tickRaids(state: GameState, ctx: VillageTickCtx, dt: number) {
  for (const r of state.raids) {
    if (r.phase === 'done') continue;
    const target = state.villages.find((v) => v.id === r.toId);
    const from = state.villages.find((v) => v.id === r.fromId);
    if (!target || !from) {
      r.phase = 'done';
      continue;
    }
    if (r.phase === 'march') {
      const dx = target.center.x - r.x;
      const dz = target.center.z - r.z;
      const dist = Math.hypot(dx, dz);
      r.yaw = Math.atan2(dx, dz);
      if (dist < 4) r.phase = 'fight';
      else {
        r.x += Math.sin(r.yaw) * 2.6 * dt;
        r.z += Math.cos(r.yaw) * 2.6 * dt;
      }
    } else if (r.phase === 'fight') {
      const def = Math.max(1, target.guards + 1);
      const atk = Math.max(1, r.strength);
      r.strength -= def * 0.35 * dt;
      // defenders suffer morale/threat
      target.threat = Math.min(100, target.threat + dt * 4);
      if (r.strength <= r.maxStrength * 0.5) {
        r.phase = 'retreat';
        pushEvent(target, ctx.simTime, 'raid_repel', `${target.name.ru} отбила набег`, `${target.name.en} repelled a raid`);
        ctx.toast('toast.village_raid_repel', { name: target.name.ru });
      } else if (r.strength > 0 && ctx.rng.next() < dt * 0.2) {
        // attacker winning check
        if (atk > def * 1.2) r.phase = 'loot';
      }
      // knockouts / deaths
      for (const id of r.members) {
        const n = state.npcs.find((x) => x.id === id);
        if (!n) continue;
        if (ctx.rng.next() < dt * 0.05) {
          if (ctx.familyMode || !ctx.hardcore) {
            n.knockedOutT = 25;
            n.anim = 'idle';
          } else {
            n.hp = 0;
          }
        }
      }
    } else if (r.phase === 'loot') {
      const lootKeys: StockKey[] = ['wood', 'food', 'stone', 'coins', 'goods'];
      for (const k of lootKeys) {
        const take = Math.min(target.stock[k], Math.floor(4 + ctx.rng.next() * 6));
        target.stock[k] -= take;
        from.stock[k] += take;
      }
      // damage a building (no fire in family)
      const b = target.buildings.find((x) => x.stage === 'done' && !(x.landmark && ctx.familyMode));
      if (b) {
        applyBuildingDamage(b, ctx.familyMode ? 15 : 35, ctx.familyMode);
        if (!ctx.familyMode && ctx.hardcore && !b.landmark && ctx.rng.next() < 0.3) {
          b.stage = 'walls';
          b.progress = 0.4;
        }
      }
      target.morale = Math.max(0, target.morale - 12);
      from.morale = Math.min(100, from.morale + 6);
      target.relations[from.id] = Math.max(-100, (target.relations[from.id] ?? 0) - 25);
      from.relations[target.id] = Math.max(-100, (from.relations[target.id] ?? 0) - 10);
      pushEvent(target, ctx.simTime, 'raid', `${from.name.ru} напал на ${target.name.ru}`, `${from.name.en} raided ${target.name.en}`);
      ctx.toast('toast.village_raid', { from: from.name.ru, to: target.name.ru });
      r.phase = 'retreat';
      r.truceUntil = ctx.simTime + DAY_SEC * 2;
    } else if (r.phase === 'retreat') {
      const dx = from.center.x - r.x;
      const dz = from.center.z - r.z;
      const dist = Math.hypot(dx, dz);
      r.yaw = Math.atan2(dx, dz);
      if (dist < 3) r.phase = 'done';
      else {
        r.x += Math.sin(r.yaw) * 2.8 * dt;
        r.z += Math.cos(r.yaw) * 2.8 * dt;
      }
    }
  }
  // cleanup dead NPCs in hardcore
  if (!ctx.familyMode && ctx.hardcore) {
    state.npcs = state.npcs.filter((n) => n.hp > 0);
    for (const v of state.villages) {
      v.population = v.population.filter((id) => state.npcs.some((n) => n.id === id));
    }
  }
  state.raids = state.raids.filter((r) => r.phase !== 'done');
}

function maybeLaunchRaid(state: GameState, ctx: VillageTickCtx, idSeq: { n: number }) {
  if (state.raids.length >= 2) return;
  for (const from of state.villages) {
    if (from.foodDays >= 2.5) continue;
    for (const to of state.villages) {
      if (to.id === from.id) continue;
      const rel = from.relations[to.id] ?? 0;
      if (rel > -35) continue;
      if (ctx.simTime < (state.raids.find((r) => r.fromId === from.id)?.truceUntil ?? 0)) continue;
      if (ctx.rng.next() > 0.2) continue;
      const guards = state.npcs.filter((n) => n.villageId === from.id && (n.profession === 'guard' || n.profession === 'hunter')).slice(0, 5);
      const strength = 4 + guards.length * 2 + from.guards;
      state.raids.push({
        id: `rd${idSeq.n++}`,
        fromId: from.id,
        toId: to.id,
        x: from.center.x,
        z: from.center.z,
        yaw: 0,
        strength,
        maxStrength: strength,
        phase: 'march',
        members: guards.map((g) => g.id),
        truceUntil: 0,
      });
      pushEvent(from, ctx.simTime, 'raid_out', `${from.name.ru} идёт войной на ${to.name.ru}`, `${from.name.en} marches on ${to.name.en}`);
      ctx.toast('toast.village_war', { from: from.name.ru, to: to.name.ru });
      return;
    }
  }
}

function aggregateVillage(v: VillageState, state: GameState, ctx: VillageTickCtx, dt: number, idSeq: { n: number }) {
  // Fast abstract tick for far villages (food/passive already applied each frame in tickVillages)
  rebalanceProfessions(
    v,
    state.npcs.filter((n) => n.villageId === v.id && n.knockedOutT <= 0),
    ctx.rng,
    villageShore(v, ctx),
  );
  openProject(v, ctx, idSeq);
  if (v.project) {
    const b = v.buildings.find((x) => x.id === v.project!.buildingId);
    if (b && b.stage !== 'done') {
      const builders = state.npcs.filter((n) => n.villageId === v.id && n.profession === 'builder' && n.knockedOutT <= 0).length;
      const dummy = { x: b.x, z: b.z, anim: 'build', taskKind: 'build', tx: b.x, tz: b.z } as NpcState;
      // Offscreen labour: each builder contributes ~35% of the elapsed time; one stage per 5 s of labour
      const swings = Math.min(6, Math.floor((dt * 0.35 * Math.max(1, builders)) / 5));
      for (let i = 0; i < swings && v.project; i++) {
        const before = `${b.stage}:${b.progress}`;
        advanceBuild(v, dummy, ctx, 5);
        if (v.project && `${b.stage}:${b.progress}` === before) break;
      }
    }
  }
  growthTick(v, state.npcs, ctx, idSeq, dt * 0.65);
  const tier = evaluateTier(v);
  if (tier !== v.tier) {
    v.tier = tier;
    pushEvent(v, ctx.simTime, 'tier', `${v.name.ru} → ${tier}`, `${v.name.en} → ${tier}`);
  }
  recomputeCaps(v);
}

/** Repair damaged buildings from stock — never drain below soft wood floor. */
function repairTick(v: VillageState, dt: number) {
  for (const b of v.buildings) {
    if (b.hp >= b.maxHp) continue;
    if (v.stock.wood < SOFT_STOCK.wood * 0.35 && v.stock.stone < 2) continue;
    if (v.stock.wood > SOFT_STOCK.wood * 0.35) {
      v.stock.wood -= 0.03 * dt;
      b.hp = Math.min(b.maxHp, b.hp + 2 * dt);
    }
  }
}

export interface VillageSeqs {
  build: number;
  npc: number;
  caravan: number;
  raid: number;
}

export function makeVillageSeqs(npcCount: number, buildingCount: number): VillageSeqs {
  return {
    npc: Math.max(500, npcCount + 10),
    build: Math.max(1000, buildingCount + 10),
    caravan: 1,
    raid: 1,
  };
}

export function tickVillages(state: GameState, dt: number, ctx: VillageTickCtx, seqs: VillageSeqs) {
  if (!state.villages?.length) return;
  const buildIdSeq = { n: seqs.build };
  const npcIdSeq = { n: seqs.npc };
  const caravanIdSeq = { n: seqs.caravan };
  const raidIdSeq = { n: seqs.raid };

  // Limit visible agent simulation
  const nearIds = new Set<string>();
  for (const v of state.villages) {
    const d = Math.hypot(v.center.x - ctx.playerPos.x, v.center.z - ctx.playerPos.z);
    if (d < NEAR_M) nearIds.add(v.id);
  }

  let visible = 0;
  for (const v of state.villages) {
    const near = nearIds.has(v.id);
    v.councilT -= dt;
    v.aggregateT -= dt;

    foodTick(v, dt);
    if ((v.buildRestT ?? 0) > 0) v.buildRestT = Math.max(0, (v.buildRestT ?? 0) - dt);
    repairTick(v, dt);
    // Always accrue profession yields so near/far stay above consumption
    passiveProduce(v, state.npcs, dt);

    if (near) {
      if (v.councilT <= 0) {
        v.councilT = COUNCIL_EVERY;
        assignCouncil(v, state.npcs, state.resources, ctx, buildIdSeq, state.timeOfDay ?? 0.38, state.weather ?? 'clear');
      }
      const members = state.npcs.filter((n) => n.villageId === v.id);
      for (const n of members) {
        if (visible >= VISIBLE_NPC_CAP) break;
        visible++;
        tickNpcNear(n, v, state, ctx, dt);
      }
      // W-C2: whoever was working a node another villager felled later this tick stops now (no frame of air-chopping)
      for (const n of members) if (n.anim === 'work' && n.taskKind === 'harvest' && !state.resources.some((r) => r.id === n.taskTargetId && r.hp > 0)) n.anim = 'idle';
      growthTick(v, state.npcs, ctx, npcIdSeq, dt);
    } else if (v.aggregateT <= 0) {
      v.aggregateT = AGG_EVERY;
      aggregateVillage(v, state, ctx, AGG_EVERY, buildIdSeq);
    }

    const tier = evaluateTier(v);
    if (tier !== v.tier) {
      v.tier = tier;
      pushEvent(v, ctx.simTime, 'tier', `${v.name.ru} → ${tier}`, `${v.name.en} → ${tier}`);
      ctx.toast('toast.village_tier', { name: v.name.ru, tier });
    }
    // rivalry from resource pressure
    if (v.foodDays < 2) {
      for (const o of state.villages) {
        if (o.id === v.id) continue;
        v.relations[o.id] = Math.max(-100, (v.relations[o.id] ?? 0) - dt * 0.15);
      }
      v.threat = Math.min(100, v.threat + dt * 0.2);
    } else {
      v.threat = Math.max(0, v.threat - dt * 0.05);
    }
  }

  maybeLaunchCaravan(state, ctx, caravanIdSeq);
  tickCaravans(state, ctx, dt);
  maybeLaunchRaid(state, ctx, raidIdSeq);
  tickRaids(state, ctx, dt);

  seqs.build = buildIdSeq.n;
  seqs.npc = npcIdSeq.n;
  seqs.caravan = caravanIdSeq.n;
  seqs.raid = raidIdSeq.n;

  // Sync legacy builds list stages for world view (native buildings)
  syncNativeBuilds(state);
}

function syncNativeBuilds(state: GameState) {
  const keepPlayer = state.builds.filter((b) => !b.native);
  const native: typeof state.builds = [];
  for (const v of state.villages) {
    for (const b of v.buildings) {
      const idMap: Record<string, string> = {
        house: 'wall',
        warehouse: 'crate',
        field: 'pen',
        workshop: 'workbench',
        forge: 'furnace',
        hall: 'roof',
        market: 'crate',
        palisade: 'wall',
        gate: 'gate',
        tower: 'wall',
        hearth: 'foundation',
        shrine: 'foundation',
        well: 'foundation',
        pier: 'foundation',
      };
      native.push({
        uid: b.id,
        id: (idMap[b.type] ?? 'foundation') as (typeof state.builds)[0]['id'],
        mat: b.type === 'forge' || b.type === 'tower' ? 'stone' : 'wood',
        x: b.x,
        y: 0,
        z: b.z,
        rot: b.rot,
        native: true,
        stage: b.stage,
        villageBuildingType: b.type,
      });
    }
  }
  // height fill later by host if needed
  state.builds = [...keepPlayer, ...native];
}

export function marketQuote(v: VillageState, key: StockKey, priceBonus = 0): number {
  if (key === 'coins') return 1;
  const base = priceFor(v.stock, key as 'wood' | 'stone' | 'fiber' | 'food' | 'hide' | 'tools' | 'goods');
  return priceBonus ? Math.max(1, Math.round(base * (1 - priceBonus))) : base;
}

export function deliverToProject(v: VillageState, delivered: Partial<VillageStock>, mul = 1): boolean {
  if (!v.project) return false;
  for (const k of STOCK_KEYS) {
    const n = Math.round((delivered[k] ?? 0) * mul);
    if (n <= 0) continue;
    v.project.delivered[k] = (v.project.delivered[k] ?? 0) + n;
  }
  return true;
}

export function playerTrade(
  v: VillageState,
  side: 'buy' | 'sell',
  key: StockKey,
  amount: number,
  playerCoins: { coins: number },
  playerInvAdd: (key: StockKey, n: number) => void,
  playerInvTake: (key: StockKey, n: number) => boolean,
  priceBonus = 0,
  unitMul = 1,
): boolean {
  if (key === 'coins' || amount <= 0) return false;
  const unit = priceFor(v.stock, key as 'wood') * unitMul;
  if (side === 'buy') {
    const cost = Math.max(1, Math.round(unit * (1 - priceBonus) * amount));
    if (playerCoins.coins < cost || v.stock[key] < amount) return false;
    playerCoins.coins -= cost;
    v.stock[key] -= amount;
    v.stock.coins += cost;
    playerInvAdd(key, amount);
    v.relations.player = Math.min(100, (v.relations.player ?? 0) + 1);
    return true;
  }
  if (!playerInvTake(key, amount)) return false;
  const gain = Math.round(unit * amount * (1.15 + priceBonus));
  addStock(v, key, amount);
  v.stock.coins = Math.max(0, v.stock.coins - gain);
  playerCoins.coins += gain;
  v.relations.player = Math.min(100, (v.relations.player ?? 0) + 2);
  return true;
}

/** Catch-up sim after offline (cap 3 game days). */
export function catchUpVillages(state: GameState, offlineSec: number, ctx: VillageTickCtx, seqs: VillageSeqs) {
  const cap = DAY_SEC * 3;
  const sim = Math.min(cap, Math.max(0, offlineSec));
  const step = 2;
  for (let t = 0; t < sim; t += step) {
    tickVillages(state, step, { ...ctx, simTime: ctx.simTime + t }, seqs);
  }
}

export function hashVillages(state: GameState): string {
  const payload = {
    villages: state.villages.map((v) => ({
      id: v.id,
      tier: v.tier,
      stock: v.stock,
      pop: v.population.length,
      buildings: v.buildings.map((b) => ({ id: b.id, type: b.type, stage: b.stage, progress: +b.progress.toFixed(3) })),
      project: v.project,
      morale: +v.morale.toFixed(2),
      foodDays: +v.foodDays.toFixed(3),
    })),
    caravans: state.caravans.map((c) => ({ id: c.id, from: c.fromId, to: c.toId, cargo: c.cargo })),
    raids: state.raids.map((r) => ({ id: r.id, from: r.fromId, to: r.toId, phase: r.phase, s: +r.strength.toFixed(2) })),
    npcs: state.npcs
      .map((n) => ({
        id: n.id,
        v: n.villageId,
        p: n.profession,
        cargo: n.cargo,
        task: n.taskKind,
      }))
      .sort((a, b) => (a.id < b.id ? -1 : 1)),
  };
  const s = JSON.stringify(payload);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

export function fastForwardDays(state: GameState, days: number, ctx: VillageTickCtx, seqs: VillageSeqs) {
  const total = Math.max(0, days) * DAY_SEC;
  const step = 1;
  for (let t = 0; t < total; t += step) {
    state.simTime += step;
    ctx.simTime = state.simTime;
    tickVillages(state, step, ctx, seqs);
  }
}

export { DAY_SEC, BUILD_STAGES };
export type { BuildStage };

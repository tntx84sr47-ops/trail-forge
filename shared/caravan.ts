/**
 * LEAD G-8a — CARAVANS (GUILD-ECONOMY-1 §4.8, economy half): a cart carries bulk, it does not teleport it. A hitched cart with goods on it
 * slows its hauler by the LOAD (a full cart -30 %) and by the ROAD WEATHER: rain and storm slow every haul, and off the road (v2 world)
 * rain turns the ground to mud (an extra -12 %). Empty carts and walkers without a cart are never slowed. Far villages already pay more
 * for the same goods (market.ts routeFactor on trade packs, freight quotes by road metres); this file is the cost side of that trade-off.
 * Pure and read-only: no state is written, nothing saved, nothing minted. Road quality data stays WORLD's (`world2.roadAt`);
 * Hardcore road bandits stay COMBAT's and are not part of this.
 */
import type { GameState } from './types.ts';
import { hasCartNear } from './market.ts';
import { CART_CAPACITY, cargoCount } from './trade-route.ts';
import { courierEase, courierRank } from './courier.ts';

/** Speed factor by weather while hauling. */
export const CARAVAN_WEATHER: Readonly<Record<GameState['weather'], number>> = { clear: 1, fog: 0.95, rain: 0.88, storm: 0.75 };
/** Extra factor off the road in rain or storm (mud). Only where the world has roads (v2). */
export const CARAVAN_MUD = 0.88;
/** A full cart slows by this much (linear in the load). */
export const CARAVAN_BULK = 0.3;
/** Never slower than this, so a loaded cart in a storm still gets home. */
export const CARAVAN_FLOOR = 0.55;
/** A point counts as on the road when the road blend weight is above this (same threshold the world uses for "road"). */
export const ROAD_ON = 0.3;

export interface CaravanInfo {
  /** A hitched cart with goods is near the member: the slowdown applies. */
  hauling: boolean;
  load: number;
  cap: number;
  weather: GameState['weather'];
  /** Factor from the load (1 empty, 0.7 full). */
  loadMul: number;
  /** Factor from weather and mud (1 in clear weather on the road). */
  roadMul: number;
  /** loadMul * roadMul, clamped to CARAVAN_FLOOR..1; 1 when not hauling. */
  mul: number;
  mud: boolean;
}

/** `onRoad`: true / false on a world with roads, undefined where there is no road data (world v1: no mud rule). */
export function caravanInfo(state: GameState, pid: string = state.activeId, onRoad?: boolean): CaravanInfo {
  const load = cargoCount(state.cart ?? null);
  const hauling = load > 0 && hasCartNear(state, pid);
  const weather = state.weather ?? 'clear';
  const wet = weather === 'rain' || weather === 'storm';
  const mud = wet && onRoad === false;
  const loadMul = 1 - CARAVAN_BULK * Math.min(1, load / CART_CAPACITY);
  const roadMul = (CARAVAN_WEATHER[weather] ?? 1) * (mud ? CARAVAN_MUD : 1);
  // G-8b: a seasoned courier takes a share of the slowdown off (rank 5 = 40 %)
  const raw = Math.max(CARAVAN_FLOOR, loadMul * roadMul);
  const mul = hauling ? 1 - (1 - raw) * (1 - courierEase(courierRank(state, pid))) : 1;
  return { hauling, load, cap: CART_CAPACITY, weather, loadMul, roadMul, mul, mud };
}

/** The walking / riding speed factor of a member who hauls a loaded cart (1 otherwise). */
export const caravanSpeedMul = (state: GameState, pid: string = state.activeId, onRoad?: boolean): number => caravanInfo(state, pid, onRoad).mul;

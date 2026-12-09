/**
 * LEAD G-8a (Guild economy, "carts carry bulk, slower in rain; weather is the risk"): the speed a rider keeps while towing the
 * family cart. Two honest causes, both pure: the LOAD (a full cart costs a quarter of the speed) and the WEATHER (mud in rain,
 * a slick road in a storm, shorter sight in fog). Nothing is lost, nothing breaks: the trip is only slower, so a long haul is a
 * decision (Family and Classic stay calm). Distance already pays through market.ts routeFactor, so it is not repeated here.
 * Applies only to the player riding the very horse the cart is hitched to; no cart, no change.
 */
import type { GameState } from './types.ts';
import { CART_CAPACITY, cargoCount } from './trade-route.ts';

/** Speed kept in each weather while towing (1 = unchanged). */
export const WEATHER_TOW_MUL: Record<GameState['weather'], number> = { clear: 1, fog: 0.95, rain: 0.88, storm: 0.78 };
/** A completely full cart keeps this share of the speed; the loss grows with the cargo. */
export const FULL_LOAD_MUL = 0.75;
/** Never slower than this, whatever the weather and load. */
export const HAUL_FLOOR = 0.55;

/** Load part alone: 1 for an empty cart, FULL_LOAD_MUL for a full one. */
export function loadTowMul(cargo: number): number {
  const k = Math.max(0, Math.min(1, cargo / CART_CAPACITY));
  return 1 - (1 - FULL_LOAD_MUL) * k;
}

/** Speed multiplier for a rider towing a cart; 1 when not riding the hitched horse. */
export function cartHaulMul(state: GameState, ridden: { id: string } | null | undefined): number {
  const c = state.cart;
  if (!c?.hitchedHorseId || !ridden || ridden.id !== c.hitchedHorseId) return 1;
  const w = WEATHER_TOW_MUL[state.weather] ?? 1;
  return Math.max(HAUL_FLOOR, w * loadTowMul(cargoCount(c)));
}

/** A short reason for the HUD / toast when the haul is clearly slowed: 'storm' | 'rain' | 'fog' | 'load' | null. */
export function haulSlowReason(state: GameState, ridden: { id: string } | null | undefined): 'storm' | 'rain' | 'fog' | 'load' | null {
  if (cartHaulMul(state, ridden) >= 0.97) return null;
  if (state.weather !== 'clear' && WEATHER_TOW_MUL[state.weather] <= loadTowMul(cargoCount(state.cart!))) return state.weather;
  return state.weather === 'clear' || loadTowMul(cargoCount(state.cart!)) < WEATHER_TOW_MUL[state.weather] ? 'load' : state.weather;
}

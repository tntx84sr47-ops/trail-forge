/**
 * GFX-41 (ITEMS/GFX): the stall's till shows its takings. An open player stall (G-5 `b.shop`) keeps the coins buyers
 * paid in `shop.till` until the owner empties it (shopTill / shopClose). That money was only a number in the shop panel.
 * Now a small iron-banded cash box stands on a stool before the stall: its lid is shut while the till is empty and
 * thrown open when there is money in it, with a coin heap that grows with the takings (log scale). Pure model.
 */
import type { PlacedBuild } from '@shared/types.ts';
import { isContainer } from '@shared/container.ts';

type Shop = { till?: number };
/** Stalls with a till drawn at once (the nearest), and coins drawn per till at most. */
export const TILLS_MAX = 6;
export const COINS_MAX = 12;
/** The cash box: size (m), where its stool stands (crate-local, front = +z, the crate is 0.9 m) and the stool height (out of the grass). */
export const TILL_BOX = { w: 0.26, h: 0.12, d: 0.18, x: 0.3, z: 0.7, lift: 0.46 } as const;
/** Coin: radius and thickness (m). */
export const COIN = { r: 0.026, t: 0.007 } as const;

export type TillStall = { b: PlacedBuild; till: number };

/** Coins in the heap: none for an empty till, 1 at 1 coin, ~7 at 50, COINS_MAX from ~400 on. */
export function coinsFor(till: number): number {
  if (!(till > 0)) return 0;
  return Math.max(1, Math.min(COINS_MAX, Math.round(1 + 1.6 * Math.log2(1 + till) - 1.6)));
}

/** The nearest open player stalls within `near` metres, at most TILLS_MAX. */
export function tillsNear(builds: ReadonlyArray<PlacedBuild>, focus: { x: number; z: number }, near: number): TillStall[] {
  const out: (TillStall & { d: number })[] = [];
  for (const b of builds) {
    const shop = (b as { shop?: Shop }).shop;
    if (!shop || b.native || !isContainer(b) || (b.stage && b.stage !== 'done')) continue;
    const d = Math.hypot(b.x - focus.x, b.z - focus.z);
    if (d < near) out.push({ b, till: Math.max(0, Math.floor(Number(shop.till) || 0)), d });
  }
  out.sort((a, c) => a.d - c.d || a.b.uid.localeCompare(c.b.uid));
  return out.slice(0, TILLS_MAX).map(({ b, till }) => ({ b, till }));
}

/**
 * Coin i of n, box-local (origin at the box's floor centre): a layer on the coin bed half up the box, then a little heap
 * rising over the rim.
 * Fixed per (i, n), so the heap only grows when coins come in.
 */
export function coinAt(i: number, n: number): { x: number; y: number; z: number; tilt: number } {
  const layer = [
    [-0.07, -0.04], [0, -0.045], [0.07, -0.035], [-0.065, 0.035], [0.005, 0.04], [0.07, 0.04],
  ];
  if (i < layer.length) {
    const [x, z] = layer[i]!;
    return { x: x!, y: 0.075 + (i % 2) * 0.005, z: z!, tilt: ((i * 37) % 7) * 0.04 }; // on a bed of coins half up the box
  }
  const k = i - layer.length;
  const a = k * 2.4;
  const r = 0.045 * (1 - k / Math.max(1, n - layer.length + 1));
  return { x: Math.cos(a) * r, y: 0.085 + k * 0.011, z: Math.sin(a) * r, tilt: 0.15 + (k % 3) * 0.12 };
}

export function tillKey(list: ReadonlyArray<TillStall>): string {
  return list.map(({ b, till }) => `${b.uid}@${b.x.toFixed(2)},${b.y.toFixed(2)},${b.z.toFixed(2)},${b.rot.toFixed(2)}=${coinsFor(till)}`).join('|');
}

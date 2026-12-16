/**
 * LIVEOPS — every site the LIVEOPS world layers place on a v2 world, in one list (pure, no three.js): the fire scars,
 * the woodcraft hearths, cuttings and bee yards, the quarries, the folds, the shielings (with their peat banks and
 * cairns), the beacons, the old stones,
 * the ruins and the hay meadows, each as a circle (x, z, r). A new layer keeps clear of `all` instead of re-running the
 * chain itself; computed once per (env, seed, trees) and cached. The chain and the radii are those the layers'
 * renderers use (beacons.ts, ancient.ts, ruins.ts, haymaking.ts), so what this returns is what is drawn.
 */
import type { TreeIndex } from './windthrow-model.ts';
import { burns } from './burns-model.ts';
import { beeYards, cuttings, hearths, type WoodEnv } from './woodcraft-model.ts';
import { folds, quarries } from './quarry-model.ts';
import { cairns, peatBanks, shielings, type Shieling } from './shielings-model.ts';
import { beacons } from './beacons-model.ts';
import { monuments } from './ancient-model.ts';
import { ruinR, ruins } from './ruins-model.ts';
import { meadows, type Meadow } from './haymaking-model.ts';
import type { Field } from './fields-model.ts';

export interface Site { x: number; z: number; r: number }

export interface LiveopsSites {
  /** Every site as a circle. */
  all: Site[];
  shielings: Shieling[];
  meadows: Meadow[];
}

const cache = new WeakMap<WoodEnv, WeakMap<TreeIndex, Map<string, LiveopsSites>>>();

export function liveopsSites(env: WoodEnv, seed: number, trees: TreeIndex, fields: readonly Field[] = []): LiveopsSites {
  let byTrees = cache.get(env);
  if (!byTrees) cache.set(env, (byTrees = new WeakMap()));
  let byKey = byTrees.get(trees);
  if (!byKey) byTrees.set(trees, (byKey = new Map()));
  const key = `${seed}|${fields.length}`;
  const hit = byKey.get(key);
  if (hit) return hit;
  const scars = burns(env, seed, trees).map((b) => ({ x: b.x, z: b.z, r: b.r * 1.3 }));
  const hs = hearths(env, seed, trees, scars);
  const cs = cuttings(env, seed, trees, [...hs, ...scars]);
  const ys = beeYards(env, seed, trees, [...hs, ...cs, ...scars]);
  const sites = [...hs, ...cs, ...ys].map((s) => ({ x: s.x, z: s.z, r: 10 }));
  const qs = quarries(env, seed, trees, [...scars, ...sites]).map((q) => ({ x: q.x, z: q.z, r: 22 }));
  const fs = folds(env, seed, trees, [...scars, ...sites, ...qs]).map((f) => ({ x: f.x, z: f.z, r: 10 }));
  const sh = shielings(env, seed, trees, [...scars, ...sites, ...qs, ...fs]);
  const ss = sh.map((s) => ({ x: s.x, z: s.z, r: 14 }));
  // the shielings' peat banks (each a cut up to 13 m long) and the cairns on the way up
  const pb = peatBanks(env, seed, sh, trees).map((b) => ({ x: b.x, z: b.z, r: b.len / 2 + 3 }));
  const cn = cairns(env, sh, trees).map((c) => ({ x: c.x, z: c.z, r: 2.5 }));
  const bs = beacons(env, seed, trees, [...scars, ...sites, ...qs, ...fs, ...ss]).map((b) => ({ x: b.x, z: b.z, r: 12 }));
  const ms = monuments(env, seed, trees, [...scars, ...sites, ...qs, ...fs, ...ss, ...bs]).map((m) => ({ x: m.x, z: m.z, r: m.r + 6 }));
  const rs = ruins(env, seed, trees, [...scars, ...sites, ...qs, ...fs, ...ss, ...bs, ...ms]).map((r) => ({ x: r.x, z: r.z, r: ruinR(r.kind) + 2 }));
  const mw = meadows(env, seed, fields, trees, [...scars, ...sites, ...qs, ...fs]);
  const mws = mw.map((m) => ({ x: m.x, z: m.z, r: Math.hypot(m.len, m.wid) / 2 + 4 }));
  const out: LiveopsSites = { all: [...scars, ...sites, ...qs, ...fs, ...ss, ...pb, ...cn, ...bs, ...ms, ...rs, ...mws], shielings: sh, meadows: mw };
  byKey.set(key, out);
  return out;
}

/**
 * ITEMS E12 — headless economic soak. Runs the economy only (village simulation, counter market, exchange with village
 * orders, production jobs, work orders) on a fast 2 s clock, for many sim hours, with scripted players that act only
 * through real commands (RoomSim.command). Movement, combat and rendering are not simulated; player gathering is a MODEL
 * (fixed units per hour added to the bag), labelled as such in the report.
 *
 * Reports per run: basket price index (CPI), village treasuries, stockout share, trade fill rate, novice income, coin
 * concentration, coin / goods sources and sinks (ledger deltas) and invariant violations. Async: yields to the event loop.
 */
import { RoomSim } from '../server/world/room-sim.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { createRng } from '../shared/rng.ts';
import { makeVillageSeqs, tickVillages } from '../shared/villages/sim.ts';
import { tickMarket, villageMarket, midAt, TRADE_KEYS, STOCK_ITEM, type TradeKey } from '../shared/market.ts';
import { sellableAmount, traderPay } from '../shared/economy.ts';
import { buyQuote, MAX_MARKET_BONUS } from '../shared/market.ts';
import { TRADER_WISHES } from '../shared/trade-route.ts';
import { addItem, itemQty } from '../shared/inventory.ts';
import { checkInvariants, ledger, ledgerDiff } from '../shared/invariants.ts';
import { exchangeHubs } from '../shared/orderbook.ts';
import type { GameState } from '../shared/types.ts';

export type Scenario = 'none' | 'solo' | 'coop' | 'oversupply' | 'whale' | 'stress' | 'mature' | 'mixed' | 'crafter' | 'master' | FamilyScenario;
/** I-C7 Family-world patterns: everyone joined but nobody acts; a wasteful player who buys and dumps back at a loss; a
 *  child who sells everything and buys nothing; a child who buys everything and sells nothing. */
export type FamilyScenario = 'fam_absent' | 'fam_waste' | 'fam_sellall' | 'fam_buyall';
export const FAMILY_SCENARIOS: FamilyScenario[] = ['fam_absent', 'fam_waste', 'fam_sellall', 'fam_buyall'];
export const SCENARIOS: Scenario[] = ['none', 'solo', 'coop', 'oversupply', 'whale', 'stress', 'mature', 'mixed', 'crafter', 'master'];

export interface EconOpts {
  seed: number;
  scenario: Scenario;
  hours: number;
  /** MODEL: wood a gathering player brings per hour (stone is half). */
  gatherPerHour?: number;
  yieldEvery?: number;
}
export interface EconReport {
  seed: number;
  scenario: Scenario;
  hours: number;
  /** Basket of the 7 trade keys (mid price, all villages): start, end, min, max (end / start = CPI). */
  cpi: { start: number; end: number; min: number; max: number };
  treasury: { start: number; end: number; min: number };
  /** Share of village-hours with nothing sellable, per key. */
  stockout: Record<string, number>;
  /** Player trade commands that went through / were sent. */
  fill: { ok: number; sent: number };
  /** Result toasts of player commands, by key (why trades failed or went through). */
  outcomes: Record<string, number>;
  /** Coins paid by the wandering traders (a faucet: they pay baseValue × 0.9 for any amount) vs. by village counters. */
  sources: { trader: number; counter: number; resale: number };
  /** I7b (crafter / master): graded items crafted and sold, by grade 0..4. */
  graded: { crafted: number; sold: number; byGrade: number[] };
  /** Village-hour-keys where buying 10 units at the counter (best relation) costs less than a trader pays for them (wish
   *  bonus included): a deterministic zero-input coin loop if > 0. */
  arbitrage: number;
  /** Sawmill sites the players use, sampled every 60 s: share of samples with a job running / blocked (storage full) / idle
   *  (no crew) / no job at all. */
  sawmill: { running: number; blocked: number; idle: number; empty: number };
  /** Coins per hour earned by the first player (a novice who only gathers and sells). */
  noviceIncome: number;
  /** Largest share of all coins held by one account (players + villages). */
  concentration: number;
  /** Net change over the run (positive = created, negative = destroyed), coins and units per item. */
  net: { coins: number; units: Record<string, number> };
  violations: number;
  firstViolation?: string;
  /** I-C7: lowest / highest mid price per trade key over all villages and hours (never 0, never infinite). */
  priceRange: Record<string, { min: number; max: number }>;
  /** I-C7: counter trades (player ⇄ village) that changed the ledger: goods or coins minted or destroyed by a trade. */
  minted: number;
  firstMint?: string;
  /** Wall-clock ms for the run. */
  ms: number;
}

const acc = (s: GameState, id: string) => (id === s.activeId ? s : (s.slices[id] as unknown as GameState));
const basket = (s: GameState): number => {
  let sum = 0;
  for (const v of s.villages) {
    const m = villageMarket(s, v.id)!;
    for (const k of TRADE_KEYS) sum += midAt(m, k, m.stock[k]);
  }
  return sum;
};
const coinsAll = (s: GameState, ids: string[]) => {
  const out: number[] = ids.map((id) => acc(s, id).coins);
  for (const v of s.villages) out.push(v.stock.coins);
  return out;
};

export async function soakEconomy(o: EconOpts): Promise<EconReport> {
  const t0 = Date.now();
  const yieldEvery = o.yieldEvery ?? 500;
  const G = o.gatherPerHour ?? 240;
  const r = new RoomSim({ seed: o.seed });
  const players: string[] = [];
  const n = { none: 0, solo: 1, stress: 1, coop: 3, oversupply: 3, whale: 2, mature: 3, mixed: 1, crafter: 1, master: 1, fam_absent: 3, fam_waste: 1, fam_sellall: 1, fam_buyall: 1 }[o.scenario];
  for (let i = 0; i < n; i++) {
    const id = ['p1', 'p2', 'p3'][i]!;
    r.join(id, { profile: i === 2 ? 'child' : 'adult', char: 'hero' } as never);
    players.push(id);
  }
  if (!players.length) r.join('watcher', { profile: 'adult', char: 'hero' }); // a room needs someone; this one never acts
  const s = r.game.state;
  s.familyMode = true;
  if (o.scenario === 'stress') for (const v of s.villages) v.stock.coins = 0;
  if (o.scenario === 'whale') acc(s, players[0]!).coins = 1_000_000;
  if (o.scenario === 'fam_buyall' || o.scenario === 'fam_waste') acc(s, players[0]!).coins = 100_000; // pocket money that never runs dry
  const hubs = exchangeHubs(s);
  const ctxH = createHeightContext(o.seed, s.mapId, (s as { worldV?: 1 | 2 }).worldV ?? 1);
  const rng = createRng(o.seed ^ 0x51a11a6e);
  const seqs = makeVillageSeqs(s.npcs.length + 1000, s.villages.reduce((a, v) => a + v.buildings.length, 0) + 1000);
  const events: never[] = [];
  const env = { events, bagCap: () => Infinity } as never;
  const ids = players.length ? players : ['watcher'];

  const L0 = ledger(s);
  const b0 = basket(s);
  const cpi = { start: b0, end: b0, min: b0, max: b0 };
  const tr0 = s.villages.reduce((a, v) => a + v.stock.coins, 0);
  const treasury = { start: tr0, end: tr0, min: tr0 };
  const outH: Record<string, number> = {};
  let villageHours = 0;
  const fill = { ok: 0, sent: 0 };
  const outcomes: Record<string, number> = {};
  const sources = { trader: 0, counter: 0, resale: 0 };
  const graded = { crafted: 0, sold: 0, byGrade: [0, 0, 0, 0, 0] };
  let arbitrage = 0;
  const traders = s.npcs.filter((x) => x.role === 'trader');
  const mill = { running: 0, blocked: 0, idle: 0, empty: 0, n: 0 };
  const millSites = o.scenario === 'mature' ? [...new Set(players.map((_, i) => `sawmill:${hubs[i % hubs.length]}`))] : [];
  let tx = 0;
  let violations = 0;
  let firstViolation: string | undefined;
  const novice0 = players[0] ? acc(s, players[0]).coins : 0;

  let minted = 0;
  let firstMint: string | undefined;
  const priceRange: Record<string, { min: number; max: number }> = {};
  const cmd = (pid: string, c: Record<string, unknown>) => {
    const counter = c.type === 'villageTrade';
    const La = counter ? ledger(s) : null;
    cmd0(pid, c);
    if (La) {
      const d = ledgerDiff(La, ledger(s));
      if (d.length) {
        minted++;
        firstMint ??= `${JSON.stringify(c)}: ${d.join(', ')}`;
      }
    }
  };
  const cmd0 = (pid: string, c: Record<string, unknown>) => {
    fill.sent++;
    const c0 = acc(s, pid).coins;
    const before = JSON.stringify([c0, acc(s, pid).inventory.length]);
    r.takeEvents();
    r.command(pid, { ...c, txId: `soak${tx++}` } as never);
    const out = r.takeEvents();
    for (const e of [...out.world, ...Object.values(out.byPlayer).flat()] as { kind?: string; key?: string; type?: string }[]) {
      const k = e.key ?? e.kind ?? e.type;
      if (k && /toast|^toast\./.test(String(e.type ?? '') + String(k))) outcomes[k] = (outcomes[k] ?? 0) + 1;
    }
    if (JSON.stringify([acc(s, pid).coins, acc(s, pid).inventory.length]) !== before) fill.ok++;
    const dc = acc(s, pid).coins - c0;
    if (dc > 0 && c.type === 'sellToTrader') sources.trader += dc;
    else if (dc > 0 && c.type === 'villageTrade') sources.counter += dc;
    else if (dc > 0 && c.type === 'sellUid') sources.resale += dc;
  };
  const at = (pid: string, vid: string) => {
    const v = s.villages.find((x) => x.id === vid)!;
    r.place(pid, v.center.x, v.center.z);
  };
  const sellAll = (pid: string, vid: string, key: TradeKey) => {
    const q = itemQty(acc(s, pid).inventory, key as never);
    for (let left = q; left > 0; left -= 50) cmd(pid, { type: 'villageTrade', villageId: vid, side: 'sell', key, amount: Math.min(50, left) });
  };

  /** Whatever the villages did not take goes to the nearest wandering trader (what a real player does with overflow). */
  const toTrader = (pid: string, item: string) => {
    const q = itemQty(acc(s, pid).inventory, item as never);
    const t = traders[0];
    if (!t || q <= 0) return;
    r.place(pid, t.x, t.z);
    cmd(pid, { type: 'sellToTrader', item, qty: q });
  };

  const hourly = (h: number) => {
    const vs = s.villages;
    // players act once per hour, at a village chosen by the hour (they move around the map)
    players.forEach((pid, i) => {
      const vid = vs[(h + i) % vs.length]!.id;
      at(pid, vid);
      const a = acc(s, pid);
      switch (o.scenario) {
        case 'solo':
        case 'stress':
        case 'coop':
          addItem(a.inventory, 'wood' as never, G); // MODEL: an hour of gathering
          addItem(a.inventory, 'stone' as never, Math.floor(G / 2));
          sellAll(pid, vid, 'wood');
          sellAll(pid, vid, 'stone');
          toTrader(pid, 'wood');
          toTrader(pid, 'stone');
          at(pid, vid);
          if (a.coins > 40) cmd(pid, { type: 'villageTrade', villageId: vid, side: 'buy', key: 'food', amount: 5 });
          break;
        case 'oversupply': // everybody dumps 4× wood into the same village
          at(pid, vs[0]!.id);
          addItem(a.inventory, 'wood' as never, G * 4);
          sellAll(pid, vs[0]!.id, 'wood');
          toTrader(pid, 'wood');
          break;
        case 'whale':
          if (i === 0) for (const k of TRADE_KEYS) cmd(pid, { type: 'villageTrade', villageId: vid, side: 'buy', key: k, amount: 50 });
          else {
            addItem(a.inventory, 'wood' as never, G);
            sellAll(pid, vid, 'wood');
          }
          break;
        case 'mixed': // I7b control: the crafter's gathering mix, sold raw to the counter and the trader (no crafting)
        case 'crafter': // I7b: gathers the same hour, crafts quality gear at the village workbench, sells it all to a trader
        case 'master': { // I7b upper bound: as crafter, but every piece comes out Legendary (full mastery, 75 % → 100 %)
          addItem(a.inventory, 'wood' as never, G); // MODEL: an hour of gathering, mixed
          addItem(a.inventory, 'stone' as never, Math.floor(G / 2));
          addItem(a.inventory, 'scrap' as never, Math.floor(G / 6));
          addItem(a.inventory, 'hide' as never, Math.floor(G / 8));
          addItem(a.inventory, 'fiber' as never, Math.floor(G / 4));
          if (o.scenario === 'mixed') {
            for (const k of ['wood', 'stone'] as TradeKey[]) sellAll(pid, vid, k);
            for (const k of ['wood', 'stone', 'scrap', 'hide', 'fiber']) toTrader(pid, k);
            break;
          }
          const bench = s.builds.find((b) => /workbench/.test(b.id));
          if (bench) r.place(pid, bench.x + 1, bench.z);
          const uids0 = new Set(a.inventory.filter((x) => x.uid).map((x) => x.uid));
          for (const rid of ['craft_axe', 'craft_pick', 'craft_trail_boots', 'craft_hide_vest', 'craft_cloth_hat', 'craft_ranger_bag', 'craft_saddle'])
            for (let k = 0; k < 6; k++) cmd(pid, { type: 'craft', recipeId: rid });
          const made = a.inventory.filter((x) => x.uid && !uids0.has(x.uid));
          for (const x of made) {
            if (o.scenario === 'master') x.g = 4;
            graded.crafted++;
            graded.byGrade[x.g ?? 0]!++;
          }
          const t = traders[0];
          if (t) {
            r.place(pid, t.x, t.z);
            for (const x of a.inventory.filter((y) => y.uid && y.id !== 'hammer')) {
              const c0 = a.coins;
              cmd(pid, { type: 'sellUid', uid: x.uid });
              if (a.coins > c0) graded.sold++;
            }
          }
          for (const k of ['wood', 'stone', 'scrap', 'hide', 'fiber']) toTrader(pid, k);
          break;
        }
        case 'fam_absent': // joined, never acts (the world must keep itself sane)
          break;
        case 'fam_waste': // buys a bit of everything, then dumps it straight back at a loss (churn through the spread)
          for (const k of TRADE_KEYS) {
            cmd(pid, { type: 'villageTrade', villageId: vid, side: 'buy', key: k, amount: 10 });
            sellAll(pid, vid, k);
          }
          break;
        case 'fam_sellall': // a child who gathers and sells everything, buys nothing
          addItem(a.inventory, 'wood' as never, G);
          addItem(a.inventory, 'stone' as never, Math.floor(G / 2));
          addItem(a.inventory, 'fiber' as never, Math.floor(G / 4));
          for (const k of TRADE_KEYS) sellAll(pid, vid, k);
          break;
        case 'fam_buyall': // a child who buys everything on offer, sells nothing
          for (const k of TRADE_KEYS) cmd(pid, { type: 'villageTrade', villageId: vid, side: 'buy', key: k, amount: 50 });
          break;
        case 'mature': {
          addItem(a.inventory, 'wood' as never, G);
          addItem(a.inventory, 'stone' as never, Math.floor(G / 2));
          const hub = hubs[i % hubs.length]!;
          at(pid, hub);
          cmd(pid, { type: 'orderPlace', villageId: hub, side: 'sell', item: 'wood', qty: Math.floor(G / 4), price: 3 + (h % 4), ioc: false });
          cmd(pid, { type: 'orderPlace', villageId: hub, side: 'buy', item: 'stone', qty: 20, price: 4 + (h % 3), ioc: true });
          cmd(pid, { type: 'orderClaim', villageId: hub });
          cmd(pid, { type: 'jobStart', site: `sawmill:${hub}`, units: 40 });
          cmd(pid, { type: 'jobClaim', site: `sawmill:${hub}` });
          if (i === 0) cmd(pid, { type: 'woPost', villageId: hub, item: 'plank', qty: 20, pay: 3 });
          else {
            const wo = (s.market as { wo?: { orders: { id: string; by: string }[] } }).wo?.orders.find((x) => x.by !== pid);
            if (wo) cmd(pid, { type: 'woDeliver', id: wo.id, qty: Math.min(20, itemQty(a.inventory, 'plank' as never)) });
          }
          cmd(pid, { type: 'woClaim', villageId: hub });
          sellAll(pid, hub, 'wood');
          toTrader(pid, 'wood');
          toTrader(pid, 'stone');
          break;
        }
      }
    });
    // metrics
    const b = basket(s);
    cpi.end = b;
    cpi.min = Math.min(cpi.min, b);
    cpi.max = Math.max(cpi.max, b);
    const tr = vs.reduce((a, v) => a + v.stock.coins, 0);
    treasury.end = tr;
    treasury.min = Math.min(treasury.min, tr);
    for (const v of vs) {
      const m = villageMarket(s, v.id)!;
      for (const k of TRADE_KEYS) {
        const mid = midAt(m, k, m.stock[k]);
        const pr = (priceRange[k] ??= { min: mid, max: mid });
        pr.min = Math.min(pr.min, mid);
        pr.max = Math.max(pr.max, mid);
        if (!(mid > 0) || !Number.isFinite(mid)) {
          violations++;
          firstViolation ??= `h${h}: price ${k} at ${v.id} = ${mid}`;
        }
      }
      for (const k of TRADE_KEYS) {
        // buy 10 at the counter with the best relation, sell all 10 to a trader that wishes for them (if it can)
        const wish = (TRADER_WISHES as readonly string[]).includes(STOCK_ITEM[k]) ? 10 : 0;
        if (sellableAmount(v, k) >= 10 && buyQuote(m, k, 10, MAX_MARKET_BONUS) < traderPay(STOCK_ITEM[k], 10, wish)) {
          arbitrage++;
        }
      }
      villageHours++;
      for (const k of TRADE_KEYS) if (sellableAmount(v, k) <= 0) outH[k] = (outH[k] ?? 0) + 1;
    }
    const iss = checkInvariants(s);
    if (iss.length) {
      violations += iss.length;
      firstViolation ??= `h${h}: ${iss[0]!.kind} ${iss[0]!.where} ${iss[0]!.detail}`;
    }
    if (!Number.isFinite(b) || vs.some((v) => TRADE_KEYS.some((k) => !Number.isFinite(v.stock[k]) || v.stock[k] < -1e-6))) {
      violations++;
      firstViolation ??= `h${h}: non-finite price or negative stock`;
    }
  };

  const STEP = 2;
  let steps = 0;
  for (let h = 0; h < o.hours; h++) {
    hourly(h);
    for (let t = 0; t < 3600; t += STEP) {
      s.simTime += STEP;
      tickVillages(s, STEP, { heightAt: ctxH.heightAt, rng, familyMode: true, hardcore: false, playerPos: { x: 1e9, z: 1e9 }, simTime: s.simTime, toast: () => {} }, seqs);
      tickMarket(s, env);
      events.length = 0;
      if (millSites.length && (t + STEP) % 60 === 0) {
        const jobs = (s.market as { prod?: { jobs: { site: string; state: string }[] } }).prod?.jobs ?? [];
        for (const site of millSites) {
          const st = jobs.filter((j) => j.site === site).map((j) => j.state);
          mill.n++;
          if (st.includes('running')) mill.running++;
          else if (st.includes('blocked')) mill.blocked++;
          else if (st.length) mill.idle++;
          else mill.empty++;
        }
      }
      if (++steps % yieldEvery === 0) await new Promise((ok) => setTimeout(ok, 0));
    }
  }
  const L1 = ledger(s);
  const units: Record<string, number> = {};
  for (const k of new Set([...Object.keys(L0.units), ...Object.keys(L1.units)])) {
    const d = (L1.units[k] ?? 0) - (L0.units[k] ?? 0);
    if (Math.abs(d) > 1e-6) units[k] = Math.round(d * 100) / 100;
  }
  const all = coinsAll(s, ids);
  const total = all.reduce((a, x) => a + Math.max(0, x), 0);
  const stockout: Record<string, number> = {};
  for (const k of TRADE_KEYS) stockout[k] = villageHours ? Math.round(((outH[k] ?? 0) / villageHours) * 1000) / 1000 : 0;
  return {
    seed: o.seed,
    scenario: o.scenario,
    hours: o.hours,
    cpi,
    treasury,
    stockout,
    fill,
    outcomes,
    sources: { trader: Math.round(sources.trader), counter: Math.round(sources.counter), resale: Math.round(sources.resale) },
    graded,
    arbitrage,
    sawmill: (() => {
      const f = (x: number) => (mill.n ? Math.round((x / mill.n) * 1000) / 1000 : 0);
      return { running: f(mill.running), blocked: f(mill.blocked), idle: f(mill.idle), empty: f(mill.empty) };
    })(),
    noviceIncome: players[0] && o.hours ? (acc(s, players[0]).coins - novice0) / o.hours : 0,
    concentration: total ? Math.max(...all) / total : 0,
    net: { coins: Math.round((L1.coins - L0.coins) * 100) / 100, units },
    violations,
    firstViolation,
    priceRange,
    minted,
    firstMint,
    ms: Date.now() - t0,
  };
}

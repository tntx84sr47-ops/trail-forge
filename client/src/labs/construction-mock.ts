/**
 * G04 LAB ONLY. Stand-in for the construction server: it keeps sites, stock and escrow in localStorage so that two
 * browser tabs (actor A and actor B) behave like two clients on one authority, and a reload keeps everything.
 * It applies the contract of construction/dto.ts (revision check, idempotent requestId, range, rights, stock,
 * stage commit, refunds only to allowed sources). Nothing outside client/src/labs may import it; the lab badges every screen.
 */
import type {
  CnCancelResult,
  CnDepositReq,
  CnDepositResult,
  CnFail,
  CnLog,
  CnSite,
  CnSource,
  ConstructionSource,
  Name,
  Role,
  StageId,
} from '../construction/dto.ts';
import { activeStage, cancelPlan, lineMissing, stageCovered, stagesFromBlueprint } from '../construction/derive.ts';

export type Actor = 'A' | 'B';
const KEY = 'tf-g04-lab-v1';
export const REACH_M = 12;

interface Stored {
  sites: Omit<CnSite, 'role'>[];
  owners: Record<string, Actor>;
  members: Record<string, Actor[]>;
  stock: Record<string, Record<string, number>>;
  done: Record<string, unknown>;
  seq: number;
}

const WHO: Record<Actor, string> = { A: 'Anna', B: 'Ben' };
const SRC: { id: string; kind: CnSource['kind']; name: Name; dist: Record<Actor, number>; bagOf?: Actor }[] = [
  { id: 'bag:A', kind: 'bag', name: { ru: 'Рюкзак Анны', en: "Anna's bag" }, dist: { A: 0, B: 3 }, bagOf: 'A' },
  { id: 'bag:B', kind: 'bag', name: { ru: 'Рюкзак Бена', en: "Ben's bag" }, dist: { A: 3, B: 0 }, bagOf: 'B' },
  { id: 'crate:shared', kind: 'crate', name: { ru: 'Общий ящик у стройки', en: 'Shared crate by the site' }, dist: { A: 4, B: 5 } },
  { id: 'wh:home', kind: 'warehouse', name: { ru: 'Склад Анны (замок)', en: "Anna's warehouse (locked)" }, dist: { A: 9, B: 10 } },
  { id: 'wh:far', kind: 'warehouse', name: { ru: 'Дальний склад у реки', en: 'Far riverside warehouse' }, dist: { A: 48, B: 52 } },
];

function fresh(now: number): Stored {
  const mk = (siteId: string, blueprintId: string, name: Name, mat: 'wood' | 'stone'): Omit<CnSite, 'role'> => ({
    siteId,
    blueprintId,
    name,
    mat,
    status: 'building',
    revision: 1,
    asOf: now,
    stages: stagesFromBlueprint(blueprintId, mat),
    reserves: [],
    log: [],
  });
  return {
    sites: [
      mk('s-house', 'house', { ru: 'Дом у озера', en: 'Lakeside house' }, 'wood'),
      mk('s-wh', 'warehouse', { ru: 'Каменный склад', en: 'Stone warehouse' }, 'stone'),
      mk('s-foreign', 'well', { ru: 'Колодец соседа (чужая земля)', en: "Neighbour's well (foreign land)" }, 'wood'),
    ],
    owners: { 's-house': 'A', 's-wh': 'A', 's-foreign': 'B' },
    members: { 's-house': ['B'], 's-wh': [], 's-foreign': [] },
    stock: {
      'bag:A': { wood: 30, stone: 0 },
      'bag:B': { wood: 14, stone: 6 },
      'crate:shared': { wood: 20, stone: 40 },
      'wh:home': { wood: 120, stone: 100 },
      'wh:far': { wood: 500, stone: 500 },
    },
    done: {},
    seq: 0,
  };
}

export interface ConstructionMock extends ConstructionSource {
  actor: Actor;
  reset(): void;
  /** Lab helper: set a source stock (for the zero/enough scenarios). */
  setStock(sourceId: string, itemId: string, qty: number): void;
}

export function createConstructionMock(actor: Actor, now: () => number = Date.now): ConstructionMock {
  const load = (): Stored => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw) as Stored;
    } catch {
      /* fall through to a fresh world */
    }
    const f = fresh(now());
    localStorage.setItem(KEY, JSON.stringify(f));
    return f;
  };
  const save = (s: Stored): void => localStorage.setItem(KEY, JSON.stringify(s));

  const roleOf = (s: Stored, siteId: string): Role => {
    if (s.owners[siteId] === actor) return 'owner';
    if ((s.members[siteId] ?? []).includes(actor)) return 'member';
    return 'visitor';
  };
  const view = (s: Stored, site: Omit<CnSite, 'role'>): CnSite => ({ ...structuredClone(site), role: roleOf(s, site.siteId) });
  const sourceAllowed = (s: Stored, siteId: string, id: string): { ok: boolean; why?: CnSource['why'] } => {
    const def = SRC.find((x) => x.id === id);
    if (!def) return { ok: false, why: 'locked' };
    if (def.bagOf) return def.bagOf === actor ? { ok: true } : { ok: false, why: 'not_member' };
    if (id === 'wh:home') return s.owners['s-house'] === actor && roleOf(s, siteId) === 'owner' ? { ok: true } : { ok: false, why: 'locked' };
    return { ok: true };
  };
  const log = (s: Stored, site: Omit<CnSite, 'role'>, e: Omit<CnLog, 'seq' | 'at' | 'who'>): void => {
    site.log.push({ seq: ++s.seq, at: now(), who: WHO[actor], ...e });
    if (site.log.length > 80) site.log.shift();
  };
  const bump = (site: Omit<CnSite, 'role'>): void => {
    site.revision++;
    site.asOf = now();
  };
  const fail = (s: Stored, site: Omit<CnSite, 'role'>, reason: CnFail): CnDepositResult => ({ ok: false, reason, site: view(s, site) });

  return {
    actor,
    reachM: REACH_M,
    viewerName: () => WHO[actor],
    async sites() {
      const s = load();
      return s.sites.map((x) => view(s, x));
    },
    async sources(siteId) {
      const s = load();
      return SRC.map((d) => {
        const a = sourceAllowed(s, siteId, d.id);
        return {
          id: d.id,
          kind: d.kind,
          name: d.name,
          distM: d.dist[actor],
          authorized: a.ok,
          ...(a.why ? { why: a.why } : {}),
          stock: { ...(s.stock[d.id] ?? {}) },
        };
      });
    },
    async deposit(req: CnDepositReq): Promise<CnDepositResult> {
      const s = load();
      const site = s.sites.find((x) => x.siteId === req.siteId);
      if (!site) throw new Error('unknown site');
      const prior = s.done[req.requestId];
      if (prior) return prior as CnDepositResult;
      const remember = (r: CnDepositResult): CnDepositResult => {
        s.done[req.requestId] = r;
        const keys = Object.keys(s.done);
        if (keys.length > 60) delete s.done[keys[0]!];
        save(s);
        return r;
      };
      if (site.status !== 'building') return remember(fail(s, site, 'closed'));
      if (roleOf(s, site.siteId) === 'visitor') return remember(fail(s, site, 'denied'));
      if (req.revision !== site.revision) return fail(s, site, 'stale');
      const stage = activeStage(site as CnSite);
      const picks = req.picks.filter((p) => p.qty > 0);
      if (!stage || !picks.length) return remember(fail(s, site, 'nothing'));
      const take: Record<string, number> = {};
      for (const p of picks) {
        const a = sourceAllowed(s, site.siteId, p.sourceId);
        const def = SRC.find((x) => x.id === p.sourceId);
        if (!a.ok || !def) return remember(fail(s, site, 'denied'));
        if (def.dist[actor] > REACH_M) return remember(fail(s, site, 'far'));
        const key = `${p.sourceId}|${p.itemId}`;
        take[key] = (take[key] ?? 0) + p.qty;
        if ((s.stock[p.sourceId]?.[p.itemId] ?? 0) < take[key]!) return remember(fail(s, site, 'stock'));
      }
      const per: Record<string, number> = {};
      for (const p of picks) per[p.itemId] = (per[p.itemId] ?? 0) + p.qty;
      for (const [itemId, q] of Object.entries(per)) {
        const line = stage.lines.find((l) => l.itemId === itemId);
        if (!line || q > lineMissing(line)) return remember(fail(s, site, 'over'));
      }
      for (const p of picks) {
        s.stock[p.sourceId]![p.itemId]! -= p.qty;
        const line = stage.lines.find((l) => l.itemId === p.itemId)!;
        line.reserved += p.qty;
        const r = site.reserves.find((x) => x.sourceId === p.sourceId && x.itemId === p.itemId && x.by === WHO[actor]);
        if (r) r.qty += p.qty;
        else site.reserves.push({ itemId: p.itemId, qty: p.qty, sourceId: p.sourceId, by: WHO[actor] });
        log(s, site, { kind: 'deposit', itemId: p.itemId, qty: p.qty, sourceId: p.sourceId, stage: stage.id });
      }
      const committed: StageId[] = [];
      while (true) {
        const cur = activeStage(site as CnSite);
        if (!cur || !stageCovered(cur)) break;
        for (const l of cur.lines) {
          l.delivered += l.reserved;
          l.reserved = 0;
        }
        committed.push(cur.id);
        log(s, site, { kind: 'commit', stage: cur.id });
      }
      if (committed.length) site.reserves = [];
      if (!activeStage(site as CnSite)) site.status = 'complete';
      bump(site);
      return remember({ ok: true, site: view(s, site), committed });
    },
    async cancel(siteId, revision, requestId): Promise<CnCancelResult> {
      const s = load();
      const site = s.sites.find((x) => x.siteId === siteId);
      if (!site) throw new Error('unknown site');
      const prior = s.done[requestId];
      if (prior) return prior as CnCancelResult;
      const done = (r: CnCancelResult): CnCancelResult => {
        s.done[requestId] = r;
        save(s);
        return r;
      };
      const role = roleOf(s, siteId);
      if (site.status === 'cancelled' ? role === 'visitor' : role !== 'owner') return done({ ok: false, reason: 'denied', site: view(s, site) });
      if (site.status === 'complete') return done({ ok: false, reason: 'closed', site: view(s, site) });
      if (site.status === 'building' && revision !== site.revision) return { ok: false, reason: 'stale', site: view(s, site) };
      const allowed = new Set(SRC.filter((d) => sourceAllowed(s, siteId, d.id).ok).map((d) => d.id));
      const plan = cancelPlan(site.reserves, allowed);
      for (const r of plan.refunds) {
        s.stock[r.sourceId]![r.itemId] = (s.stock[r.sourceId]![r.itemId] ?? 0) + r.qty;
        log(s, site, { kind: 'refund', itemId: r.itemId, qty: r.qty, sourceId: r.sourceId });
      }
      for (const h of plan.held) log(s, site, { kind: 'held', itemId: h.itemId, qty: h.qty, sourceId: h.sourceId });
      site.reserves = site.reserves.filter((r) => !allowed.has(r.sourceId));
      if (site.status === 'building') {
        site.status = 'cancelled';
        log(s, site, { kind: 'cancel' });
      }
      const act = activeStage(site as CnSite);
      for (const st of site.stages) for (const l of st.lines) l.reserved = st === act ? site.reserves.filter((r) => r.itemId === l.itemId).reduce((n, r) => n + r.qty, 0) : 0;
      bump(site);
      return done({ ok: true, site: view(s, site), refunds: plan.refunds, held: plan.held });
    },
    reset() {
      localStorage.setItem(KEY, JSON.stringify(fresh(now())));
    },
    setStock(sourceId, itemId, qty) {
      const s = load();
      (s.stock[sourceId] ??= {})[itemId] = qty;
      save(s);
    },
  };
}

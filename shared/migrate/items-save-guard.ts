/**
 * ITEMS I10 — save hardening. A save code comes from a phone's storage, a backup file or a paste: it can be truncated,
 * hand-edited or written by a buggy older build. Before I10 a field of the wrong type (inventory = {}, builds = "x",
 * npcs = [null], …) made `importSave` throw half-way through `applySaveBlob` — the running game was left half-replaced.
 *
 * `guardSaveBlob` runs inside `deserializeSave` before the version migration: it only *drops* values that the game could
 * not use anyway (a field of the wrong type, or a list entry that is not an object/string), so `applySaveBlob` keeps the
 * new-game default for them. Valid data is never touched; item rows are kept unless they are not an item at all.
 * `saveErrorKey` tells the player why a code was refused (toast key, RU/EN).
 */
import { decodeSaveCode, MIN_SAVE_VERSION, SAVE_VERSION } from '../save.ts';
import { createGame } from '../create-game.ts';
import { sgOf } from '../quality.ts';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Lists of records (each entry must be an object). */
const OBJ_LISTS = ['inventory', 'builds', 'farms', 'villages', 'caravans', 'raids', 'npcs', 'horses', 'craftQueue'];
/** Lists of ids. */
const STR_LISTS = ['journal', 'album', 'discovered'];
/** Records (object). `NULLABLE` may also be null. */
const OBJECTS = [
  'vitals', 'ward', 'labor', 'equipment', 'equipQ', 'toolDurability', 'toolLevels', 'traderSales', 'skills', 'companion',
  'companions', 'parental', 'heroLook', 'market', 'quests', 'story', 'combat', 'player', 'terrainDelta', 'bossPay',
];
const NULLABLE = ['tradePack', 'cart', 'activeQuest', 'selectedVillageId'];
const NUMBERS = ['simTime', 'coins', 'captureScore', 'itemSeq'];
const BOOLS = ['childMode', 'familyMode'];

export type GuardReport = { dropped: string[] };

/**
 * Clean a parsed save blob in place. Returns null when it is not a save at all (no version number); otherwise the list of
 * what was dropped (empty for every save the game itself wrote).
 */
export function guardSaveBlob(blob: unknown): GuardReport | null {
  if (!isObj(blob) || !isNum(blob.v)) return null;
  const dropped: string[] = [];
  if (!isNum(blob.seed)) delete blob.seed;
  if (typeof blob.mapId !== 'string') delete blob.mapId;
  if (!isNum(blob.score)) delete blob.score;
  if (blob.state === undefined) return { dropped };
  if (!isObj(blob.state)) {
    delete blob.state;
    return { dropped: ['state'] };
  }
  const st = blob.state;
  const drop = (k: string) => {
    delete st[k];
    dropped.push(k);
  };
  for (const k of OBJ_LISTS) {
    if (st[k] === undefined) continue;
    if (!Array.isArray(st[k])) drop(k);
    else {
      const a = st[k] as unknown[];
      const ok = a.filter(isObj);
      if (ok.length !== a.length) dropped.push(`${k}[]`);
      st[k] = ok;
    }
  }
  for (const k of STR_LISTS) {
    if (st[k] === undefined) continue;
    if (!Array.isArray(st[k])) drop(k);
    else st[k] = (st[k] as unknown[]).filter((x) => typeof x === 'string');
  }
  for (const k of OBJECTS) if (st[k] !== undefined && !isObj(st[k])) drop(k);
  for (const k of NULLABLE) if (st[k] !== undefined && st[k] !== null && typeof st[k] !== 'object' && typeof st[k] !== 'string') drop(k);
  for (const k of ['tradePack', 'cart']) if (Array.isArray(st[k])) drop(k);
  for (const k of NUMBERS) if (st[k] !== undefined && !isNum(st[k])) drop(k);
  for (const k of BOOLS) if (st[k] !== undefined && typeof st[k] !== 'boolean') drop(k);
  if (isObj(st.vitals)) for (const [k, v] of Object.entries(st.vitals)) if (!isNum(v)) delete st.vitals[k];
  if (isObj(st.equipQ)) for (const [k, v] of Object.entries(st.equipQ)) if (!isObj(v)) (delete st.equipQ[k], dropped.push(`equipQ.${k}`));
  if (isObj(st.equipQ) && isObj(st.equipment)) for (const [k, v] of Object.entries(st.equipQ)) if (isObj(v) && v.sg !== undefined && !sgOf(String(st.equipment[k]), v.sg)) delete v.sg;
  for (const k of ['toolDurability', 'toolLevels'])
    if (isObj(st[k])) for (const [t, v] of Object.entries(st[k] as Obj)) if (!isNum(v)) delete (st[k] as Obj)[t];
  if (isObj(st.equipment)) for (const [k, v] of Object.entries(st.equipment)) if (typeof v !== 'string') delete st.equipment[k];
  if (isObj(st.player)) {
    const p = st.player;
    if (!isObj(p.position) || !isNum(p.position.x) || !isNum(p.position.y) || !isNum(p.position.z)) drop('player');
  }
  if (Array.isArray(st.inventory)) st.inventory = (st.inventory as Obj[]).filter((r) => guardRow(r, dropped));
  if (Array.isArray(st.builds)) st.builds = (st.builds as Obj[]).filter((b) => typeof b.id === 'string' || !dropped.push('builds[].id'));
  deepGuard(st, typeof blob.mapId === 'string' ? blob.mapId : undefined, dropped, blob.worldV === 2 ? 2 : 1);
  return { dropped };
}

// ------------------------------------------------------------------------------------------------ nested records
/**
 * Nested values are checked against a fresh game of the same map (built once, lazily): where the fresh game has a list or a
 * record, the save must have a list or a record too (numbers, strings, null are not checked — a game-written save never
 * changes a container into something else, so valid saves are never touched).
 * - world lists (villages, npcs, caravans, raids) are regenerated from the seed when any entry is broken — as the v1
 *   migration does — so a village is never half-loaded;
 * - player lists (builds, farms, horses) lose only the broken entry;
 * - records (quests, story, market, …) get the fresh default for a broken nested value.
 */
const WORLD_LISTS = ['villages', 'npcs', 'caravans', 'raids'];
/**
 * W2-07 s4: fields of world-list entries typed `X | null` (VillageState.project, NpcState.cargo). A finished village project
 * is null: the guard took that for a broken village and regenerated ALL villages on load (treasuries, stock, relations).
 */
const NULL_OK: Record<string, Set<string>> = { villages: new Set(['project']), npcs: new Set(['cargo']) };
const PLAYER_LISTS = ['builds', 'farms', 'horses'];
const templates = new Map<string, Obj>();
function template(mapId: string | undefined, worldV: 1 | 2 = 1): Obj {
  const key = `${mapId ?? ''}|${worldV}`;
  let t = templates.get(key);
  if (!t) {
    // W2-07 s4: a v2 save is checked against a v2 world (its villages / npcs carry v2 fields)
    const g = createGame({ seed: 1, ...(mapId ? { mapId } : {}), ...(worldV === 2 ? { worldV: 2 } : {}) } as never);
    g.step(); // quests and the story records are filled on the first tick
    t = JSON.parse(JSON.stringify(g.state)) as Obj;
    // lists a fresh world starts empty: their entry shape (shared/villages/types.ts CaravanState, RaidState)
    if (!(t.caravans as unknown[]).length) t.caravans = [{ id: '', fromId: '', toId: '', cargo: {}, members: [] }];
    if (!(t.raids as unknown[]).length) t.raids = [{ id: '', fromId: '', toId: '', members: [] }];
    templates.set(key, t);
  }
  return t;
}
const kind = (v: unknown) => (Array.isArray(v) ? 'list' : v === null ? 'null' : typeof v);
const container = (v: unknown) => typeof v === 'object' && v !== null;

/** True when every container of `tmpl` that `v` also has is of the same kind (to `depth` levels). */
function fits(v: unknown, tmpl: unknown, depth: number, nullOk?: Set<string>): boolean {
  if (!container(tmpl)) return true;
  if (kind(v) !== kind(tmpl)) return false;
  if (depth <= 0) return true;
  if (Array.isArray(tmpl)) return tmpl[0] === undefined || (v as unknown[]).every((e) => fits(e, tmpl[0], depth - 1));
  for (const [k, tv] of Object.entries(tmpl as Obj)) {
    const sv = (v as Obj)[k];
    if (sv === null && nullOk?.has(k)) continue; // only the entry's own top-level fields (W2-07 s4)
    if (sv !== undefined && !fits(sv, tv, depth - 1)) return false;
  }
  return true;
}

/** Replace broken nested values of a record with the fresh default. */
function repair(v: Obj, tmpl: Obj, path: string, depth: number, dropped: string[]): void {
  for (const [k, tv] of Object.entries(tmpl)) {
    const sv = v[k];
    if (sv === undefined || !container(tv)) continue; // none of these nested records is typed nullable (shared/types.ts)
    if (kind(sv) !== kind(tv)) {
      v[k] = JSON.parse(JSON.stringify(tv));
      dropped.push(`${path}.${k}`);
    } else if (depth > 0 && !Array.isArray(tv)) repair(sv as Obj, tv as Obj, `${path}.${k}`, depth - 1, dropped);
  }
}

function deepGuard(st: Obj, mapId: string | undefined, dropped: string[], worldV: 1 | 2 = 1): void {
  const t = template(mapId, worldV);
  for (const k of WORLD_LISTS) {
    const a = st[k];
    const t0 = (t[k] as unknown[] | undefined)?.[0];
    if (!Array.isArray(a) || t0 === undefined) continue;
    if (!a.every((e) => fits(e, t0, 2, NULL_OK[k]))) {
      delete st[k];
      dropped.push(`${k} (regenerated)`);
    }
  }
  for (const k of PLAYER_LISTS) {
    const a = st[k];
    const t0 = (t[k] as unknown[] | undefined)?.[0];
    if (!Array.isArray(a) || t0 === undefined) continue;
    const ok = a.filter((e) => fits(e, t0, 2));
    if (ok.length !== a.length) dropped.push(`${k}[]`);
    st[k] = ok;
  }
  // combat is saved in its own shape (saveDungeons) and checked by its own loader
  for (const k of OBJECTS) if (k !== 'combat' && isObj(st[k]) && isObj(t[k])) repair(st[k] as Obj, t[k] as Obj, k, 3, dropped);
  if (isObj(st.market)) guardMarket(st.market, dropped);
}

/** The market (ITEMS) starts empty in a fresh world, so its entry shapes are listed here (shared/market.ts MarketState). */
const MARKET_LISTS: [string, 'obj' | 'str'][] = [
  ['parcels', 'obj'], ['seen', 'str'], ['family.uniq', 'obj'], ['family.graded', 'obj'], ['book.orders', 'obj'], ['book.lots', 'obj'], ['book.lotFills', 'obj'], ['book.lotReqs', 'obj'], ['prod.jobs', 'obj'], ['wo.orders', 'obj'], ['fr.jobs', 'obj'],
];
const MARKET_MAPS = ['book.lotBox', 'packs', 'trades', 'seenBy', 'trader', 'wo.box', 'family.items'];
function at(o: Obj, path: string): [Obj, string] | null {
  const ks = path.split('.');
  let cur: unknown = o;
  for (const k of ks.slice(0, -1)) cur = isObj(cur) ? cur[k] : undefined;
  return isObj(cur) ? [cur, ks.at(-1)!] : null;
}
function guardMarket(m: Obj, dropped: string[]): void {
  for (const k of ['book', 'prod', 'wo', 'fr', 'family']) if (m[k] !== undefined && !isObj(m[k])) (delete m[k], dropped.push(`market.${k}`));
  // the world ticks read these lists directly: a part that exists gets its missing lists back (what ensureWo & co. build)
  const need: Record<string, Record<string, () => unknown>> = {
    book: { orders: () => [], fills: () => [], box: () => ({}), seq: () => 0 },
    prod: { jobs: () => [], box: () => ({}), seq: () => 0 },
    wo: { orders: () => [], box: () => ({}), ubox: () => ({}), seq: () => 0 },
    fr: { jobs: () => [], seq: () => 0 },
  };
  for (const [k, fields] of Object.entries(need)) {
    const part = m[k];
    if (!isObj(part)) continue;
    for (const [f, mk] of Object.entries(fields)) {
      const v = part[f];
      const want = mk();
      if (v === undefined || kind(v) !== kind(want)) {
        if (v !== undefined) dropped.push(`market.${k}.${f}`);
        part[f] = want;
      }
    }
  }
  for (const [path, want] of MARKET_LISTS) {
    const h = at(m, path);
    if (!h || h[0][h[1]] === undefined) continue;
    const a = h[0][h[1]];
    if (!Array.isArray(a)) {
      delete h[0][h[1]];
      dropped.push(`market.${path}`);
      continue;
    }
    const ok = a.filter((e) => (want === 'obj' ? isObj(e) : typeof e === 'string'));
    if (ok.length !== a.length) dropped.push(`market.${path}[]`);
    h[0][h[1]] = ok;
  }
  for (const path of MARKET_MAPS) {
    const h = at(m, path);
    if (!h || h[0][h[1]] === undefined) continue;
    const v = h[0][h[1]];
    if (!isObj(v)) {
      delete h[0][h[1]];
      dropped.push(`market.${path}`);
    } else if (path !== 'family.items') {
      for (const [k, e] of Object.entries(v)) if (!isObj(e)) (delete v[k], dropped.push(`market.${path}.${k}`));
    } else for (const [k, e] of Object.entries(v)) if (!isNum(e)) delete v[k];
  }
}

/** An item row: id must be a string; a broken count becomes a sane one (never more than it said, never negative). */
function guardRow(r: Obj, dropped: string[]): boolean {
  if (typeof r.id !== 'string' || !r.id) {
    dropped.push('inventory[].id');
    return false;
  }
  if (!isNum(r.qty)) {
    r.qty = r.uid !== undefined ? 1 : 0;
    dropped.push(`inventory[${r.id}].qty`);
  }
  r.qty = Math.max(0, Math.floor(r.qty as number));
  for (const k of ['g', 'dur', 'max']) if (r[k] !== undefined && !isNum(r[k])) delete r[k];
  if (r.sg !== undefined && !sgOf(String(r.id), r.sg)) delete r.sg; // I5b: unknown / foreign variant → plain item
  return (r.qty as number) > 0 || r.uid !== undefined;
}

/** Why a code was refused: a toast key (toast.save_err_*), falling back to the general one. */
export function saveErrorKey(code: unknown): string {
  if (typeof code !== 'string' || !code.trim()) return 'toast.save_err_empty';
  let raw: string;
  try {
    raw = decodeSaveCode(code.trim());
  } catch {
    return 'toast.save_err_decode';
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return /^\s*\{/.test(raw) ? 'toast.save_err_cut' : 'toast.save_err_decode';
  }
  if (!isObj(parsed) || !isNum(parsed.v)) return 'toast.save_err_decode';
  if (parsed.v > SAVE_VERSION) return 'toast.save_err_future';
  if (parsed.v < MIN_SAVE_VERSION) return 'toast.save_err_old';
  return 'toast.save_invalid';
}

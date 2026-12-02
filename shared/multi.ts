import type { GameCommand } from './types.ts';

export type PlayerProfile = 'adult' | 'child';
export type PlayerChar = 'hero' | 'jacqueline';

export interface PlayerMeta {
  id: string;
  profile: PlayerProfile;
  char: PlayerChar;
  online: boolean;
  host: boolean;
}

export const TICK_HZ = 20;
export const TICK_DT = 1 / TICK_HZ;

/** World-level commands: only the room host may issue them. */
export const HOST_ONLY: ReadonlySet<GameCommand['type']> = new Set([
  'newGame',
  'importSave',
  'setFamily',
  'setProfile',
  'setPin',
  'unlockPin',
  'setBreakMinutes',
  'setQuietHours',
  'ackBreak',
  'coopSeat',
  'setChildMode',
  'damage',
  'attack',
]);

export type Rejection = 'unknown_player' | 'offline' | 'host_only' | 'hardcore_adults_only' | 'child_unsafe';

export function validateForPlayer(
  cmd: GameCommand,
  meta: PlayerMeta | undefined,
  hardcoreWorld: boolean,
): Rejection | null {
  if (!meta) return 'unknown_player';
  if (!meta.online) return 'offline';
  if (HOST_ONLY.has(cmd.type) && !meta.host) return 'host_only';
  if (cmd.type === 'setFamily' && cmd.on === false && meta.profile !== 'adult') return 'hardcore_adults_only';
  if (hardcoreWorld && meta.profile !== 'adult') return 'hardcore_adults_only';
  return null;
}

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
export interface StateDiff {
  from: number;
  to: number;
  full: boolean;
  /** Full state when the base snapshot is unknown. */
  state?: Json;
  set?: { path: string[]; value: Json }[];
  del?: string[][];
}

const isObj = (v: unknown): v is { [k: string]: Json } => !!v && typeof v === 'object' && !Array.isArray(v);

export function jsonEqual(a: Json, b: Json): boolean {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!jsonEqual(a[i]!, b[i]!)) return false;
    return true;
  }
  if (isObj(a) && isObj(b)) {
    const ka = Object.keys(a);
    if (ka.length !== Object.keys(b).length) return false;
    for (const k of ka) if (!(k in b) || !jsonEqual(a[k]!, b[k]!)) return false;
    return true;
  }
  return false;
}

export function diffJson(base: Json, cur: Json, path: string[] = [], out: { set: { path: string[]; value: Json }[]; del: string[][] } = { set: [], del: [] }) {
  if (isObj(base) && isObj(cur)) {
    for (const k of Object.keys(cur)) {
      if (!(k in base)) out.set.push({ path: [...path, k], value: cur[k]! });
      else if (!jsonEqual(base[k]!, cur[k]!)) {
        const bk = base[k]!;
        const ck = cur[k]!;
        if ((isObj(bk) && isObj(ck)) || (Array.isArray(bk) && Array.isArray(ck) && bk.length === ck.length)) diffJson(bk, ck, [...path, k], out);
        else out.set.push({ path: [...path, k], value: ck });
      }
    }
    for (const k of Object.keys(base)) if (!(k in cur)) out.del.push([...path, k]);
  } else if (Array.isArray(base) && Array.isArray(cur) && base.length === cur.length && cur.length > 0 && isObj(cur[0] ?? null)) {
    // Same-length arrays of objects (resources, animals, npcs…): diff per element so a moving animal is not a whole-array resend.
    for (let i = 0; i < cur.length; i++) {
      const b = base[i]!;
      const c = cur[i]!;
      if (jsonEqual(b, c)) continue;
      if (isObj(b) && isObj(c)) diffJson(b, c, [...path, String(i)], out);
      else out.set.push({ path: [...path, String(i)], value: c });
    }
  } else if (!jsonEqual(base, cur)) out.set.push({ path, value: cur });
  return out;
}

export function applyStateDiff(base: Json, diff: StateDiff): Json {
  if (diff.full) return JSON.parse(JSON.stringify(diff.state ?? null)) as Json;
  const root = JSON.parse(JSON.stringify(base)) as Json;
  for (const path of diff.del ?? []) {
    let node: Json = root;
    for (let i = 0; i < path.length - 1; i++) node = (node as { [k: string]: Json })[path[i]!]!;
    delete (node as { [k: string]: Json })[path[path.length - 1]!];
  }
  for (const { path, value } of diff.set ?? []) {
    if (!path.length) return JSON.parse(JSON.stringify(value)) as Json;
    let node: Json = root;
    for (let i = 0; i < path.length - 1; i++) node = (node as { [k: string]: Json })[path[i]!]!;
    (node as { [k: string]: Json })[path[path.length - 1]!] = JSON.parse(JSON.stringify(value)) as Json;
  }
  return root;
}

function stable(v: Json): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (isObj(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k]!)}`).join(',')}}`;
  return JSON.stringify(v) ?? 'null';
}

export function hashJson(v: Json): string {
  const s = stable(v);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

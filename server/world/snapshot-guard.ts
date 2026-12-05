/* COMBAT — room snapshot shape guard (ITEMS I10 suggestion: "guard the room snapshot path too").
 * A room snapshot is the whole world state written by RoomSim.save(). If a stored snapshot was hand-edited or damaged
 * (players = 5, resources = {}, labor = null, builds = [null] …), game.deserialize used to load it and the room then
 * crashed at load, at the first join or on the first tick.
 *
 * Unlike a save code (ITEMS guardSaveBlob repairs by dropping fields), a family room must never be "repaired" by losing
 * data. So this guard only *reports* problems: RoomSim then refuses the snapshot, keeps its bytes verbatim (save() hands
 * them back, never overwritten) and runs a fresh world until someone restores a good copy.
 *
 * The reference is a fresh game of the same world version: every container (object / list) the fresh game has must be a
 * container of the same kind in the snapshot; lists of records must hold records; id maps (players, slices) hold
 * records shaped like the fresh entry. Missing keys are fine (older snapshots; the game fills defaults), and primitive
 * values are not checked (NaN is written as null, unions vary). Every snapshot the game wrote passes untouched. */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const kind = (v: unknown): string => (Array.isArray(v) ? 'list' : v === null ? 'null' : typeof v);

/** Lists of records even when the fresh game has none yet. */
const RECORD_LISTS = new Set(['inventory', 'builds', 'farms', 'villages', 'caravans', 'raids', 'npcs', 'horses', 'resources', 'projectiles']);
/** Id → record maps: each value is compared with the fresh game's first entry. */
const ID_MAPS = new Set(['players', 'slices']);
/** Containers a fresh game creates lazily (absent from the reference), with their kind. */
const LAZY: Record<string, 'object' | 'list'> = { combat: 'object' };
const MAX_DEPTH = 3;
const MAX_PROBLEMS = 12;

/** Paths of the snapshot that the game cannot use (empty = loadable shape). */
export function snapshotProblems(snapshot: unknown, fresh: Obj): string[] {
  const out: string[] = [];
  if (!isObj(snapshot) || !isObj(snapshot.state)) return ['state'];
  walk(snapshot.state, fresh, 'state', 0, out, false);
  for (const [k, want] of Object.entries(LAZY)) {
    const v = snapshot.state[k];
    if (!(k in fresh) && v !== undefined && kind(v) !== (want === 'object' ? 'object' : 'list')) out.push(`state.${k}`);
  }
  return out;
}

/** `lenient` (inside list entries and id-map entries, which differ from each other): null is accepted where the
 *  reference has a container, but a container of the other kind or a primitive is still a problem. */
function walk(v: Obj, t: Obj, path: string, depth: number, out: string[], lenient: boolean): void {
  for (const k of Object.keys(t)) {
    if (out.length >= MAX_PROBLEMS) return;
    if (!(k in v)) continue;
    const a = v[k];
    const b = t[k];
    const p = `${path}.${k}`;
    const kb = kind(b);
    if (kb !== 'object' && kb !== 'list') continue; // primitives / null in the fresh game: anything goes
    if (lenient && a === null) continue;
    if (kind(a) !== kb) {
      out.push(p);
      continue;
    }
    if (kb === 'list') list(a as unknown[], b as unknown[], RECORD_LISTS.has(k), p, depth, out);
    else if (ID_MAPS.has(k)) idMap(a as Obj, b as Obj, p, depth, out);
    else if (depth < MAX_DEPTH) walk(a as Obj, b as Obj, p, depth + 1, out, lenient);
  }
}

function list(a: unknown[], b: unknown[], records: boolean, path: string, depth: number, out: string[]): void {
  const tmpl = b.find((e) => e !== null && e !== undefined);
  const wantRecords = records || isObj(tmpl);
  if (!wantRecords) return;
  for (let i = 0; i < a.length; i++) {
    const e = a[i];
    if (!isObj(e)) {
      out.push(`${path}[${i}]`);
      return;
    }
    if (isObj(tmpl) && depth < 1) {
      const n = out.length;
      walk(e, tmpl, `${path}[${i}]`, depth + 1, out, true);
      if (out.length > n) return;
    }
  }
}

function idMap(a: Obj, b: Obj, path: string, depth: number, out: string[]): void {
  const tmpl = Object.values(b).find(isObj);
  for (const [id, e] of Object.entries(a)) {
    if (out.length >= MAX_PROBLEMS) return;
    if (!isObj(e)) {
      out.push(`${path}.${id}`);
      continue;
    }
    if (tmpl && depth < MAX_DEPTH) walk(e, tmpl, `${path}.${id}`, depth + 1, out, true);
  }
}

/** Protocol v2 client replica (docs/MULTIPLAYER.md): in-place wire diffs and routing of game commands. No DOM/THREE. */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Any = any;

export interface WireFrame {
  from: number;
  to: number;
  set: [string, unknown][];
  del: string[];
}

/** Applies a frame to `root` in place. An empty path replaces the whole state (returned). */
export function applyWireInPlace(root: Any, w: WireFrame): Any {
  for (const p of w.del ?? []) {
    const keys = p.split('/');
    let node = root;
    for (let i = 0; i < keys.length - 1 && node; i++) node = node[keys[i]!];
    if (node && typeof node === 'object') {
      const last = keys[keys.length - 1]!;
      if (Array.isArray(node)) node.splice(Number(last), 1);
      else delete node[last];
    }
  }
  for (const [p, value] of w.set ?? []) {
    if (p === '') return value;
    const keys = p.split('/');
    let node = root;
    for (let i = 0; i < keys.length - 1 && node; i++) node = node[keys[i]!];
    if (node && typeof node === 'object') node[keys[keys.length - 1]!] = value;
  }
  return root;
}

export type Route = 'local' | 'both' | 'server' | 'build';

/** Where a command runs in online mode: this phone only, this phone (prediction) and the server, or the server only. */
const LOCAL = new Set([
  'openPanel',
  'setQuality',
  'setControls',
  'setAudio',
  'setBatterySaver',
  'setCameraMode',
  'setA11y',
  'exportSave',
  'importSave',
  'newGame',
  'setHeroLook',
  'villageSelect',
  'ackBreak',
  'setBreakMinutes',
  'setQuietHours',
  'setPin',
  'unlockPin',
  'setProfile',
  'setNickname',
  'setChildMode',
  'setControlProfile',
  'serverJacqueline',
  'setCraftGoal',
  'cycleCraftGoal',
  'damage',
  'attack',
]);
const BOTH = new Set(['move', 'look', 'jump', 'crouch', 'walkTo', 'hotbar', 'aim']);
const BUILD = new Set(['buildSelect', 'buildRotate', 'buildCancel', 'buildGhost', 'setMat']);

export function routeOf(type: string): Route {
  if (LOCAL.has(type)) return 'local';
  if (BOTH.has(type)) return 'both';
  if (BUILD.has(type)) return 'build';
  return 'server';
}

/** Top-level fields each phone keeps for itself (settings, UI state, host-only previews computed locally). */
export const LOCAL_KEYS = new Set([
  'quality',
  'cameraMode',
  'controls',
  'audio',
  'batterySaver',
  'a11y',
  'localeReady',
  'heroLook',
  'parental',
  'nickname',
  'saveCode',
  'selectedVillageId',
  'panel',
  'nearResourceId',
  'nearNativeId',
  'focusNativeId',
  'aimPath',
  'aimTargetId',
  'build',
  'away',
  'craftGoalId',
  'controlProfile',
  'childMode',
]);

const SLICE_KEYS_LOCAL = new Set(['panel']);

/**
 * Points the live game state at the replica: every server field is linked by reference, per-player fields come
 * from `me`'s slice (or the top level when `me` is the server's active member), settings stay local.
 */
export function linkReplica(state: Any, base: Any, me: string, sliceKeys: readonly string[]): void {
  const serverActive: string = base.activeId;
  const mine = serverActive === me ? base : base.slices?.[me];
  if (!mine) return;
  for (const k of Object.keys(base)) {
    if (LOCAL_KEYS.has(k) || sliceKeys.includes(k) || k === 'slices' || k === 'activeId' || k === 'players') continue;
    state[k] = base[k];
  }
  for (const k of sliceKeys) {
    if (SLICE_KEYS_LOCAL.has(k)) continue;
    state[k] = mine[k];
  }
  const slices: Record<string, unknown> = {};
  for (const [id, sl] of Object.entries(base.slices ?? {})) if (id !== me) slices[id] = sl;
  if (serverActive !== me) {
    const sl: Record<string, unknown> = { input: { moveX: 0, moveZ: 0, wantJump: false, walkDriven: false } };
    for (const k of sliceKeys) sl[k] = base[k];
    slices[serverActive] = sl;
  }
  state.slices = slices;
  state.activeId = me;
  const players: Record<string, unknown> = { ...base.players };
  const meta = base.players?.[me];
  if (meta) players[me] = { ...meta, host: true };
  state.players = players;
}

/** Position tracked from the server stream (diffs may skip it when the server body did not move). */
export interface ServerBody {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export function serverBodyFrom(base: Any, me: string): ServerBody | null {
  const mine = base.activeId === me ? base : base.slices?.[me];
  const p = mine?.player;
  if (!p?.position) return null;
  return { x: p.position.x, y: p.position.y, z: p.position.z, yaw: p.yaw ?? 0 };
}

/** Updates `body` from the entries of a frame that touch my player position. */
export function trackServerBody(body: ServerBody, w: WireFrame, base: Any, me: string): void {
  const prefix = base.activeId === me ? '' : `slices/${me}/`;
  const pos = `${prefix}player/position`;
  for (const [p, v] of w.set) {
    if (p === pos && v && typeof v === 'object') Object.assign(body, { x: (v as ServerBody).x, y: (v as ServerBody).y, z: (v as ServerBody).z });
    else if (p === `${prefix}player` && v && typeof v === 'object') {
      const q = v as { position?: ServerBody; yaw?: number };
      if (q.position) Object.assign(body, { x: q.position.x, y: q.position.y, z: q.position.z });
    } else if (p.startsWith(pos + '/')) {
      const axis = p.slice(pos.length + 1) as 'x' | 'y' | 'z';
      if (axis === 'x' || axis === 'y' || axis === 'z') body[axis] = Number(v);
    }
  }
}

export interface Reconcile {
  x: number;
  z: number;
  snapped: boolean;
}

/** Soft pull of the predicted position towards the server one: ignore < 0.5 m, ease 0.5–3 m, snap beyond. */
export function reconcile(local: { x: number; z: number }, srv: { x: number; z: number }): Reconcile {
  const dx = srv.x - local.x;
  const dz = srv.z - local.z;
  const d = Math.hypot(dx, dz);
  if (d > 3) return { x: srv.x, z: srv.z, snapped: true };
  if (d > 0.5) return { x: local.x + dx * 0.3, z: local.z + dz * 0.3, snapped: false };
  return { x: local.x, z: local.z, snapped: false };
}

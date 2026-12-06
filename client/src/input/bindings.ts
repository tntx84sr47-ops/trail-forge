/**
 * PC input — action → key/mouse bindings (pure, no DOM, no three). Two slots per action. Codes are KeyboardEvent.code
 * strings plus 'Mouse0|1|2' (left/middle/right button) and 'WheelUp' / 'WheelDown'. Saved in localStorage 'tf-bindings'.
 * Escape is reserved (pause and leaving the mouse lock). Rebinding a code that another action already uses takes it
 * away from that action (reported as `displaced`), so one key never triggers two actions.
 */
export const ACTIONS = [
  'forward',
  'back',
  'left',
  'right',
  'sprint',
  'crouch',
  'jump',
  'interact',
  'primary',
  'aim',
  'view',
  'carry',
  'mount',
  'hotbar1',
  'hotbar2',
  'hotbar3',
  'hotbar4',
  'hotbar5',
  'hotbar6',
  'hotbarPrev',
  'hotbarNext',
  'inventory',
  'craft',
  'build',
  'journal',
  'skills',
  'market',
] as const;
export type ActionId = (typeof ACTIONS)[number];
export type Slot = 0 | 1;
export type KeyPair = [string | null, string | null];
export type KeyTable = Record<ActionId, KeyPair>;
export interface Bindings {
  keys: KeyTable;
}

export const RESERVED_CODES: readonly string[] = ['Escape'];

export const DEFAULT_KEYS: KeyTable = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  crouch: ['KeyC', 'ControlLeft'],
  jump: ['Space', null],
  interact: ['KeyE', null],
  primary: ['Mouse0', null],
  aim: ['Mouse2', 'KeyF'],
  view: ['KeyV', null],
  carry: ['KeyG', 'KeyQ'],
  mount: ['KeyR', null],
  hotbar1: ['Digit1', null],
  hotbar2: ['Digit2', null],
  hotbar3: ['Digit3', null],
  hotbar4: ['Digit4', null],
  hotbar5: ['Digit5', null],
  hotbar6: ['Digit6', null],
  hotbarPrev: ['WheelUp', null],
  hotbarNext: ['WheelDown', null],
  inventory: ['Tab', 'KeyI'],
  craft: ['KeyX', null],
  build: ['KeyB', null],
  journal: ['KeyJ', null],
  skills: ['KeyK', null],
  market: ['KeyM', null],
};

/** Default standard-mapping gamepad buttons (Xbox / PlayStation layout by index). The player can change them: loadPad(). */
export const PAD_BUTTONS: Partial<Record<ActionId, number>> = {
  jump: 0, // A / Cross
  crouch: 1, // B / Circle
  interact: 2, // X / Square
  view: 3, // Y / Triangle
  hotbarPrev: 4, // LB
  hotbarNext: 5, // RB
  aim: 6, // LT
  primary: 7, // RT
  inventory: 8, // Back / Share
  sprint: 10, // L3
  carry: 11, // R3
  craft: 12, // D-pad up
  mount: 13, // D-pad down
  journal: 14, // D-pad left
  build: 15, // D-pad right
};
/** Start / Options opens the pause menu (not an action in the table). */
export const PAD_PAUSE_BUTTON = 9;

export function defaultBindings(): Bindings {
  const keys = {} as KeyTable;
  for (const a of ACTIONS) keys[a] = [...DEFAULT_KEYS[a]] as KeyPair;
  return { keys };
}

const STORAGE_KEY = 'tf-bindings';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function validCode(c: unknown): c is string {
  return typeof c === 'string' && c.length > 0 && c.length < 24 && !RESERVED_CODES.includes(c);
}

/** Merge a saved table over the defaults; unknown actions, bad codes and duplicates are dropped. */
export function normalizeBindings(raw: unknown): Bindings {
  const out = defaultBindings();
  const src = (raw as { keys?: Record<string, unknown> } | null)?.keys;
  if (!src || typeof src !== 'object') return out;
  const used = new Set<string>();
  for (const a of ACTIONS) {
    const v = src[a];
    if (!Array.isArray(v)) continue;
    const pair: KeyPair = [null, null];
    for (const s of [0, 1] as const) {
      const c = v[s];
      if (c === null) continue;
      if (validCode(c) && !used.has(c)) {
        pair[s] = c;
        used.add(c);
      }
    }
    out.keys[a] = pair;
  }
  // an action the player cleared on purpose stays cleared, but a code another action now owns must not be doubled
  const seen = new Set<string>();
  for (const a of ACTIONS) {
    for (const s of [0, 1] as const) {
      const c = out.keys[a][s];
      if (c === null) continue;
      if (seen.has(c)) out.keys[a][s] = null;
      else seen.add(c);
    }
  }
  return out;
}

export function loadBindings(storage?: StorageLike): Bindings {
  try {
    const st = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    const raw = st?.getItem(STORAGE_KEY);
    return raw ? normalizeBindings(JSON.parse(raw)) : defaultBindings();
  } catch {
    return defaultBindings();
  }
}

export function saveBindings(b: Bindings, storage?: StorageLike): void {
  try {
    const st = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    st?.setItem(STORAGE_KEY, JSON.stringify(b));
  } catch {
    /* private mode: bindings last for the session */
  }
}

export interface RebindResult {
  ok: boolean;
  bindings: Bindings;
  /** The action that lost this code, if any. */
  displaced: ActionId | null;
  reason?: 'reserved' | 'invalid';
}

/** Put `code` into (action, slot). A code owned by another action moves here. Pure: returns a new table. */
export function rebind(b: Bindings, action: ActionId, slot: Slot, code: string | null): RebindResult {
  const next: Bindings = { keys: {} as KeyTable };
  for (const a of ACTIONS) next.keys[a] = [...b.keys[a]] as KeyPair;
  if (code === null) {
    next.keys[action][slot] = null;
    return { ok: true, bindings: next, displaced: null };
  }
  if (RESERVED_CODES.includes(code)) return { ok: false, bindings: b, displaced: null, reason: 'reserved' };
  if (!validCode(code)) return { ok: false, bindings: b, displaced: null, reason: 'invalid' };
  let displaced: ActionId | null = null;
  for (const a of ACTIONS) {
    for (const s of [0, 1] as const) {
      if (next.keys[a][s] === code && !(a === action && s === slot)) {
        next.keys[a][s] = null;
        if (a !== action) displaced = a;
      }
    }
  }
  next.keys[action][slot] = code;
  return { ok: true, bindings: next, displaced };
}

/** code → actions (normally one). Rebuild after every change. */
export function buildLookup(b: Bindings): Map<string, ActionId[]> {
  const m = new Map<string, ActionId[]>();
  for (const a of ACTIONS)
    for (const c of b.keys[a]) {
      if (!c) continue;
      const list = m.get(c);
      if (list) list.push(a);
      else m.set(c, [a]);
    }
  return m;
}

const NAMED: Record<string, string> = {
  Space: 'Space',
  ShiftLeft: 'Shift',
  ShiftRight: 'R-Shift',
  ControlLeft: 'Ctrl',
  ControlRight: 'R-Ctrl',
  AltLeft: 'Alt',
  AltRight: 'R-Alt',
  Tab: 'Tab',
  Enter: 'Enter',
  Backspace: 'Backspace',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Mouse0: 'LMB',
  Mouse1: 'MMB',
  Mouse2: 'RMB',
  WheelUp: 'Wheel ↑',
  WheelDown: 'Wheel ↓',
};

/** Short label for a code ("KeyW" → "W", "Digit3" → "3", "Mouse2" → "RMB"). */
export function codeLabel(code: string | null): string {
  if (!code) return '—';
  if (NAMED[code]) return NAMED[code]!;
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
  return code;
}

/** First bound key of an action as a label, for tooltips ("Press E to use"). */
export function keyLabelFor(b: Bindings, action: ActionId): string {
  return codeLabel(b.keys[action][0] ?? b.keys[action][1]);
}

// ---- gamepad button table (rebindable) ----
export type PadTable = Partial<Record<ActionId, number>>;
const PAD_KEY = 'tf-pad-bindings';

function validButton(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 15 && n !== PAD_PAUSE_BUTTON;
}

/** Merge a saved pad table over the defaults. Only actions that have a default pad button are accepted; duplicates dropped. */
export function normalizePad(raw: unknown): PadTable {
  const out: PadTable = { ...PAD_BUTTONS };
  if (!raw || typeof raw !== 'object') return out;
  const src = raw as Record<string, unknown>;
  const used = new Set<number>();
  const merged: PadTable = {};
  for (const a of Object.keys(PAD_BUTTONS) as ActionId[]) {
    const v = src[a];
    if (validButton(v) && !used.has(v)) {
      merged[a] = v;
      used.add(v);
    }
  }
  // actions with no valid saved value keep their default only when that button is free
  for (const a of Object.keys(PAD_BUTTONS) as ActionId[]) {
    if (merged[a] !== undefined) continue;
    const d = PAD_BUTTONS[a]!;
    if (!used.has(d)) {
      merged[a] = d;
      used.add(d);
    }
  }
  return merged;
}

export function loadPad(storage?: StorageLike): PadTable {
  try {
    const st = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    const raw = st?.getItem(PAD_KEY);
    return raw ? normalizePad(JSON.parse(raw)) : { ...PAD_BUTTONS };
  } catch {
    return { ...PAD_BUTTONS };
  }
}

export function savePad(t: PadTable, storage?: StorageLike): void {
  try {
    const st = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    st?.setItem(PAD_KEY, JSON.stringify(t));
  } catch {
    /* session only */
  }
}

/** Give `button` to `action`. The action that owned it swaps to the old button of `action`, so every action keeps one. */
export function rebindPad(t: PadTable, action: ActionId, button: number): { ok: boolean; table: PadTable; swapped: ActionId | null } {
  if (!validButton(button) || t[action] === undefined) return { ok: false, table: t, swapped: null };
  const next: PadTable = { ...t };
  const old = t[action]!;
  let swapped: ActionId | null = null;
  for (const a of Object.keys(next) as ActionId[]) {
    if (a !== action && next[a] === button) {
      next[a] = old;
      swapped = a;
    }
  }
  next[action] = button;
  return { ok: true, table: next, swapped };
}

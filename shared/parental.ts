export type ProfileKind = 'child' | 'adult';

export interface ParentalState {
  profile: ProfileKind;
  /** 4-digit PIN hash (simple non-crypto for local gate). Empty = unset. */
  pinHash: string;
  breakMinutes: number;
  quietStartHour: number;
  quietEndHour: number;
  playStartedAt: number;
  lastBreakRemindAt: number;
  hardcoreUnlocked: boolean;
}

export function hashPin(pin: string): string {
  let h = 2166136261;
  for (let i = 0; i < pin.length; i++) {
    h ^= pin.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `p${(h >>> 0).toString(16)}`;
}

export function defaultParental(): ParentalState {
  return {
    profile: 'child',
    pinHash: '',
    breakMinutes: 45,
    quietStartHour: 21,
    quietEndHour: 7,
    playStartedAt: Date.now(),
    lastBreakRemindAt: 0,
    hardcoreUnlocked: false,
  };
}

export function verifyPin(state: ParentalState, pin: string): boolean {
  if (!state.pinHash) return pin.length >= 4;
  return state.pinHash === hashPin(pin);
}

export function needsPinFor(state: ParentalState, action: 'hardcore' | 'settings' | 'purchase' | 'external'): boolean {
  if (state.profile === 'adult' && action !== 'hardcore') return false;
  if (action === 'hardcore') return true;
  return state.profile === 'child';
}

export function inQuietHours(state: ParentalState, now = new Date(Date.now())): boolean { // Date.now: the room clock (K2 replay stubs it)
  const h = now.getHours();
  const { quietStartHour: a, quietEndHour: b } = state;
  if (a === b) return false;
  if (a < b) return h >= a && h < b;
  return h >= a || h < b;
}

export function shouldRemindBreak(state: ParentalState, nowMs = Date.now()): boolean {
  const elapsedMin = (nowMs - state.playStartedAt) / 60000;
  if (elapsedMin < state.breakMinutes) return false;
  if (state.lastBreakRemindAt && nowMs - state.lastBreakRemindAt < 10 * 60000) return false;
  return true;
}

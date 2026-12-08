/**
 * QA-INBOX-2 (LIVEOPS): who may send a QA report to the studio on their own.
 * A report leaves the device (an "external" action in shared/parental.ts terms), so a child or a toddler cannot send
 * one with a tap of their own: a grown-up confirms with the parent PIN, or — when no PIN is set — holds Send for
 * HOLD_MS (a quick tap by a small finger does nothing). Adults and guests send with one tap, as before.
 * Pure: the client (client/src/ui/qa-grownup.ts) draws it, tests/qa-inbox2-gate.test.ts checks it.
 */
import { verifyPin } from './parental.ts';

export const HOLD_MS = 1500;

export type GateMode = 'none' | 'pin' | 'hold';
export type DeviceKind = 'adult' | 'child' | 'toddler' | 'guest' | undefined;

/**
 * Who is playing decides: the device profile kind (from the age asked at registration, J1 #10) when there is one —
 * child / toddler need a grown-up, adult / guest do not. Without a device profile (old links, tests) the game's
 * parental profile decides. (A solo world always starts with parental.profile 'child' and the device profile is not
 * copied into it, so reading only `parental` would stop the owner himself on every report.)
 */
export function reportGate(parental: { profile: 'child' | 'adult'; pinHash: string } | undefined, kind?: DeviceKind): GateMode {
  const young = kind ? kind === 'child' || kind === 'toddler' : parental?.profile === 'child';
  if (!young) return 'none';
  return parental?.pinHash ? 'pin' : 'hold';
}

/** PIN check for the gate: only a set PIN is accepted (no "any 4 digits" fallback here). */
export function gatePinOk(pinHash: string, pin: string): boolean {
  return !!pinHash && pin.length >= 4 && verifyPin({ pinHash } as Parameters<typeof verifyPin>[0], pin);
}

/** A hold passes when the finger stayed down for HOLD_MS without lifting. */
export const holdPassed = (downAt: number, now: number): boolean => downAt > 0 && now - downAt >= HOLD_MS;

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE_RE = /\+?\d(?:[\s()-]{0,2}\d){6,}/g;
/** What the player typed: e-mail addresses and phone-like runs of 7+ digits become [email] / [number]. */
export const scrubContacts = (s: string): string => s.replace(EMAIL_RE, '[email]').replace(PHONE_RE, '[number]');
/** Machine-made text keeps its numbers (dates, positions); only e-mail addresses are masked. */
export const scrubEmails = (s: string): string => s.replace(EMAIL_RE, '[email]');

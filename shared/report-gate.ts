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
/**
 * Who is playing decides, through the game's own parental profile — like every other child rule. Since LEAD S-235ca06
 * it follows the device profile's age (child / toddler → 'child', adult / guest → 'adult'), and `parental` is a
 * per-phone LOCAL_KEY in online rooms, so no special case for the device profile is needed here any more (S-90283dc).
 * A parent who switched this phone to the adult profile with the PIN has made that choice for every rule, this one too.
 */
export function reportGate(parental: { profile: 'child' | 'adult'; pinHash: string } | undefined): GateMode {
  if (parental?.profile !== 'child') return 'none';
  return parental.pinHash ? 'pin' : 'hold';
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

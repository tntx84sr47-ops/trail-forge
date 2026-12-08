// QA-INBOX-2 (LIVEOPS): a child / toddler cannot send a QA report alone; contacts are masked (shared/report-gate.ts).
import { describe, expect, it } from 'vitest';
import { HOLD_MS, gatePinOk, holdPassed, reportGate, scrubContacts, scrubEmails } from '../shared/report-gate.ts';
import { hashPin } from '../shared/parental.ts';
import { checkQaSubmit, QA_VERSION } from '../shared/qa-inbox.ts';

describe('QA-INBOX-2 report gate', () => {
  it('adults and guests send with one tap; a child or toddler needs a grown-up (PIN when set, else a hold)', () => {
    expect(reportGate({ profile: 'adult', pinHash: '' })).toBe('none');
    expect(reportGate({ profile: 'adult', pinHash: '' }, 'guest')).toBe('none');
    expect(reportGate({ profile: 'child', pinHash: '' })).toBe('hold');
    expect(reportGate({ profile: 'child', pinHash: hashPin('2468') })).toBe('pin');
    // the device profile (age at registration) decides when there is one
    expect(reportGate({ profile: 'adult', pinHash: '' }, 'toddler')).toBe('hold');
    expect(reportGate({ profile: 'adult', pinHash: hashPin('1357') }, 'child')).toBe('pin');
    expect(reportGate(undefined, 'adult')).toBe('none');
    // the owner: adult device profile in a solo world that started with parental.profile 'child' — no gate
    expect(reportGate({ profile: 'child', pinHash: '' }, 'adult')).toBe('none');
    expect(reportGate({ profile: 'child', pinHash: '' }, 'guest')).toBe('none');
  });
  it('the PIN must match a set PIN (no "any 4 digits" fallback); a hold needs the full 1.5 s', () => {
    const h = hashPin('2468');
    expect(gatePinOk(h, '2468')).toBe(true);
    expect(gatePinOk(h, '1111')).toBe(false);
    expect(gatePinOk('', '1234')).toBe(false);
    expect(HOLD_MS).toBe(1500);
    expect(holdPassed(1000, 1000 + HOLD_MS - 1)).toBe(false);
    expect(holdPassed(1000, 1000 + HOLD_MS)).toBe(true);
    expect(holdPassed(0, 99_999)).toBe(false); // finger lifted
  });
  it('contacts: e-mails and phones leave the note; machine text keeps dates and positions', () => {
    expect(scrubContacts('папа dad@mail.ru, +7 (912) 345-67-89, дерево у 12.5')).toBe('папа [email], [number], дерево у 12.5');
    expect(scrubEmails('2026-12-08T03:00:00Z pos=1234.5,2.0 a@b.co')).toBe('2026-12-08T03:00:00Z pos=1234.5,2.0 [email]');
  });
  it('the server masks them too (old clients)', () => {
    const r = checkQaSubmit({ v: QA_VERSION, device: 'd_abcdefghijklmnop', note: 'call 89123456789 or x@y.ru', text: 'note: x@y.ru at 2026-12-08', cats: ['other'] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.rec.note).toBe('call [number] or [email]');
    expect(r.rec.text).toBe('note: [email] at 2026-12-08');
  });
});

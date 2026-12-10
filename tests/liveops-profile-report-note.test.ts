import { describe, expect, it } from 'vitest';
import { reportNoteKey } from '../client/src/ui/profile-report-note';
import ru from '../client/src/i18n/ru.json';
import en from '../client/src/i18n/en.json';

const kid = (pinHash = '') => ({ profile: 'child' as const, pinHash });
const adult = (pinHash = '') => ({ profile: 'adult' as const, pinHash });

describe('LIVEOPS S-13e2433: a profile switch says what it did to QA reports', () => {
  it('child → adult: reports now go without the grown-up step', () => {
    expect(reportNoteKey(kid('h'), adult('h'))).toBe('liveops.reports_no_pin');
    expect(reportNoteKey(kid(), adult())).toBe('liveops.reports_no_pin'); // no PIN set: the hold goes too
  });
  it('adult → child: a grown-up sends them again', () => {
    expect(reportNoteKey(adult('h'), kid('h'))).toBe('liveops.reports_grownup');
  });
  it('nothing when the switch was refused or did not happen', () => {
    expect(reportNoteKey(kid('h'), kid('h'))).toBeNull(); // child → adult refused without the PIN
    expect(reportNoteKey(adult(), adult())).toBeNull();
    expect(reportNoteKey(undefined, adult())).toBeNull();
  });
  it('both lines in RU and EN', () => {
    for (const k of ['liveops.reports_no_pin', 'liveops.reports_grownup']) {
      expect((ru as Record<string, string>)[k]).toBeTruthy();
      expect((en as Record<string, string>)[k]).toBeTruthy();
    }
    expect((ru as Record<string, string>)['liveops.reports_no_pin']).toContain('без PIN');
  });
});

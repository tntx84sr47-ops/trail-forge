/* ==== LIVEOPS ==== S-1ae49a1: the menu's version line names the save format. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { saveVersionText } from '../client/src/ui/save-version-line';
import { SAVE_VERSION } from '../shared/save.ts';

describe('S-1ae49a1: save version on the menu line', () => {
  it('RU and EN', () => {
    expect(saveVersionText(4, 'ru')).toBe('сохранения v4');
    expect(saveVersionText(4, 'en')).toBe('saves v4');
  });
  it('shows the real SAVE_VERSION, read from shared/save.ts (not a copy)', () => {
    expect(readFileSync('client/src/ui/save-version-line.ts', 'utf8')).toContain("import { SAVE_VERSION } from '@shared/save.ts'");
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(4);
  });
  it('hooked from the LIVEOPS block of main.ts; hud.ts untouched', () => {
    expect(readFileSync('client/src/main.ts', 'utf8')).toContain('watchSaveVersionLine(() => (getLocale() === \'ru\' ? \'ru\' : \'en\')); // S-1ae49a1');
    expect(readFileSync('client/src/ui/hud.ts', 'utf8')).not.toContain('save-version-line');
  });
});

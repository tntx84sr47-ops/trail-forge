import { describe, expect, it } from 'vitest';
import en from '../client/src/i18n/en.json';
import ru from '../client/src/i18n/ru.json';
import { PANEL_I18N_EXACT, PANEL_I18N_PREFIX } from '../client/src/ui/panels/panel-i18n-table.ts';

const E = en as Record<string, string>;
const R = ru as Record<string, string>;

describe('L-i18n panel table (controls / parental / photo)', () => {
  it('EN text of every key is exactly the hud.ts literal (English unchanged); RU has every key, translated', () => {
    for (const [lit, k] of [...Object.entries(PANEL_I18N_EXACT), ...Object.entries(PANEL_I18N_PREFIX)]) {
      expect(E[k], k).toBe(lit);
      expect(R[k], k).toBeTruthy();
      expect(R[k], k).not.toBe(lit);
    }
  });
});

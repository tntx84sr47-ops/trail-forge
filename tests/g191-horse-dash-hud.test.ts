import { describe, it, expect } from 'vitest';
import { AA_HORSE } from '../shared/horse-aa.ts';
import { dashButtonLabel, stamWarnForDash } from '../shared/horse-dash-hud.ts';

describe('G191 horse Dash / stamina HUD', () => {
  it('warns when stamina is below Dash cost', () => {
    expect(stamWarnForDash(AA_HORSE.staminaDashCost)).toBe(false);
    expect(stamWarnForDash(AA_HORSE.staminaDashCost - 1)).toBe(true);
  });

  it('labels Dash with block reason', () => {
    expect(dashButtonLabel({ dashT: 1, cdSec: 0, ok: true }, 'en')).toBe('Dash!');
    expect(dashButtonLabel({ dashT: 0, cdSec: 3, ok: false, reason: 'cd' }, 'en')).toBe('Dash 3s');
    expect(dashButtonLabel({ dashT: 0, cdSec: 0, ok: false, reason: 'stamina' }, 'en')).toContain(
      String(AA_HORSE.staminaDashCost),
    );
    expect(dashButtonLabel({ dashT: 0, cdSec: 0, ok: false, reason: 'pack' }, 'ru')).toBe('Груз');
    expect(dashButtonLabel({ dashT: 0, cdSec: 0, ok: true }, 'en')).toBe('Dash');
  });
});

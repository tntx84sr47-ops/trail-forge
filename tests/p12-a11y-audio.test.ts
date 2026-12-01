import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';

describe('P12 a11y + auto quality commands', () => {
  it('setA11y toggles flags and clamps text scale', () => {
    const g = createGame({ seed: 3 });
    g.command({ type: 'setA11y', key: 'contrast', value: true });
    g.command({ type: 'setA11y', key: 'oneHand', value: true });
    g.command({ type: 'setA11y', key: 'colorblind', value: true });
    g.command({ type: 'setA11y', key: 'vibrate', value: false });
    g.command({ type: 'setA11y', key: 'textScale', value: 2 });
    expect(g.state.a11y.contrast).toBe(true);
    expect(g.state.a11y.oneHand).toBe(true);
    expect(g.state.a11y.colorblind).toBe(true);
    expect(g.state.a11y.vibrate).toBe(false);
    expect(g.state.a11y.textScale).toBeLessThanOrEqual(1.4);
  });

  it('audio mute + battery saver downgrades high quality', () => {
    const g = createGame({ seed: 4 });
    g.command({ type: 'setQuality', q: 'high' });
    g.command({ type: 'setAudio', master: 0.4, muted: true });
    expect(g.state.audio.muted).toBe(true);
    g.command({ type: 'setBatterySaver', on: true });
    expect(g.state.batterySaver).toBe(true);
    expect(g.state.quality).toBe('medium');
  });

  it('science unlock is idempotent', () => {
    const g = createGame({ seed: 5 });
    g.command({ type: 'scienceUnlock', nodeId: 'cap_1' });
    g.command({ type: 'scienceUnlock', nodeId: 'cap_1' });
    expect(g.state.scienceUnlocked).toEqual(['cap_1']);
  });
});

import { describe, it, expect } from 'vitest';
import { createGame, serializeState, deserializeSave, applySaveBlob, defaultHeroLook, sanitizeHeroLook, SKIN_TONES } from '../shared/index.ts';

describe('H9 hero look', () => {
  it('defaults to an adult man with short dark hair, no beard', () => {
    const l = defaultHeroLook();
    expect(l).toMatchObject({ gender: 'male', hairStyle: 'short', beard: 'none' });
    expect(l.hairColor).toBe('#15100c');
  });

  it('sanitizes garbage and forbids beards on women', () => {
    const l = sanitizeHeroLook({ gender: 'female', beard: 'full', hairColor: 'red', height: 9, skin: 99, top: 'nope' as never });
    expect(l.beard).toBe('none');
    expect(l.hairColor).toBe('#15100c');
    expect(l.height).toBe(1);
    expect(l.skin).toBe(SKIN_TONES.length - 1);
    expect(l.top).toBe('tee');
  });

  it('setHeroLook command updates state and round-trips through save', () => {
    const g = createGame({ seed: 3 });
    g.command({ type: 'setHeroLook', look: { hairStyle: 'bun', gender: 'female', topColor: '#c4553a' } });
    expect(g.state.heroLook).toMatchObject({ hairStyle: 'bun', gender: 'female', topColor: '#c4553a' });
    const code = serializeState(g.state);
    const g2 = createGame({ seed: 3 });
    const blob = deserializeSave(code)!;
    applySaveBlob(g2.state, blob);
    expect(g2.state.heroLook).toMatchObject({ hairStyle: 'bun', gender: 'female', topColor: '#c4553a' });
  });
});

import { describe, it, expect } from 'vitest';
import {
  DIALOGUE_AMB_MUL,
  DIALOGUE_MUSIC_MUL,
  DIALOGUE_SFX_MUL,
  shouldDialogueDuck,
} from '../client/src/audio/dialogue-duck.ts';

describe('G175 dialogue duck', () => {
  it('ducks for dialog, quest scenes, and dialog panel', () => {
    expect(shouldDialogueDuck({ dialog: null, panel: null, sceneCount: 0 })).toBe(false);
    expect(shouldDialogueDuck({ dialog: { npcId: 'a' }, panel: null })).toBe(true);
    expect(shouldDialogueDuck({ dialog: null, panel: 'bag', sceneCount: 2 })).toBe(true);
    expect(shouldDialogueDuck({ dialog: null, panel: 'dialog', sceneCount: 0 })).toBe(true);
    expect(shouldDialogueDuck({ dialog: null, panel: 'bag', sceneCount: 0 })).toBe(false);
  });

  it('cuts SFX harder than music under story', () => {
    expect(DIALOGUE_SFX_MUL).toBeLessThan(DIALOGUE_MUSIC_MUL);
    expect(DIALOGUE_SFX_MUL).toBeLessThan(0.3);
    expect(DIALOGUE_AMB_MUL).toBeLessThan(0.4);
  });
});

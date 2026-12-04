import { describe, it, expect } from 'vitest';
import { TOOL_FOR } from '../shared/data.ts';
import en from '../client/src/i18n/en.json';
import ru from '../client/src/i18n/ru.json';

describe('gather card labels', () => {
  const kinds = [...new Set([...Object.keys(TOOL_FOR), 'carcass'])];
  for (const [name, dict] of [['en', en], ['ru', ru]] as const) {
    it(`every gatherable kind has a ${name} label (no raw key in the HUD)`, () => {
      for (const k of kinds) expect((dict as Record<string, string>)[`gather.${k}`], `gather.${k}`).toBeTruthy();
    });
  }
  it('ru has Cyrillic, en has none', () => {
    expect((ru as Record<string, string>)['gather.carcass']).toMatch(/[а-я]/i);
    expect((en as Record<string, string>)['gather.carcass']).not.toMatch(/[а-я]/i);
  });
});

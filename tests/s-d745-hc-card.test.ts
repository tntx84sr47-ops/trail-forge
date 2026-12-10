// S-d7450bf: one «Hardcore: hits hurt for real» line at the first Hardcore fight; never in gentle worlds.
import { describe, it, expect } from 'vitest';
import { FIRST_AID_KEY, FIRST_AID_KEY_HC, HardcoreFirstCard, hcCardLine } from '../client/src/combat/first-fight-aid.ts';

describe('S-d7450bf Hardcore first-fight card', () => {
  it('says the line once when the first Hardcore fight starts, waiting for a free banner', () => {
    const c = new HardcoreFirstCard();
    const said: string[] = [];
    const say = (t: string) => { said.push(t); };
    expect(c.tick({ on: true, fought: false, key: FIRST_AID_KEY_HC }, true, say, false)).toBeNull(); // no fight yet
    expect(c.tick({ on: true, fought: true, key: FIRST_AID_KEY_HC }, true, say, true)).toBeNull(); // banner busy
    expect(c.tick({ on: true, fought: true, key: FIRST_AID_KEY_HC }, true, say, false)).toBe(hcCardLine(true));
    expect(c.tick({ on: true, fought: true, key: FIRST_AID_KEY_HC }, true, say, false)).toBeNull();
    expect(said).toEqual(['Hardcore: здесь удары ранят по-настоящему — следи за здоровьем и выходи из кругов']);
  });

  it('never in Family / Classic, nor once the first Hardcore fight is over', () => {
    const c = new HardcoreFirstCard();
    const say = () => {};
    expect(c.tick({ on: true, fought: true, key: FIRST_AID_KEY }, false, say, false)).toBeNull();
    expect(c.tick({ on: false, fought: true, key: FIRST_AID_KEY_HC }, false, say, false)).toBeNull();
    expect(hcCardLine(false)).toBe('Hardcore: hits hurt for real here — watch your health and step out of the circles');
  });
});

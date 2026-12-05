/* CLAUDE.md owner rule: no gunpowder or firearms anywhere (melee, bows, crossbows only; capture uses nets, lassos and
   sleep darts). The capture tools keep their internal ids (dart_rifle, net_gun) so old saves load, but nothing the player
   reads may name a gun: every RU/EN text is scanned for firearm words. */
import { describe, it, expect } from 'vitest';
import en from '../client/src/i18n/en.json';
import ru from '../client/src/i18n/ru.json';

const GUN_EN = /\b(rifles?|guns?|pistols?|muskets?|shotguns?|revolvers?|gunpowder|firearms?|bullets?|cannons?)\b/i;
const GUN_RU = /(ружь|ружей|пистолет|винтовк|мушкет|револьвер|порох|пул[яиюе]\b|пушк|огнестрел|сетемёт|сетемет)/i;

describe('no firearms in what the player reads', () => {
  it('EN texts', () => {
    const bad = Object.entries(en as Record<string, unknown>).filter(([, v]) => typeof v === 'string' && GUN_EN.test(v));
    expect(bad).toEqual([]);
  });
  it('RU texts', () => {
    const bad = Object.entries(ru as Record<string, unknown>).filter(([, v]) => typeof v === 'string' && GUN_RU.test(v));
    expect(bad).toEqual([]);
  });
  it('the capture tools read as a blowpipe and a throwing net', () => {
    expect((en as Record<string, string>)['item.dart_rifle']).toMatch(/blowpipe/i);
    expect((ru as Record<string, string>)['item.net_gun']).toMatch(/сеть/i);
  });
});

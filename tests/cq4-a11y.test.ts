/* COMBAT CQ4-6 — fight accessibility: colour-free telegraph overlay switch, danger buzz hit test, resume banner. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { teleAidOn, teleDanger } from '../client/src/combat/tele-aid-rules.ts';
import { DUNGEON_DEFS } from '../shared/combat/dungeons.ts';
import { createGame } from '../shared/index.ts';

const MOB = { radius: 1.5, length: 2, angle: 1 };
// the client i18n module reads localStorage when it loads: a stub, then a dynamic import
const mem: Record<string, string> = { 'tf.locale': 'en' }; // a saved locale: i18n never reads navigator (absent on CI's Node)
(globalThis as unknown as { navigator?: { language: string } }).navigator ??= { language: 'en' };
(globalThis as unknown as { localStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> }).localStorage ??= {
  getItem: (k) => mem[k] ?? null,
  setItem: (k, v) => void (mem[k] = String(v)),
  removeItem: (k) => void delete mem[k],
};
const { DungeonBanner } = await import('../client/src/combat/dungeon-banner.ts');

describe('CQ4-6 telegraph overlay follows the existing accessibility switches', () => {
  it('on with contrast or colorblind, off by default (a fresh game draws no overlay)', () => {
    expect(teleAidOn(createGame({ seed: 1 }).state.a11y)).toBe(false);
    expect(teleAidOn({ contrast: true })).toBe(true);
    expect(teleAidOn({ colorblind: true })).toBe(true);
    expect(teleAidOn({ vibrate: true })).toBe(false);
    expect(teleAidOn(undefined)).toBe(false);
  });
  it('both renderers feed the overlay with the same spec as the base decal and buzz only through haptics', () => {
    for (const f of ['client/src/combat/mob-render.ts', 'client/src/combat/boss-render.ts']) {
      const src = readFileSync(f, 'utf8');
      expect(src).toContain('this.tele.spawn(spec);');
      expect(src).toContain('this.aid.spawn(spec);');
      expect(src).toMatch(/this\.aid\.update\(dt, teleAidOn\(state\.a11y\)( \|\| firstFightAid\.(on|tick\(state, dt\)))?\);/); // + S-a9f217c first fight
      expect(src).toMatch(/teleDanger\([^)]*\)\) haptics\.pulse\('hit'\)/);
      expect(src).not.toContain('navigator.vibrate'); // the switch, battery saver and reduced motion live in haptics
    }
  });
});

describe('CQ4-6 danger buzz: the local player inside the telegraphed shape (same test as the server)', () => {
  it('circle round the aim', () => {
    const ev = { shape: 'circle' as const, x: 10, z: 10, yaw: 0, radius: 2 };
    expect(teleDanger(ev, { x: 11, z: 10.5 }, MOB)).toBe(true);
    expect(teleDanger(ev, { x: 12.5, z: 10 }, MOB)).toBe(false);
  });
  it('cone and strip start at the attacker and point along its yaw', () => {
    const cone = { shape: 'cone' as const, x: 0, z: 0, yaw: 0, radius: 3, length: 3, angle: 1.2 };
    expect(teleDanger(cone, { x: 0, z: 2 }, MOB)).toBe(true);
    expect(teleDanger(cone, { x: 0, z: -2 }, MOB)).toBe(false); // behind
    const strip = { shape: 'strip' as const, x: 0, z: 0, yaw: Math.PI / 2, radius: 2, length: 6 };
    expect(teleDanger(strip, { x: 5, z: 0.5 }, MOB)).toBe(true);
    expect(teleDanger(strip, { x: 5, z: 1.5 }, MOB)).toBe(false); // half-width is radius / 2
  });
  it('missing sizes fall back to the renderer defaults', () => {
    expect(teleDanger({ shape: 'circle', x: 0, z: 0, yaw: 0 }, { x: 1.4, z: 0 }, MOB)).toBe(true);
    expect(teleDanger({ shape: 'circle', x: 0, z: 0, yaw: 0 }, { x: 1.4, z: 0 }, { radius: 1, length: 1, angle: 1 })).toBe(false);
  });
});

describe('CQ4-6 resume banner when a dungeon run starts past its first room', () => {
  const id = Object.keys(DUNGEON_DEFS).find((k) => DUNGEON_DEFS[k]!.rooms.length >= 3)!;
  const n = DUNGEON_DEFS[id]!.rooms.length;
  it('Hardcore names the checkpoint room; Family has no numbers (it never loses progress)', () => {
    expect(DungeonBanner.text(`dungeon:${id}:start:1`, false, false)).toMatch(new RegExp(`^Back at checkpoint: room 2 of ${n} · `));
    expect(DungeonBanner.text(`dungeon:${id}:start:1`, false, true)).toMatch(new RegExp(`^Снова с контрольной точки: зал 2 из ${n} · `));
    const fam = DungeonBanner.text(`dungeon:${id}:start:2`, true, false)!;
    expect(fam).toMatch(/^Picking up where you left off · /);
    expect(fam).not.toMatch(/\d/);
    expect(DungeonBanner.text(`dungeon:${id}:start:2`, true, true)).toMatch(/^Продолжаем с того места, где остановились · /);
  });
  it('a fresh start (room 0) and a room change read as before', () => {
    expect(DungeonBanner.text(`dungeon:${id}:start:0`, false, false)).not.toMatch(/checkpoint|left off/);
    expect(DungeonBanner.text(`dungeon:${id}:room:2`, false, false)).not.toMatch(/checkpoint|left off/);
  });
});

import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { serializeState, deserializeSave } from '../shared/save.ts';
import { NEW_WORLD_V, bootWorldV, canMigrateWorld, saveFitsWorld, saveWorldV } from '../shared/migrate/world-version.ts';

/** T-36 A4: new worlds are v2; family v1 worlds stay v1 and are never loaded into (or overwritten by) a v2 world. */
describe('world version release rules', () => {
  it('boot: brand-new device -> v2; a device with a family (v1) save -> v1; URL and last played win; rooms decide online', () => {
    expect(NEW_WORLD_V).toBe(2);
    expect(bootWorldV({})).toBe(2);
    expect(bootWorldV({ hasV1Save: true })).toBe(1);
    expect(bootWorldV({ hasV1Save: true, last: '2' })).toBe(2);
    expect(bootWorldV({ last: '1' })).toBe(1);
    expect(bootWorldV({ url: '2', hasV1Save: true })).toBe(2);
    expect(bootWorldV({ url: '1' })).toBe(1);
    // online: the room's version, whatever the device has
    expect(bootWorldV({ net: { seed: 1 }, url: '2' })).toBe(1);
    expect(bootWorldV({ net: { worldV: 2 }, hasV1Save: true })).toBe(2);
    // automated browsers keep v1 unless asked; ?world=auto applies the device rule
    expect(bootWorldV({ automated: true })).toBe(1);
    expect(bootWorldV({ automated: true, url: 'auto' })).toBe(2);
    expect(bootWorldV({ automated: true, url: 'auto', hasV1Save: true })).toBe(1);
  });

  it('a v1 save is byte-identical to before (no worldV key); a v2 save records worldV 2', () => {
    const v1 = createGame({ seed: 5 });
    const code1 = serializeState(v1.state);
    expect(deserializeSave(code1)!.worldV).toBeUndefined();
    expect(saveWorldV(deserializeSave(code1))).toBe(1);
    const v2 = createGame({ seed: 5, worldV: 2 });
    const blob2 = deserializeSave(serializeState(v2.state))!;
    expect(blob2.worldV).toBe(2);
    expect(saveFitsWorld(blob2, 2)).toBe(true);
    expect(saveFitsWorld(blob2, 1)).toBe(false);
  });

  it('a family v1 save is refused by a v2 game (state untouched) and still loads into v1; v2 loads into v2', () => {
    const fam = createGame({ seed: 9 });
    fam.state.captureScore = 777;
    const famCode = serializeState(fam.state);

    const g2 = createGame({ seed: 9, worldV: 2 });
    const before = g2.state.captureScore;
    g2.command({ type: 'importSave', code: famCode });
    expect(g2.state.captureScore).toBe(before);
    expect(g2.state.worldV).toBe(2);

    const g1 = createGame({ seed: 9 });
    g1.command({ type: 'importSave', code: famCode });
    expect(g1.state.captureScore).toBe(777);

    const w2 = createGame({ seed: 9, worldV: 2 });
    w2.state.captureScore = 31;
    const g2b = createGame({ seed: 9, worldV: 2 });
    g2b.command({ type: 'importSave', code: serializeState(w2.state) });
    expect(g2b.state.captureScore).toBe(31);
    const g1b = createGame({ seed: 9 });
    g1b.command({ type: 'importSave', code: serializeState(w2.state) });
    expect(g1b.state.captureScore).not.toBe(31);
  });

  it('no migration between versions (not safe: builds stand on their own terrain)', () => {
    expect(canMigrateWorld(1, 2).ok).toBe(false);
    expect(canMigrateWorld(2, 1).ok).toBe(false);
    expect(canMigrateWorld(1, 1).ok).toBe(true);
  });
});

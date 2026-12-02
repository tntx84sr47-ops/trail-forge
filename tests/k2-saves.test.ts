import { describe, it, expect } from 'vitest';
import {
  createGame,
  serializeState,
  deserializeSave,
  encodeSaveCode,
  saveFilePayload,
  codeFromSaveText,
  SAVE_VERSION,
} from '../shared/index.ts';
import { addItem, itemQty } from '../shared/inventory.ts';

function playSome(seed = 7) {
  const g = createGame({ seed, mapId: 'moontrail' });
  addItem(g.state.inventory, 'wood', 12);
  g.state.coins = 77;
  g.state.vitals.level = 4;
  for (let i = 0; i < 40; i++) g.tick(0.1);
  return g;
}

describe('K2 saves: versions, migrations, backup', () => {
  it('current saves carry the current version and load back', () => {
    const a = playSome();
    const code = serializeState(a.state);
    expect(deserializeSave(code)?.v).toBe(SAVE_VERSION);
    const b = createGame({ seed: 1, mapId: 'moontrail' });
    b.command({ type: 'importSave', code });
    expect(itemQty(b.state.inventory, 'wood')).toBeGreaterThanOrEqual(12);
    expect(b.state.coins).toBe(77);
    expect(b.state.vitals.level).toBe(4);
  });

  it('autosave restore is silent, a manual load still toasts', () => {
    const a = playSome();
    const code = serializeState(a.state);
    const toasts = (silent: boolean) => {
      const b = createGame({ seed: 1, mapId: 'moontrail' });
      b.drainEvents();
      b.command({ type: 'importSave', code, silent });
      return b.drainEvents().filter((e) => e.type === 'toast' && e.key === 'toast.save_loaded').length;
    };
    expect(toasts(true)).toBe(0);
    expect(toasts(false)).toBe(1);
  });

  it('a save from the previous format (v3) still loads', () => {
    const a = playSome();
    const blob = JSON.parse(Buffer.from(serializeState(a.state), 'base64').toString('utf8'));
    blob.v = 3;
    const b = createGame({ seed: 2, mapId: 'moontrail' });
    b.command({ type: 'importSave', code: encodeSaveCode(JSON.stringify(blob)) });
    expect(itemQty(b.state.inventory, 'wood')).toBeGreaterThanOrEqual(12);
    expect(b.state.coins).toBe(77);
  });

  it('a very old save (v1: only inventory/vitals) loads and keeps new-game defaults for the rest', () => {
    const v1 = {
      v: 1,
      seed: 42,
      mapId: 'moontrail',
      score: 5,
      state: { inventory: [{ id: 'wood', qty: 3 }], vitals: { hp: 50, level: 2 }, npcs: [{ bogus: true }], villages: [] },
    };
    const b = createGame({ seed: 3, mapId: 'moontrail' });
    const npcsBefore = b.state.npcs.length;
    b.command({ type: 'importSave', code: encodeSaveCode(JSON.stringify(v1)) });
    expect(itemQty(b.state.inventory, 'wood')).toBe(3);
    expect(b.state.captureScore).toBe(5);
    expect(b.state.npcs.length).toBe(npcsBefore);
    expect(() => {
      for (let i = 0; i < 20; i++) b.tick(0.1);
    }).not.toThrow();
  });

  it('a save from a future version or garbage is rejected without touching the game', () => {
    const b = createGame({ seed: 4, mapId: 'moontrail' });
    b.state.coins = 11;
    const future = encodeSaveCode(JSON.stringify({ v: SAVE_VERSION + 1, seed: 1, mapId: 'moontrail', score: 0 }));
    expect(deserializeSave(future)).toBeNull();
    b.command({ type: 'importSave', code: future });
    b.command({ type: 'importSave', code: 'not a save' });
    expect(b.state.coins).toBe(11);
  });

  it('backup file round-trips: file text → code → same game', () => {
    const a = playSome(9);
    const file = saveFilePayload(a.state);
    expect(file.name.endsWith('.tfsave')).toBe(true);
    const code = codeFromSaveText(file.text);
    expect(code).toBe(serializeState(a.state));
    const b = createGame({ seed: 5, mapId: 'moontrail' });
    b.command({ type: 'importSave', code });
    expect(itemQty(b.state.inventory, 'wood')).toBe(itemQty(a.state.inventory, 'wood'));
    expect(b.state.coins).toBe(a.state.coins);
  });

  it('a bare code pasted as text (with stray newlines) also works', () => {
    const a = playSome(11);
    const code = serializeState(a.state);
    const wrapped = code.replace(/(.{60})/g, '$1\n');
    expect(codeFromSaveText(wrapped)).toBe(code);
  });
});

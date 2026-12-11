import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createGame, serializeState, deserializeSave, codeFromSaveText, SAVE_VERSION } from '../shared/index.ts';

/**
 * FIN-4 (owner rule: family worlds are never broken by an update): saves written by REAL older builds of the game
 * (generated from git commits of 2026-12-06 / 12-08 / 12-10: a v2 world, 2.5 minutes of play, a tamed horse, 4 villages)
 * must load into the current build with everything the family owns, keep playing, and round-trip again.
 * A v2 world only loads into a v2 game (saveFitsWorld), so the test games are created with worldV: 2 like the client does for such a save.
 * Regenerate: git worktree add <dir> <sha>; symlink node_modules; run a vitest that does createGame({seed:7,mapId:'moontrail',worldV:2}), adds items, ticks 1500x0.1 and writes serializeState (recipe in docs/FIN4-SAVES.md).
 */
// [file stem, world version]: the v2 saves of three builds and the v1 (family, old world) saves of two builds
const CASES = [['aa55a86f', 2], ['0108d167', 2], ['6e4160f5', 2], ['aa55a86f-v1', 1], ['6e4160f5-v1', 1]] as const;
const dir = new URL('./fixtures/saves/', import.meta.url);

describe.each(CASES)('save written by build %s (world v%i)', (sha, wv) => {
  const text = readFileSync(new URL(`old-build-${sha}.tfsave`, dir), 'utf8');
  const sum = JSON.parse(readFileSync(new URL(`old-build-${sha}.json`, dir), 'utf8')) as {
    coins: number; level: number; worldV: number; seed: number; mapId: string; inv: Record<string, number>; villages: number; horses: number; tamed: number; builds: number;
  };
  const code = codeFromSaveText(text);

  it('is a readable save of a supported version', () => {
    const blob = deserializeSave(code);
    expect(blob, 'migrates').not.toBeNull();
    expect(blob!.v).toBe(SAVE_VERSION);
  });

  it('loads with coins, level, bag, world, villages, horse and camp buildings intact', () => {
    const g = createGame({ seed: 1, mapId: 'moontrail', worldV: wv });
    g.drainEvents();
    g.command({ type: 'importSave', code, silent: true });
    const s = g.state as any;
    expect(s.coins).toBe(sum.coins);
    expect(s.vitals.level).toBe(sum.level);
    expect(s.seed).toBe(sum.seed);
    expect(s.mapId).toBe(sum.mapId);
    expect(s.worldV ?? 1).toBe(sum.worldV);
    expect(sum.worldV).toBe(wv);
    const inv = Object.fromEntries(s.inventory.map((r: any) => [r.id, r.qty]));
    for (const [id, q] of Object.entries(sum.inv)) expect(inv[id] ?? 0, `bag ${id}`).toBeGreaterThanOrEqual(q);
    expect(s.villages.length).toBe(sum.villages);
    expect(s.horses.filter((h: any) => h.tamed).length).toBe(sum.tamed);
    expect((s.builds ?? s.structures ?? []).length).toBeGreaterThanOrEqual(sum.builds);
  });

  it('keeps playing for 60 s without an error, nothing of the family is lost, and saves again', () => {
    const g = createGame({ seed: 1, mapId: 'moontrail', worldV: wv });
    g.command({ type: 'importSave', code, silent: true });
    const s = g.state as any;
    const before = { coins: s.coins, level: s.vitals.level, builds: (s.builds ?? s.structures ?? []).length, villages: s.villages.length, tamed: s.horses.filter((h: any) => h.tamed).length };
    for (let i = 0; i < 600; i++) g.tick(0.1);
    expect(s.coins).toBeGreaterThanOrEqual(before.coins);
    expect(s.vitals.level).toBeGreaterThanOrEqual(before.level);
    expect((s.builds ?? s.structures ?? []).length).toBeGreaterThanOrEqual(before.builds);
    expect(s.villages.length).toBe(before.villages);
    expect(s.horses.filter((h: any) => h.tamed).length).toBe(before.tamed);
    const again = serializeState(g.state);
    const h = createGame({ seed: 2, mapId: 'moontrail', worldV: wv });
    h.command({ type: 'importSave', code: again, silent: true });
    expect((h.state as any).coins).toBe(s.coins);
    expect((h.state as any).villages.length).toBe(before.villages);
  });
});

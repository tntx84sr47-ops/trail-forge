import { describe, it, expect } from 'vitest';
import { createGame, serializeState, decodeSaveCode, encodeSaveCode, AWAY_CAP_SEC, awayEmpty } from '../shared/index.ts';

function codeAwayFor(sec: number, mutate?: (g: ReturnType<typeof createGame>) => void) {
  const g = createGame({ seed: 5, mapId: 'moontrail' });
  for (let i = 0; i < 5; i++) g.tick(0.1);
  mutate?.(g);
  const blob = JSON.parse(decodeSaveCode(serializeState(g.state)));
  blob.state.labor.lastWallMs = Date.now() - sec * 1000;
  blob.state.labor.points = 10;
  return { g, code: encodeSaveCode(JSON.stringify(blob)) };
}

describe('K6 while you were away', () => {
  it('a short break produces no summary', () => {
    const { code } = codeAwayFor(60);
    const g = createGame({ seed: 5, mapId: 'moontrail' });
    g.command({ type: 'importSave', code });
    expect(g.state.away).toBeNull();
  });

  it('a long break: farms ripen, villages move on, labor rests; summary is stored', () => {
    const { code } = codeAwayFor(3 * 3600, (src) => {
      src.state.farms.push({ id: 'f0', x: 5, z: 5, growT: 100, ready: false });
      src.state.farms.push({ id: 'f1', x: 9, z: 5, growT: 5000, ready: false });
    });
    const g = createGame({ seed: 5, mapId: 'moontrail' });
    const before = g.villageHash();
    g.command({ type: 'importSave', code });
    const a = g.state.away!;
    expect(a).not.toBeNull();
    expect(a.awaySec).toBeGreaterThan(3 * 3600 - 5);
    expect(a.simSec).toBe(AWAY_CAP_SEC);
    expect(a.farmsTotal).toBe(2);
    expect(a.farmsReady).toBe(1);
    expect(g.state.farms.map((f) => f.ready)).toEqual([true, false]);
    expect(a.laborGain).toBeGreaterThan(50);
    expect(g.villageHash()).not.toBe(before);
    expect(awayEmpty(a)).toBe(false);
  });

  it('simulation is capped at 3 game days regardless of how long the player was away', () => {
    const run = (sec: number) => {
      const { code } = codeAwayFor(sec);
      const g = createGame({ seed: 5, mapId: 'moontrail' });
      g.command({ type: 'importSave', code });
      return g.villageHash();
    };
    expect(run(24 * 3600)).toBe(run(30 * 24 * 3600));
  });

  it('closing the window clears the report; away is not saved', () => {
    const { code } = codeAwayFor(7200);
    const g = createGame({ seed: 5, mapId: 'moontrail' });
    g.command({ type: 'importSave', code });
    g.command({ type: 'openPanel', panel: 'away' });
    g.command({ type: 'openPanel', panel: null });
    expect(g.state.away).toBeNull();
    expect(decodeSaveCode(serializeState(g.state))).not.toContain('farmsReady');
  });
});

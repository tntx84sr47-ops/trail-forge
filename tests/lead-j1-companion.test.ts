import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { serializeState, deserializeSave, applySaveBlob } from '../shared/save.ts';
import { jacPresent, tickJacquelineAi } from '../shared/jacqueline.ts';

const step = (g: ReturnType<typeof createGame>, n = 30) => { for (let i = 0; i < n; i++) g.tick(0.05); };

describe('LEAD J1: optional companion', () => {
  it('old state without the flag keeps her (missing = present)', () => {
    const g = createGame();
    expect(g.state.companions.jacqueline.present).toBeUndefined();
    expect(jacPresent(g.state)).toBe(true);
  });
  it('newGame companion:false makes a solo world; the record survives', () => {
    const g = createGame();
    g.command({ type: 'newGame', mapId: 'florida', character: 'hero', companion: false });
    expect(g.state.companions.jacqueline.present).toBe(false);
    const j = g.state.companions.jacqueline;
    const x0 = j.x, z0 = j.z;
    g.state.player.position.x += 40;
    step(g, 60);
    expect(Math.hypot(j.x - x0, j.z - z0)).toBeLessThan(0.01); // does not follow
    g.command({ type: 'jacquelineOrder', mode: 'guard' });
    expect(j.mode).not.toBe('guard');
  });
  it('setCompanion brings her back beside the player, both ways, never deleted', () => {
    const g = createGame();
    g.command({ type: 'setCompanion', present: false });
    expect(jacPresent(g.state)).toBe(false);
    g.command({ type: 'setCompanion', present: true });
    const j = g.state.companions.jacqueline;
    expect(jacPresent(g.state)).toBe(true);
    expect(Math.hypot(j.x - g.state.player.position.x, j.z - g.state.player.position.z)).toBeLessThan(6);
    expect(j.progress).toBeTruthy();
  });
  it('the AI tick does nothing while absent', () => {
    const g = createGame();
    g.state.companions.jacqueline.present = false;
    const j = g.state.companions.jacqueline;
    const before = JSON.stringify(j);
    tickJacquelineAi(g.state, 0.5, g.heightAt, false);
    expect(JSON.stringify(j)).toBe(before);
  });
  it('a solo world stays solo after save and load', () => {
    const g = createGame();
    g.command({ type: 'setCompanion', present: false });
    const blob = deserializeSave(serializeState(g.state));
    expect(blob).toBeTruthy();
    const g2 = createGame();
    applySaveBlob(g2.state, blob!);
    expect(jacPresent(g2.state)).toBe(false);
  });
});

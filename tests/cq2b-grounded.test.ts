import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game } from '../shared/types.ts';
import { MOB_DEFS, MOB_IDS, lightAt, ensureCombat } from '../shared/combat/mobs.ts';
import { GROUNDED_SWAP, MOB_CLASS, isGrounded, setGrounded, wildSpawnId } from '../shared/combat/grounded.ts';
import { hashJson } from '../shared/multi.ts';

const goDark = (g: Game) => {
  g.state.timeOfDay = 0.9;
  const c = g.state.camp;
  for (let r = 60; r < 600; r += 20)
    for (let a = 0; a < 16; a++) {
      const x = c.x + Math.cos(a) * r;
      const z = c.z + Math.sin(a) * r;
      let ok = true;
      for (let k = 0; k < 8 && ok; k++) ok = lightAt(g.state, x + Math.cos(k) * 45, z + Math.sin(k) * 45, undefined, false) === 0;
      if (ok) {
        const p = g.state.player.position;
        p.x = x;
        p.z = z;
        p.y = g.heightAt(x, z) + 1;
        g.state.player.velocity = { x: 0, y: 0, z: 0 };
        g.state.walkTarget = null;
        return;
      }
    }
  throw new Error('no dark spot');
};
/** Every mob id that appeared during `sec` seconds of night in a dark spot (mobs are cleared now and then). */
const nightSpawns = (grounded: boolean, sec = 240): string[] => {
  const g = createGame({ seed: 11 });
  setGrounded(g.state, grounded);
  goDark(g);
  const seen = new Set<string>();
  for (let t = 0; t < sec; t += 0.05) {
    g.tick(0.05);
    g.state.timeOfDay = 0.9;
    const c = ensureCombat(g.state);
    for (const m of c.mobs) seen.add(m.id);
    if (c.mobs.length > 6) c.mobs.length = 0; // keep the caps open so the spawner keeps rolling
  }
  return [...seen];
};

describe('CQ2b grounded wild spawns', () => {
  it('every mob def is classified, every swap target is a grounded def', () => {
    expect(new Set(Object.keys(MOB_CLASS))).toEqual(new Set(MOB_IDS));
    for (const [from, to] of Object.entries(GROUNDED_SWAP)) {
      expect(MOB_CLASS[from]).toBe('fantasy');
      if (to) {
        expect(MOB_DEFS[to]).toBeTruthy();
        expect(MOB_CLASS[to]).toBe('grounded');
      }
    }
    for (const id of MOB_IDS) if (MOB_CLASS[id] === 'fantasy') expect(id in GROUNDED_SWAP).toBe(true);
  });

  it('off by default: old saves and new worlds keep the Murk spawns, ids pass through', () => {
    const g = createGame({ seed: 2 });
    expect(isGrounded(g.state)).toBe(false);
    expect(wildSpawnId(g.state, 'mist_wisp')).toBe('mist_wisp');
    expect(nightSpawns(false).some((id) => MOB_CLASS[id] === 'fantasy')).toBe(true);
  });

  it('on: the night brings raccoons / wolves / bats, never a Murk creature; off again restores', () => {
    const ids = nightSpawns(true);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.filter((id) => MOB_CLASS[id] === 'fantasy')).toEqual([]);
    const g = createGame({ seed: 2 });
    setGrounded(g.state, true);
    expect(wildSpawnId(g.state, 'shadow_leaper')).toBe('touched_wolf');
    expect(wildSpawnId(g.state, 'murk_guardian')).toBe(null);
    expect(wildSpawnId(g.state, 'touched_boar')).toBe('touched_boar');
    setGrounded(g.state, false);
    expect(wildSpawnId(g.state, 'shadow_leaper')).toBe('shadow_leaper');
    expect('grounded' in g.state.combat!).toBe(false); // switching off leaves no trace in the save
  });

  it('the flag off changes nothing: same world hash as before after a night', () => {
    const run = (touch: boolean) => {
      const g = createGame({ seed: 5 });
      if (touch) setGrounded(g.state, false);
      goDark(g);
      for (let t = 0; t < 60; t += 0.05) g.tick(0.05);
      return hashJson(g.state.combat as never);
    };
    expect(run(true)).toBe(run(false));
  });
});

describe('CQ2b save: combat extras survive a reload', () => {
  it('practice, shot counter and the grounded flag round-trip; old saves load as before', async () => {
    const { serializeState, deserializeSave, applySaveBlob } = await import('../shared/save.ts');
    const rt = (from: Game, to: Game) => applySaveBlob(to.state, deserializeSave(serializeState(from.state))!);
    const { addPractice, practiceOf } = await import('../shared/combat/sling-spin.ts');
    const g = createGame({ seed: 4 });
    addPractice(g.state, g.state.activeId, 'sling', 12);
    setGrounded(g.state, true);
    (ensureCombat(g.state) as { shots?: number }).shots = 7;
    const g2 = createGame({ seed: 4 });
    rt(g, g2);
    expect(practiceOf(g2.state, g2.state.activeId, 'sling')).toBe(12);
    expect(isGrounded(g2.state)).toBe(true);
    expect((g2.state.combat as { shots?: number }).shots).toBe(7);
    const g3 = createGame({ seed: 4 });
    rt(createGame({ seed: 4 }), g3);
    expect(isGrounded(g3.state)).toBe(false);
    expect(practiceOf(g3.state, g3.state.activeId, 'sling')).toBe(0);
  });
});

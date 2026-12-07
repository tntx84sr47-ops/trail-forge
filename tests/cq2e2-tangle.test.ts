// CQ2-e2: nets and lassos tangle (net patch halves walking speed); the client tangle cue.
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import type { GameEvent } from '../shared/types.ts';
import { ensureCombat, spawnMob } from '../shared/combat/mobs.ts';
import { DROVER_TANGLE_SEC, PATCH_R } from '../shared/combat/tactics.ts';
import { BehaviourCues, TANGLE_R } from '../client/src/combat/behaviour-cues.ts';

const webs = (st: unknown) => ((st as { combat?: { webs?: { x: number; z: number; kind: string; t: number }[] } }).combat?.webs ?? []);

describe('CQ2-e2 tangle', () => {
  for (const family of [true, false]) {
    it(`${family ? 'Family' : 'Hardcore'}: the drover's lasso loop leaves a ${DROVER_TANGLE_SEC} s rope patch at your feet`, () => {
      const g = createGame({ seed: 4 });
      const st = g.state;
      st.familyMode = family;
      st.parental.hardcoreUnlocked = !family;
      st.timeOfDay = 0.5;
      const p = st.player.position;
      const jac = st.companions?.jacqueline as { controller?: string; mode?: string; x: number; z: number } | undefined;
      if (jac) Object.assign(jac, { controller: 'ai', mode: 'wait', x: p.x - 60, z: p.z - 60 });
      const c = ensureCombat(st);
      c.mobs = [];
      const env = { events: [] as GameEvent[], heightAt: g.heightAt };
      spawnMob(st, 'artel_drover', p.x + 5, p.z, env);
      const hp0 = st.vitals.hp;
      let net: { x: number; z: number } | undefined;
      for (let t = 0; t < 20 && !net; t += 0.05) {
        g.tick(0.05);
        g.drainEvents();
        net = webs(st).find((w) => w.kind === 'net');
      }
      expect(net).toBeTruthy();
      expect(Math.hypot(net!.x - p.x, net!.z - p.z)).toBeLessThan(PATCH_R);
      if (family) expect(st.vitals.hp).toBe(hp0);
    });
  }

  it('the client cue fires while standing in a net patch (RU / EN), once per gap', () => {
    expect(TANGLE_R).toBe(PATCH_R);
    const c = new BehaviourCues();
    const said: string[] = [];
    const st = { player: { position: { x: 0, z: 0 } }, combat: { webs: [{ x: 0.5, z: 0, kind: 'net', t: 2 }] } };
    expect(c.frame(st, false, (t) => said.push(t), false)).toBe('Tangled in a net — wade out to the side');
    expect(c.frame(st, false, (t) => said.push(t), false)).toBeNull();
    const web = { player: { position: { x: 0, z: 0 } }, combat: { webs: [{ x: 0.5, z: 0, kind: 'web', t: 2 }] } };
    expect(new BehaviourCues().frame(web, true, () => {}, false)).toBeNull(); // a spider web is not a net
    expect(new BehaviourCues().frame(st, true, () => {}, false)).toBe('Запутался в сети — выбирайся в сторону');
  });
});

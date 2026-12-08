// S-ff70957: the Hardcore dusk hint (client/src/combat/dusk-tip.ts) — the night Murk hunts members in the dark and
// leaves those in fire light alone (shared/combat/prowl.ts), so at dusk, in the dark, the banner says so.
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { DUSK_FROM, DUSK_KEY, DUSK_LINES, DuskTip, MAX_DUSK, inFireLight } from '../client/src/combat/dusk-tip.ts';
import { ONE_TIME_HINT_KEYS, resetCombatHints } from '../client/src/combat/hint-reset.ts';
import { prowlStep } from '../shared/combat/prowl.ts';

function world(hardcore = true) {
  const g = createGame({ seed: 7 });
  const st = g.state;
  st.familyMode = !hardcore;
  st.parental.hardcoreUnlocked = hardcore;
  st.panel = null;
  st.camp = undefined as never;
  st.builds = [];
  st.villages = [];
  return st;
}
const mem = () => {
  const m = new Map<string, string>();
  return { m, store: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } };
};
function evening(tip: DuskTip, st: ReturnType<typeof world>, ru = true) {
  const said: string[] = [];
  for (const t of [0.5, 0.7, 0.73, 0.76, 0.8, 0.9]) {
    st.timeOfDay = t;
    tip.tick(st, ru, (s) => said.push(s), false);
  }
  return said;
}

describe('S-ff70957 Hardcore dusk hint', () => {
  it('says the line once per evening at dusk in the dark (RU / EN), at most MAX_DUSK evenings per device', () => {
    const st = world();
    const { m, store } = mem();
    const tip = new DuskTip(store);
    expect(evening(tip, st)).toEqual([DUSK_LINES.murk[0]]);
    expect(evening(tip, st, false)).toEqual(['At night the Murk hunts those in the dark: light a fire']);
    expect(evening(tip, st)).toHaveLength(1);
    expect(m.get(DUSK_KEY)).toBe(String(MAX_DUSK));
    expect(evening(tip, st)).toEqual([]);
    expect(evening(new DuskTip(store), st)).toEqual([]); // kept across sessions
  });

  it('never in Family / Classic, never by day, not while a more important line or a panel is up', () => {
    expect(evening(new DuskTip(mem().store), world(false))).toEqual([]);
    const st = world();
    const tip = new DuskTip(mem().store);
    st.timeOfDay = 0.5;
    expect(tip.tick(st, true, () => {}, false)).toBeNull();
    st.timeOfDay = DUSK_FROM + 0.01;
    expect(tip.tick(st, true, () => {}, true)).toBeNull();
    st.panel = 'inventory' as never;
    expect(tip.tick(st, true, () => {}, false)).toBeNull();
    st.panel = null;
    expect(tip.tick(st, true, () => {}, false)).toBe(DUSK_LINES.murk[0]);
  });

  it('standing by a campfire: no hint (already safe), and the prowl rule agrees — a member in fire light is not hunted', () => {
    const st = world();
    const p = st.player.position;
    st.builds = [{ id: 'campfire', x: p.x + 2, z: p.z } as never];
    st.timeOfDay = 0.9;
    expect(inFireLight(st)).toBe(true);
    expect(evening(new DuskTip(mem().store), st)).toEqual([]);
    st.builds = [];
    expect(inFireLight(st)).toBe(false); // the hand lantern does not count
    // the claim in the line is true: prowl ignores a member in fire light
    const mob = { uid: 'w', id: 'mist_wisp', x: p.x + 30, y: 0, z: p.z, yaw: 0, mode: 'idle', t: 0, bar: 10, barMax: 10, home: { x: p.x + 30, z: p.z } } as never;
    const def = { walk: 2, lightFear: 0.5 } as never;
    const awake = [{ id: st.activeId, pos: p, crouch: false, sprint: false, vitals: st.vitals }];
    const env = { events: [], heightAt: () => 0 } as never;
    expect(prowlStep(st, mob, def, awake, [], 0.1, env)).toBe(true); // dark: hunted
    expect(prowlStep(st, mob, def, awake, [{ x: p.x, z: p.z, r: 8 }], 0.1, env)).toBe(false); // by a fire: left alone
  });

  it('a grounded world names the night beasts; the parent reset clears the dusk count', () => {
    const st = world();
    st.combat = { mobs: [], rest: {}, rng: 1, seq: 0, spawnT: 0, grounded: true } as never;
    expect(evening(new DuskTip(mem().store), st, false)).toEqual([DUSK_LINES.beasts[1]]);
    expect(ONE_TIME_HINT_KEYS).toContain(DUSK_KEY);
    const { m, store } = mem();
    const tip = new DuskTip(store);
    for (let i = 0; i < MAX_DUSK; i++) evening(tip, world());
    expect(evening(tip, world())).toEqual([]);
    resetCombatHints({ removeItem: (k) => void m.delete(k) });
    expect(evening(tip, world())).toHaveLength(1);
  });
});

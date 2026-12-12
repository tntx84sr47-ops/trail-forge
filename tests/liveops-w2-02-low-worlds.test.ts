/* LIVEOPS W2-02: the Nightly M5 red (tests/m5-online-client.test.ts, order seed 1922119967) was not a flaky test: the room
   code (from the hub's random stream, so from the test ORDER) picked a world seed whose land near camp lies 2-4 m above the
   water — below the 5.2 m floor of spawnResources — and the world had no tree at all. 26 % of v1 room seeds had < 20 trees,
   7.5 % none (400-seed sample). Now such a world is generated with the floor at water + 1 m; other worlds are unchanged. */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { serializeState, deserializeSave, applySaveBlob } from '../shared/save.ts';
import { clearNodesUnderBuilds, CLEAR_R } from '../shared/resource-clear.ts';
import { roomSeed } from '../server/world/hub.ts';

const count = (seed: number, kind: string) => createGame({ seed, mapId: 'moontrail' }).state.resources.filter((r) => r.kind === kind).length;

describe('W2-02: every v1 world has wood and stone', () => {
  it('the worlds the Nightly and the order seeds hit now have trees (room codes RU6NDL, BQZ6R8; seeds 35761, 22503, 65547)', () => {
    for (const seed of [roomSeed('RU6NDL'), roomSeed('BQZ6R8'), 35761, 22503, 65547]) {
      expect(count(seed, 'tree'), `seed ${seed}`).toBeGreaterThanOrEqual(20);
      expect(count(seed, 'stone'), `seed ${seed}`).toBeGreaterThan(0);
    }
  });

  it('150 spread seeds: none without trees or stone, none below 15 trees', () => {
    const bad: string[] = [];
    for (let i = 0; i < 150; i++) {
      const seed = Math.floor((i * 2654435761) % 100000);
      const t = count(seed, 'tree');
      const s = count(seed, 'stone');
      if (t < 15 || s === 0) bad.push(`${seed}:${t}/${s}`);
    }
    expect(bad).toEqual([]);
  });

  it('worlds that were fine are byte-identical (resource counts measured on main before the fix)', () => {
    const before: [string, number][] = [['WT5VBT', 357], ['4ZQ2VK', 483]];
    for (const [code, n] of before) expect(createGame({ seed: roomSeed(code), mapId: 'moontrail' }).state.resources.length, code).toBe(n);
  });
});

describe('W2-02: a regenerated node never stands inside a player build', () => {
  it('clearNodesUnderBuilds drops natural nodes on own pieces, keeps village (native) ones and nodes further away', () => {
    const g = createGame({ seed: roomSeed('RU6NDL'), mapId: 'moontrail' });
    const st = g.state;
    const [t1, t2, t3] = st.resources.filter((r) => r.kind === 'tree');
    const base = st.builds.length;
    st.builds.push({ uid: 'qa1', id: 'foundation', mat: 'wood', x: t1!.x + 0.5, y: t1!.y, z: t1!.z, rot: 0 } as (typeof st.builds)[number]);
    st.builds.push({ uid: 'qa2', id: 'foundation', mat: 'wood', x: t2!.x, y: t2!.y, z: t2!.z, rot: 0, native: true } as (typeof st.builds)[number]);
    st.builds.push({ uid: 'qa3', id: 'foundation', mat: 'wood', x: t3!.x + CLEAR_R + 0.2, y: t3!.y, z: t3!.z, rot: 0 } as (typeof st.builds)[number]);
    expect(st.builds.length).toBe(base + 3);
    expect(clearNodesUnderBuilds(st)).toBeGreaterThanOrEqual(1);
    const ids = new Set(st.resources.map((r) => r.id));
    expect(ids.has(t1!.id)).toBe(false);
    expect(ids.has(t2!.id)).toBe(true);
    expect(ids.has(t3!.id)).toBe(true);
  });

  it('through a real save → load: a house built where the old world had no tree stays free of the new one', () => {
    const seed = roomSeed('RU6NDL');
    const g = createGame({ seed, mapId: 'moontrail' });
    const tree = g.state.resources.find((r) => r.kind === 'tree')!;
    g.state.builds.push({ uid: 'home', id: 'foundation', mat: 'wood', x: tree.x, y: tree.y, z: tree.z, rot: 0 } as (typeof g.state.builds)[number]);
    const blob = deserializeSave(serializeState(g.state))!;
    const fresh = createGame({ seed, mapId: 'moontrail' });
    applySaveBlob(fresh.state, blob);
    expect(fresh.state.builds.some((b) => b.uid === 'home')).toBe(true);
    expect(fresh.state.resources.some((r) => r.kind === 'tree' && Math.hypot(r.x - tree.x, r.z - tree.z) < CLEAR_R)).toBe(false);
    expect(fresh.state.resources.filter((r) => r.kind === 'tree').length).toBeGreaterThanOrEqual(15);
  });
});

import { describe, it, expect } from 'vitest';
import { createGame, goalMarkers, acceptQuest } from '../shared/index.ts';

describe('H11 goal markers', () => {
  it('no goal -> no markers', () => {
    const g = createGame({ seed: 5 });
    expect(goalMarkers(g.state)).toEqual([]);
  });

  it('accepted quest marks the quest village until turned in', () => {
    const g = createGame({ seed: 5 });
    const v = g.state.villages.find((x) => x.project?.need && Object.keys(x.project.need).length)!;
    g.state.dialog = { npcId: 'x', villageId: v.id, tab: 'quests', questId: null } as never;
    expect(acceptQuest(g.state, v.id).ok).toBe(true);
    const m = goalMarkers(g.state);
    expect(m).toHaveLength(1);
    expect(m[0]).toMatchObject({ kind: 'quest', x: v.center.x, z: v.center.z });
    g.state.activeQuest = null;
    expect(goalMarkers(g.state)).toEqual([]);
  });

  it('pinned craft goal marks the nearest node of a needed raw resource, through intermediates', () => {
    const g = createGame({ seed: 5 });
    g.state.inventory.length = 0;
    g.command({ type: 'cycleCraftGoal' });
    const m = goalMarkers(g.state);
    expect(m).toHaveLength(1);
    expect(m[0]!.kind).toBe('resource');
    const node = g.state.resources.find((r) => `res:${r.id}` === m[0]!.id)!;
    const p = g.state.player.position;
    const d = Math.hypot(node.x - p.x, node.z - p.z);
    for (const r of g.state.resources) {
      if (r.kind === node.kind) expect(Math.hypot(r.x - p.x, r.z - p.z)).toBeGreaterThanOrEqual(d - 1e-6);
    }
  });
});

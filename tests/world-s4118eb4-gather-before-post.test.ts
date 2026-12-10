import { describe, expect, it } from 'vitest';
import { createGame, signposts, nearestSignpost } from '../shared/index.ts';
import { gatherNodeWithin } from '../shared/travel.ts';

/** WORLD S-4118eb4: with an axe / pick / sickle in hand, a node it can gather that is nearer than the signpost takes Action. */
function setup() {
  const g = createGame({ seed: 42, mapId: 'moontrail' });
  for (let i = 0; i < 5; i++) g.tick(0.1);
  const post = signposts(g.state)[0]!; // camp
  const p = g.state.player.position;
  p.x = post.x + 2; p.z = post.z; p.y = g.heightAt(p.x, p.z) + 1;
  // one live tree right beside the player (nearer than the post, 2 m)
  const tree = g.state.resources.find((r) => r.kind === 'tree' && r.hp > 0)!;
  tree.x = p.x + 0.8; tree.z = p.z; tree.y = g.heightAt(tree.x, tree.z);
  const slot = (id: string) => g.state.hotbar.indexOf(id as never);
  return { g, post, tree, slot };
}

describe('WORLD S-4118eb4 Action gathers before a signpost', () => {
  it('axe in hand + nearer tree → no signpost for Action, the tree is worked, Travel stays shut', () => {
    const { g, slot } = setup();
    expect(slot('axe')).toBeGreaterThanOrEqual(0);
    g.command({ type: 'hotbar', slot: slot('axe') });
    expect(nearestSignpost(g.state)).toBeNull();
    g.command({ type: 'action' });
    expect(g.state.panel).not.toBe('travel');
    expect(g.state.player.work?.kind).toBe('tree');
  });
  it('the travel window\'s own 6 m lookup still finds the post', () => {
    const { g, slot } = setup();
    g.command({ type: 'hotbar', slot: slot('axe') });
    expect(nearestSignpost(g.state, 6)?.id).toBe('camp');
  });
  it('a tool that cannot work the node (pick at a tree) → the signpost opens as before', () => {
    const { g, slot } = setup();
    g.command({ type: 'hotbar', slot: slot('pick') });
    expect(gatherNodeWithin(g.state, 2)).toBe(false);
    g.command({ type: 'action' });
    expect(g.state.panel).toBe('travel');
  });
  it('the post nearer than the tree → the signpost wins', () => {
    const { g, tree, post, slot } = setup();
    const p = g.state.player.position;
    p.x = post.x + 0.5;
    tree.x = p.x + 2.5;
    g.command({ type: 'hotbar', slot: slot('axe') });
    expect(nearestSignpost(g.state)?.id).toBe('camp');
    g.command({ type: 'action' });
    expect(g.state.panel).toBe('travel');
  });
});

describe('WORLD S-4118eb4 near tie', () => {
  it('a tree only a hair nearer than the post (K4 camp layout) → the signpost still wins', () => {
    const { g, tree, post, slot } = setup();
    const p = g.state.player.position;
    p.x = post.x + 1.8;
    tree.x = p.x + 1.75;
    g.command({ type: 'hotbar', slot: slot('axe') });
    expect(nearestSignpost(g.state)?.id).toBe('camp');
  });
});

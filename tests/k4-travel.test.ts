import { describe, it, expect } from 'vitest';
import { createGame, signposts, nearestSignpost, serializeState } from '../shared/index.ts';

function game() {
  const g = createGame({ seed: 42, mapId: 'moontrail' });
  for (let i = 0; i < 5; i++) g.tick(0.1);
  return g;
}
const stand = (g: ReturnType<typeof game>, x: number, z: number) => {
  g.state.player.position.x = x;
  g.state.player.position.z = z;
  g.state.player.position.y = g.heightAt(x, z) + 1;
};

describe('K4 signposts, fast travel, horse', () => {
  it('camp and every village have a signpost; only visited ones are open', () => {
    const g = game();
    const posts = signposts(g.state);
    expect(posts.length).toBe(1 + g.state.villages.length);
    expect(g.state.discovered).toEqual(['camp']);
    const v = posts[1]!;
    stand(g, v.x, v.z);
    for (let i = 0; i < 12; i++) g.tick(0.1);
    expect(g.state.discovered).toContain(v.id);
  });

  it('Action at a signpost opens the travel window; travel moves the player and the family', () => {
    const g = game();
    const posts = signposts(g.state);
    const v = posts[1]!;
    stand(g, v.x, v.z);
    for (let i = 0; i < 12; i++) g.tick(0.1);
    const camp = posts[0]!;
    stand(g, camp.x + 1, camp.z);
    g.command({ type: 'action' });
    expect(g.state.panel).toBe('travel');
    g.command({ type: 'travel', to: v.id });
    const p = g.state.player.position;
    expect(Math.hypot(p.x - v.x, p.z - v.z)).toBeLessThan(5);
    expect(g.state.panel).toBeNull();
    expect(nearestSignpost(g.state)?.id).toBe(v.id);
    expect(Math.hypot(g.state.companion.x - p.x, g.state.companion.z - p.z)).toBeLessThan(5);
  });

  it('travel is refused away from a signpost and to places never visited', () => {
    const g = game();
    const posts = signposts(g.state);
    stand(g, posts[0]!.x, posts[0]!.z);
    const before = { ...g.state.player.position };
    g.command({ type: 'travel', to: posts[1]!.id });
    expect(g.state.player.position.x).toBe(before.x);
    stand(g, posts[0]!.x + 60, posts[0]!.z + 60);
    g.state.discovered.push(posts[1]!.id);
    const b2 = { ...g.state.player.position };
    g.command({ type: 'travel', to: posts[1]!.id });
    expect(g.state.player.position.x).toBe(b2.x);
  });

  it('a tamed horse exists from the start and is guaranteed by minute 10; call then mount nearby', () => {
    const g = game();
    expect(g.state.horses.some((h) => h.tamed)).toBe(true);
    for (const h of g.state.horses) h.tamed = false;
    for (let t = 0; t < 620; t += 1) g.tick(1);
    expect(g.state.horses.some((h) => h.tamed)).toBe(true);
    const horse = g.state.horses.find((h) => h.tamed)!;
    // G147: mount no longer teleports from afar — whistle with callHorse, then Ride within 4 m
    stand(g, horse.x + 90, horse.z);
    g.command({ type: 'callHorse' });
    const near = g.state.horses.find((h) => h.tamed)!;
    expect(Math.hypot(near.x - g.state.player.position.x, near.z - g.state.player.position.z)).toBeLessThan(4);
    g.command({ type: 'mount' });
    expect(g.state.player.mounted).toBe(true);
  });

  it('discovered points survive save and load', () => {
    const g = game();
    const v = signposts(g.state)[1]!;
    stand(g, v.x, v.z);
    for (let i = 0; i < 12; i++) g.tick(0.1);
    const code = serializeState(g.state);
    const b = game();
    b.command({ type: 'importSave', code });
    expect(b.state.discovered).toContain(v.id);
  });
});

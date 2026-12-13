import { describe, expect, it, vi } from 'vitest';
vi.mock('../data/quests.json', () => ({
  default: { policy: {}, quests: [{ id: 'w04.florentia.supply', chapter: 0,
    side: true, requires: [], when: 'flag:w04.florentia.local_fixture',
    steps: [{ id: 'craft_cloth', goal: { signal: 'craft:cloth', n: 1 } },
      { id: 'second_cloth', goal: { signal: 'craft:cloth', n: 1 } },
      { id: 'report', goal: { signal: 'talk:w04.florentia.manager', n: 1 } }] }] },
}));
import { createGame } from '../shared/create-game.ts';
import { activate, ensureQuests } from '../shared/quests.ts';
import { serializeState } from '../shared/save.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import { applyWire } from '../server/world/wire.ts';
const id = 'w04.florentia.supply';
const opts = { seed: 42, mapId: 'moontrail', worldV: 1 } as const;
const qty = (items: { id: string; qty: number }[], k: string) =>
  items.filter(x => x.id === k).reduce((n, x) => n + x.qty, 0);
const seedQuest = (g: ReturnType<typeof createGame>) => {
  ensureQuests(g.state).flags['w04.florentia.local_fixture'] = true;
  activate(g.state, { events: [] });
};
const step = (g: ReturnType<typeof createGame>) => g.state.quests?.active[id]?.step;
const money = (g: ReturnType<typeof createGame>, who: string) => g.playerView(who)!.inventory;
const command = { type: 'craftQueue', recipeId: 'craft_cloth', qty: 1 } as const;
const cloth = (events: ReturnType<ReturnType<typeof createGame>['drainEvents']>) =>
  events.filter(e => e.type === 'craft' && e.item === 'cloth').length;
describe('W04 timed craft updates only authoritative quest state', () => {
  for (const familyMode of [true, false]) for (const drain of [true, false]) {
    it(`offline full tick Family=${familyMode} drain each tick=${drain}`, () => {
      const g = createGame(opts);
      g.state.familyMode = familyMode;
      seedQuest(g);
      g.state.inventory = [{ id: 'fiber', qty: 4 }];
      g.command(command);
      const h = createGame({ ...opts, save: serializeState(g.state) });
      expect(h.state.familyMode).toBe(familyMode);
      expect(h.state.craftQueue).toHaveLength(1);
      let crafts = 0;
      for (let i = 0; i < 200; i++) {
        h.tick(1 / 30);
        if (drain) crafts += cloth(h.drainEvents());
      }
      if (!drain) crafts += cloth(h.drainEvents());
      expect(crafts).toBe(1);
      expect(qty(h.state.inventory, 'cloth')).toBe(1);
      expect(step(h)).toBe('second_cloth'); // same consecutive goal must not be consumed twice
      expect(step(createGame({ ...opts, save: serializeState(h.state) }))).toBe('second_cloth');
    });
  }
  it('isolated playerTick + drain predicts cloth FX but never mutates shared quest', () => {
    const g = createGame(opts);
    seedQuest(g);
    g.state.inventory = [{ id: 'fiber', qty: 4 }];
    g.command(command);
    let crafts = 0;
    for (let i = 0; i < 200; i++) {
      g.playerTick(1 / 30);
      crafts += cloth(g.drainEvents());
    }
    expect(crafts).toBe(1);
    expect(step(g)).toBe('craft_cloth');
  });
  for (const hardcore of [false, true]) for (const actor of ['host', 'guest']) {
    it(`RoomSim save/resume and wire: hardcore=${hardcore} actor=${actor}`, () => {
      const p = { profile: 'adult', char: 'hero' } as const;
      const peer = actor === 'host' ? 'guest' : 'host';
      let r = new RoomSim({ ...opts, hardcore });
      expect(r.join('host', p)).toBe(true);
      expect(r.join('guest', p)).toBe(true);
      seedQuest(r.game);
      money(r.game, actor).splice(0, money(r.game, actor).length, { id: 'fiber', qty: 8 });
      const peerClothBefore = qty(money(r.game, peer), 'cloth');
      expect(r.command(actor, command).ok).toBe(true);
      expect(r.game.playerView(actor)!.craftQueue).toHaveLength(1);
      expect(qty(money(r.game, actor), 'fiber')).toBe(4);
      r = new RoomSim({ ...opts, hardcore, save: r.save() });
      expect(r.loadFailed).toBe(false);
      expect(r.join('host', p)).toBe(true);
      expect(r.join('guest', p)).toBe(true);
      expect(r.game.playerView(actor)!.craftQueue).toHaveLength(1);
      let hv = r.addViewer('host').state;
      let gv = r.addViewer('guest').state;
      let sent = 0;
      let leaked = 0;
      for (let i = 0; i < 200; i++) {
        r.advance(0.05); // one 20Hz server tick then public event drain every time
        const evs = r.takeEvents();
        sent += cloth(evs.byPlayer[actor] ?? []);
        leaked += cloth(evs.byPlayer[peer] ?? []) + cloth(evs.world);
      }
      expect(sent).toBe(1);
      expect(leaked).toBe(0);
      expect(qty(money(r.game, actor), 'cloth')).toBe(1);
      expect(qty(money(r.game, peer), 'cloth')).toBe(peerClothBefore);
      expect(step(r.game)).toBe('second_cloth');
      const hf = r.frame('host'); const gf = r.frame('guest');
      expect(hf).toBeTruthy(); expect(gf).toBeTruthy();
      hv = applyWire(hv, hf!); gv = applyWire(gv, gf!);
      for (const v of [hv, gv]) {
        expect((v as { quests: { active: Record<string, {step: string}> } }).quests.active[id]?.step).toBe('second_cloth');
      }
      // Existing immediate legacy command path already routes signals server-side. It must count exactly once.
      r = new RoomSim({ ...opts, hardcore, save: r.save() });
      expect(r.loadFailed).toBe(false);
      r.join('host', p); r.join('guest', p);
      expect(step(r.game)).toBe('second_cloth');
      expect(r.command(actor, { type: 'craft', recipeId: 'craft_cloth' }).ok).toBe(true);
      expect(step(r.game)).toBe('report');
      expect(qty(money(r.game, actor), 'cloth')).toBe(2);
      expect(cloth(r.takeEvents().byPlayer[actor] ?? [])).toBe(1);
      expect(step(new RoomSim({ ...opts, hardcore, save: r.save() }).game)).toBe('report');
    });
  }
  it('RoomSim immediate command cannot skip a consecutive identical goal', () => {
    const r = new RoomSim(opts);
    r.join('host', { profile: 'adult', char: 'hero' });
    seedQuest(r.game);
    r.game.state.inventory = [{ id: 'fiber', qty: 4 }];
    expect(r.command('host', { type: 'craft', recipeId: 'craft_cloth' }).ok).toBe(true);
    r.advance(.05);
    expect(cloth(r.takeEvents().byPlayer.host ?? [])).toBe(1);
    expect(step(r.game)).toBe('second_cloth');
  });
});

import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { applyWire } from '../server/world/wire.ts';
import { createGame, ilClip, ilWorking, TICK_DT, type Json } from '../shared/index.ts';
import type { StoryState } from '../shared/story.ts';

type Spot = { x: number; z: number };

function room(): RoomSim {
  const r = new RoomSim({ seed: 5 });
  expect(r.join('dad', { profile: 'adult', char: 'hero' })).toBe(true);
  expect(r.join('jac', { profile: 'child', char: 'jacqueline' })).toBe(true);
  return r;
}

const story = (r: RoomSim): StoryState => r.game.state.story;

function stand(r: RoomSim, id: string, s: Spot, dx = 0.6): void {
  const st = r.game.state;
  const pos = id === st.activeId ? st.player.position : st.slices[id]!.player.position;
  pos.x = s.x + dx;
  pos.z = s.z;
  pos.y = r.game.heightAt(s.x, s.z) + 1;
}

const act = (r: RoomSim, id: string): void => {
  r.command(id, { type: 'action' });
};

/** Runs the 20 Hz server for `sec` seconds, keeping the named players on their spots. */
function run(r: RoomSim, sec: number, keep: Record<string, Spot> = {}): void {
  for (let t = 0; t < sec; t += TICK_DT) {
    for (const [id, s] of Object.entries(keep)) if (r.isOnline(id)) stand(r, id, s);
    r.advance(TICK_DT);
  }
}

function toChapter2(r: RoomSim): void {
  const st = story(r);
  Object.assign(st, { started: true, chapter: 2, step: 'boat', path: 'marta', lanternLit: true, dealDone: true, boatPaid: true, netPaid: true });
}

const count = (arr: string[], k: string): number => arr.filter((x) => x === k).length;

describe('O1 family co-op on the authoritative server', () => {
  it('prologue and chapter 1 across two phones: one lights the lantern, both see it; Marta is chosen by one and seen by both', () => {
    const r = room();
    const S = story(r).sites;
    const b = r.addViewer('jac');
    let view = b.state;

    stand(r, 'dad', S.lantern);
    stand(r, 'jac', S.lantern, 2);
    act(r, 'dad');
    expect(story(r).card?.by).toBe('dad');
    // Jacqueline cannot advance or hijack the card
    r.command('jac', { type: 'storyAdvance' });
    act(r, 'jac');
    expect(story(r).card?.idx).toBe(0);
    for (let i = 0; i < 12 && story(r).card; i++) r.command('dad', { type: 'storyAdvance' });
    expect(story(r).lanternLit).toBe(true);
    // the diff her phone receives carries the lit lantern
    const f = r.frame('jac');
    expect(f).toBeTruthy();
    view = applyWire(view, f!);
    expect((view as { story: { lanternLit: boolean } }).story.lanternLit).toBe(true);

    // Iva's page and the mistlings: the first by Jacqueline this time
    stand(r, 'jac', S.iva);
    act(r, 'jac');
    for (let i = 0; i < 12 && story(r).card; i++) r.command('jac', { type: 'storyAdvance' });
    expect(story(r).step).toBe('wisps');
    stand(r, 'dad', S.wisps);
    act(r, 'dad');
    for (let i = 0; i < 12 && story(r).card; i++) r.command('dad', { type: 'storyAdvance' });
    expect(story(r).step).toBe('stream');

    // Marta: dad talks, Jacqueline cannot choose for him, dad chooses, both see the result
    stand(r, 'dad', S.marta);
    stand(r, 'jac', S.marta, 2);
    act(r, 'dad');
    for (let i = 0; i < 3; i++) r.command('dad', { type: 'storyAdvance' });
    r.command('jac', { type: 'storyChoice', id: 'deal' });
    expect(story(r).path).toBeNull();
    expect(story(r).card?.choices.length).toBe(2);
    r.command('dad', { type: 'storyChoice', id: 'bridge' });
    for (let i = 0; i < 12 && story(r).card; i++) r.command('dad', { type: 'storyAdvance' });
    expect(story(r).path).toBe('bridge');
    expect(story(r).step).toBe('crossing');
    const j = r.toJson() as { state: { story: { path: string } } };
    expect(j.state.story.path).toBe('bridge');

    // one diary page per beat, and the family museum holds one slot per beat
    const jr = r.game.state.journal;
    for (const k of ['journal.story_lantern', 'journal.story_iva_page', 'journal.story_mistlings']) expect(count(jr, k)).toBe(1);
    expect(Object.keys(story(r).museum).sort()).toEqual(['iva_page', 'lantern_spark', 'mistling']);
    expect(story(r).museum['iva_page']!.by).toBe('jac');
  });

  it('a card nobody can finish is dropped: owner leaves, or sits idle', () => {
    const r = room();
    const S = story(r).sites;
    stand(r, 'dad', S.lantern);
    act(r, 'dad');
    expect(story(r).card).toBeTruthy();
    r.leave('dad');
    run(r, 0.2);
    expect(story(r).card).toBeNull();
    expect(story(r).lanternLit).toBe(false);

    r.join('dad', { profile: 'adult', char: 'hero' });
    stand(r, 'jac', S.lantern);
    act(r, 'jac');
    expect(story(r).card?.by).toBe('jac');
    run(r, 61);
    expect(story(r).card).toBeNull();
    // the other player is free to start it again
    stand(r, 'dad', S.lantern);
    act(r, 'dad');
    expect(story(r).card?.by).toBe('dad');
  });

  it('Il with two players: boat and net at the same time, calmed once, rewards once', () => {
    const r = room();
    toChapter2(r);
    const S = story(r).sites;
    const keep = { dad: S.boat, jac: S.net };
    stand(r, 'dad', S.boat);
    stand(r, 'jac', S.net);
    act(r, 'dad');
    act(r, 'jac');
    expect(story(r).il.boat.owner).toBe('dad');
    expect(story(r).il.net.owner).toBe('jac');
    // a third person cannot take a busy station
    run(r, 120, keep);
    expect(story(r).il.boat.done).toBe(true);
    expect(story(r).il.net.done).toBe(true);
    expect(story(r).il.calmed).toBe(true);
    expect(story(r).step).toBe('done');
    expect(story(r).chapter).toBe(3);
    const jr = r.game.state.journal;
    expect(count(jr, 'journal.story_il')).toBe(1);
    expect(count(jr, 'journal.story_lantern_deep')).toBe(1);
    expect(story(r).museum['il_knot']).toBeTruthy();
  });

  it('a busy station cannot be taken over by the other player while its owner is there', () => {
    const r = room();
    toChapter2(r);
    const S = story(r).sites;
    stand(r, 'dad', S.boat);
    stand(r, 'jac', S.boat, -0.6);
    act(r, 'dad');
    act(r, 'jac');
    expect(story(r).il.boat.owner).toBe('dad');
  });

  it('solo (one phone online) keeps boat then net', () => {
    const r = room();
    toChapter2(r);
    r.leave('jac');
    const S = story(r).sites;
    stand(r, 'dad', S.net);
    act(r, 'dad');
    expect(story(r).il.net.owner).toBeNull();
    expect(ilWorking(story(r))).toBe(false);
    stand(r, 'dad', S.boat);
    act(r, 'dad');
    run(r, 60, { dad: S.boat });
    expect(story(r).il.boat.done).toBe(true);
    expect(story(r).step).toBe('net');
    stand(r, 'dad', S.net);
    act(r, 'dad');
    run(r, 60, { dad: S.net });
    expect(story(r).il.calmed).toBe(true);
  });

  it('leaving in the middle: progress stays, the station is free for the one who stays; rejoining adds nothing twice', () => {
    const r = room();
    toChapter2(r);
    r.game.state.companions.jacqueline.controller = 'player'; // what the server sets when her phone claims her
    run(r, 1);
    const S = story(r).sites;
    stand(r, 'dad', S.boat);
    stand(r, 'jac', S.net);
    act(r, 'dad');
    act(r, 'jac');
    const t0 = story(r).il.t0;
    // run until the boat is about half done
    let guard = 0;
    while (story(r).il.boat.progress < 0.4 && guard++ < 4000) run(r, TICK_DT, { dad: S.boat, jac: S.net });
    const kept = story(r).il.boat.progress;
    expect(kept).toBeGreaterThanOrEqual(0.4);
    expect(story(r).il.boat.done).toBe(false);

    r.leave('dad');
    run(r, 0.1, { jac: S.net });
    expect(story(r).il.boat.owner).toBeNull();
    expect(story(r).il.boat.progress).toBeGreaterThanOrEqual(kept);
    expect(story(r).il.boat.helper).toBe(false); // no AI companion in a two-phone family: Jacqueline takes it over herself
    const before = story(r).il.boat.progress;
    run(r, 3, { jac: S.net });
    expect(story(r).il.boat.progress).toBe(before);

    // Jacqueline finishes the net, then walks to the boat and carries on from the saved progress
    let g2 = 0;
    while (!story(r).il.net.done && g2++ < 4000) run(r, TICK_DT, { jac: S.net });
    expect(story(r).il.net.done).toBe(true);
    expect(story(r).il.calmed).toBe(false);
    stand(r, 'jac', S.boat);
    act(r, 'jac');
    expect(story(r).il.boat.owner).toBe('jac');
    expect(story(r).il.boat.progress).toBeGreaterThanOrEqual(before);

    // dad comes back mid-way: nothing is granted twice and the encounter clock is the same
    r.join('dad', { profile: 'adult', char: 'hero' });
    expect(story(r).il.t0).toBe(t0);
    let g3 = 0;
    while (!story(r).il.calmed && g3++ < 4000) run(r, TICK_DT, { jac: S.boat });
    expect(story(r).il.calmed).toBe(true);
    const jr = r.game.state.journal;
    expect(count(jr, 'journal.story_il')).toBe(1);
    run(r, 1.2, { jac: S.boat }); // Q1 mirrors the finished chapters (hands out Iva's pages) on its next second
    const museum = JSON.stringify(story(r).museum);
    const jlen = jr.length;
    for (let i = 0; i < 3; i++) {
      r.leave('dad');
      run(r, 0.2, { jac: S.boat });
      r.join('dad', { profile: 'adult', char: 'hero' });
      stand(r, 'dad', S.boat);
      act(r, 'dad');
      run(r, 0.2, { jac: S.boat });
    }
    expect(r.game.state.journal.length).toBe(jlen);
    expect(JSON.stringify(story(r).museum)).toBe(museum);
    expect(story(r).step).toBe('done');
  });

  it('with an AI companion the abandoned station keeps going; whoever stays can still take it over', () => {
    const r = room();
    toChapter2(r);
    r.game.state.companions.jacqueline.controller = 'ai';
    const S = story(r).sites;
    stand(r, 'dad', S.boat);
    stand(r, 'jac', S.net);
    act(r, 'dad');
    act(r, 'jac');
    let guard = 0;
    while (story(r).il.net.progress < 0.3 && guard++ < 4000) run(r, TICK_DT, { dad: S.boat, jac: S.net });
    r.leave('jac');
    run(r, 0.1, { dad: S.boat });
    expect(story(r).il.net.owner).toBeNull();
    expect(story(r).il.net.helper).toBe(true);
    const p0 = story(r).il.net.progress;
    let g2 = 0;
    while (!story(r).il.net.done && g2++ < 6000) run(r, TICK_DT, { dad: S.boat });
    expect(story(r).il.net.done).toBe(true);
    expect(story(r).il.net.progress).toBe(1);
    expect(p0).toBeLessThan(1);
    expect(ilClip(r.game.state.simTime, story(r).il.t0).clip).toBeDefined();
    let g3 = 0;
    while (!story(r).il.calmed && g3++ < 6000) run(r, TICK_DT, { dad: S.boat });
    expect(story(r).il.calmed).toBe(true);
  });

  it('J1: a companion that is not in this world does not carry on a left station', () => {
    const r = room();
    toChapter2(r);
    r.game.state.companions.jacqueline.controller = 'ai';
    r.game.state.companions.jacqueline.present = false;
    const S = story(r).sites;
    stand(r, 'dad', S.boat);
    stand(r, 'jac', S.net);
    act(r, 'dad');
    act(r, 'jac');
    let guard = 0;
    while (story(r).il.net.progress < 0.3 && guard++ < 4000) run(r, TICK_DT, { dad: S.boat, jac: S.net });
    r.leave('jac');
    run(r, 0.1, { dad: S.boat });
    expect(story(r).il.net.owner).toBeNull();
    expect(story(r).il.net.helper).toBe(false);
  });

  it('a human taking over the station stops the companion', () => {
    const r = room();
    toChapter2(r);
    r.game.state.companions.jacqueline.controller = 'ai';
    const S = story(r).sites;
    stand(r, 'jac', S.boat);
    act(r, 'jac');
    run(r, 5, { jac: S.boat, dad: S.net });
    r.leave('jac');
    run(r, 0.1);
    stand(r, 'dad', S.boat);
    act(r, 'dad');
    expect(story(r).il.boat.owner).toBe('dad');
    expect(story(r).il.boat.helper).toBe(false);
  });

  it('control profile is a per-phone setting: the server refuses it and the story state does not carry it', () => {
    const r = room();
    expect(r.command('jac', { type: 'setControlProfile', profile: 'little' })).toEqual({ ok: false, reason: 'denied' });
    expect(JSON.stringify(story(r))).not.toContain('"profile"');
  });

  it('the server world saved in the middle of Il restores with the same station state and hash', () => {
    const r = room();
    toChapter2(r);
    const S = story(r).sites;
    stand(r, 'dad', S.boat);
    stand(r, 'jac', S.net);
    act(r, 'dad');
    act(r, 'jac');
    run(r, 14, { dad: S.boat, jac: S.net });
    const saved = r.save();
    const r2 = new RoomSim({ seed: 5, save: saved });
    expect(r2.stateHash()).toBe(r.stateHash());
    expect(JSON.stringify(story(r2).il)).toBe(JSON.stringify(story(r).il));
    expect((JSON.parse(saved) as { state: { story: Json } }).state.story).toBeTruthy();
  });

  it('a world saved by the single-owner Il (live O1 build) loads into the two-station model', () => {
    const g = createGame({ seed: 5 });
    const j = JSON.parse(g.serialize()) as { state: Record<string, any> };
    j.state.story.step = 'net';
    j.state.story.il = { t0: 5, owner: null, working: false, progress: 0.5, calmed: false, lakeLight: 0 };
    j.state.story.profile = 'little';
    delete j.state.controlProfile;
    const g2 = createGame({ seed: 5 });
    expect(g2.deserialize(JSON.stringify(j))).toBe(true);
    const il = g2.state.story.il;
    expect(il.boat.done).toBe(true);
    expect(il.net).toMatchObject({ done: false, progress: 0.5, owner: null });
    expect(il.t0).toBe(5);
    expect(g2.state.controlProfile).toBe('little');
    expect('profile' in g2.state.story).toBe(false);
  });
});

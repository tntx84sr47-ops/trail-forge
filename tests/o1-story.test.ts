import { describe, it, expect } from 'vitest';
import {
  createGame,
  goalMarkers,
  storyTargets,
  storyTargetNear,
  ilClip,
  ilWorking,
  PROFILES,
  PROFILE_IDS,
  MUSEUM_SLOTS,
  serializeState,
  deserializeSave,
  applySaveBlob,
  addItem,
  itemQty,
  castReady,
  castAdam,
  jacquelineCastOff,
} from '../shared/index.ts';
import type { Game } from '../shared/types.ts';

const stand = (g: Game, s: { x: number; z: number }, dx = 0.6): void => {
  g.state.player.position.x = s.x + dx;
  g.state.player.position.z = s.z;
  g.state.player.position.y = g.heightAt(s.x, s.z) + 1;
  g.state.player.velocity = { x: 0, y: 0, z: 0 };
  g.state.walkTarget = null;
};
const talk = (g: Game, s: { x: number; z: number }): void => {
  stand(g, s);
  g.command({ type: 'action' });
  for (let i = 0; i < 8 && g.state.story.card; i++) {
    g.command({ type: 'storyAdvance' });
  }
};
const choose = (g: Game, id: string): void => {
  g.command({ type: 'storyChoice', id });
  for (let i = 0; i < 12 && g.state.story.card; i++) g.command({ type: 'storyAdvance' });
};
const work = (g: Game, s: { x: number; z: number }, maxSec = 60): void => {
  stand(g, s);
  g.command({ type: 'action' });
  expect(ilWorking(g.state.story)).toBe(true);
  for (let t = 0; t < maxSec && ilWorking(g.state.story); t += 0.1) {
    stand(g, s);
    g.tick(0.1);
  }
};

function prologue(g: Game): void {
  const S = g.state.story.sites;
  talk(g, S.lantern);
  expect(g.state.story.lanternLit).toBe(true);
  talk(g, S.iva);
  talk(g, S.wisps);
  expect(g.state.story.chapter).toBe(1);
}

describe('O1 story slice', () => {
  it('a fresh game shows no story pin and no card', () => {
    const g = createGame({ seed: 5 });
    expect(goalMarkers(g.state)).toEqual([]);
    expect(g.state.story.card).toBeNull();
    expect(g.state.story.step).toBe('lantern');
    expect(storyTargets(g.state).map((t) => t.id)).toEqual(['lantern']);
  });

  it('storySkip closes a plain card and still runs after (lantern lit)', () => {
    const g = createGame({ seed: 5 });
    const S = g.state.story.sites;
    stand(g, S.lantern);
    g.command({ type: 'action' });
    expect(g.state.story.card?.speaker).toBe('narrator');
    expect((g.state.story.card?.lines.length ?? 0) > 1).toBe(true);
    g.command({ type: 'storySkip' });
    expect(g.state.story.card).toBeNull();
    expect(g.state.story.lanternLit).toBe(true);
    expect(g.state.story.step).toBe('iva');
  });

  it('storySkip on a choice card jumps to the last line and does not pick', () => {
    const g = createGame({ seed: 5 });
    prologue(g);
    const S = g.state.story.sites;
    stand(g, S.marta);
    g.command({ type: 'action' });
    expect(g.state.story.card).toBeTruthy();
    g.command({ type: 'storySkip' });
    expect(g.state.story.card).toBeTruthy();
    expect(g.state.story.card!.idx).toBe(g.state.story.card!.lines.length - 1);
    expect(g.state.story.card!.choices.map((c) => c.id)).toEqual(['bridge', 'deal']);
    expect(g.state.story.path).toBeNull();
  });

  it('prologue: lantern -> Iva page -> mistlings; fawn shows up twice; museum + diary filled', () => {
    const g = createGame({ seed: 5 });
    const S = g.state.story.sites;
    stand(g, S.lantern);
    g.command({ type: 'action' });
    expect(g.state.story.card?.speaker).toBe('narrator');
    expect(goalMarkers(g.state)).toEqual([]);
    for (let i = 0; i < 12 && g.state.story.card; i++) g.command({ type: 'storyAdvance' });
    expect(g.state.story.lanternLit).toBe(true);
    expect(g.state.story.fawn).toMatchObject({ n: 1, shown: true });
    expect(g.state.journal).toContain('journal.story_lantern');
    expect(goalMarkers(g.state).map((m) => m.kind)).toEqual(['story']);
    talk(g, S.iva);
    expect(g.state.journal).toContain('journal.story_iva_page');
    talk(g, S.wisps);
    expect(g.state.story.chapter).toBe(1);
    expect(g.state.story.step).toBe('stream');
    expect(g.state.story.fawn).toMatchObject({ n: 2, shown: true });
    stand(g, S.fawn2, 2);
    g.tick(0.1);
    expect(g.state.story.fawn.shown).toBe(false);
    expect(Object.keys(g.state.story.museum).sort()).toEqual(['fawn_print', 'iva_page', 'lantern_spark', 'mistling']);
  });

  it('the action button does nothing story-wise when the player is far away', () => {
    const g = createGame({ seed: 5 });
    stand(g, g.state.story.sites.lantern, 30);
    g.command({ type: 'action' });
    expect(g.state.story.card).toBeNull();
    expect(g.state.story.started).toBe(false);
  });

  it('chapter 1 path A: build the bridge (needs 6 planks + 2 ropes)', () => {
    const g = createGame({ seed: 5 });
    prologue(g);
    const S = g.state.story.sites;
    stand(g, S.marta);
    g.command({ type: 'action' });
    expect(g.state.story.card?.idx).toBe(0);
    for (let i = 0; i < 5; i++) g.command({ type: 'storyAdvance' });
    expect(g.state.story.card?.idx).toBe(3);
    expect(g.state.story.card?.choices.map((c) => c.id)).toEqual(['bridge', 'deal']);
    choose(g, 'bridge');
    expect(g.state.story.path).toBe('bridge');
    expect(g.state.story.step).toBe('crossing');
    stand(g, S.bridge);
    g.command({ type: 'action' });
    expect(g.state.story.bridgeBuilt).toBe(false);
    expect(g.state.story.card).toBeNull();
    addItem(g.state.inventory, 'plank', 6);
    addItem(g.state.inventory, 'rope', 2);
    talk(g, S.bridge);
    expect(g.state.story.bridgeBuilt).toBe(true);
    expect(g.state.story.chapter).toBe(2);
    expect(itemQty(g.state.inventory, 'plank')).toBe(0);
    expect(g.state.journal).toContain('journal.story_bridge');
    expect(g.state.story.museum['bridge_plank']).toBeTruthy();
  });

  it('chapter 1 path B: agree with Marta for 4 fibre', () => {
    const g = createGame({ seed: 5 });
    prologue(g);
    const S = g.state.story.sites;
    talk(g, S.marta);
    choose(g, 'deal');
    expect(g.state.story.path).toBe('marta');
    const fibre = itemQty(g.state.inventory, 'fiber');
    talk(g, S.marta);
    expect(g.state.story.dealDone).toBe(true);
    expect(itemQty(g.state.inventory, 'fiber')).toBe(fibre - 4);
    expect(g.state.journal).toContain('journal.story_deal');
    expect(g.state.story.museum['marta_token']).toBeTruthy();
    expect(g.state.story.step).toBe('shore');
  });

  it('chapter 2: boat then net, solo and sequential; Il is calmed, the lake brightens, diary entry appears; nobody is hurt', () => {
    const g = createGame({ seed: 5 });
    prologue(g);
    const S = g.state.story.sites;
    talk(g, S.marta);
    choose(g, 'deal');
    talk(g, S.marta);
    talk(g, S.ivaShore);
    expect(g.state.story.step).toBe('boat');
    // the net station is not usable before the boat is done
    stand(g, S.net);
    g.command({ type: 'action' });
    expect(ilWorking(g.state.story)).toBe(false);
    const hp = g.state.vitals.hp;
    work(g, S.boat);
    expect(g.state.story.step).toBe('net');
    work(g, S.net);
    expect(g.state.story.il.calmed).toBe(true);
    for (let i = 0; i < 12 && g.state.story.card; i++) g.command({ type: 'storyAdvance' });
    expect(g.state.story.step).toBe('done');
    expect(g.state.story.chapter).toBe(3);
    expect(g.state.journal).toContain('journal.story_lantern_deep');
    expect(g.state.story.il.lakeLight).toBe(0);
    for (let i = 0; i < 260; i++) g.tick(0.1);
    expect(g.state.story.il.lakeLight).toBe(1);
    expect(g.state.vitals.hp).toBeGreaterThanOrEqual(hp);
    expect(g.state.story.museum['il_knot']).toBeTruthy();
  });

  it('bridge path pays for the boat and the net at the stations', () => {
    const g = createGame({ seed: 5 });
    prologue(g);
    const S = g.state.story.sites;
    talk(g, S.marta);
    choose(g, 'bridge');
    addItem(g.state.inventory, 'plank', 6);
    addItem(g.state.inventory, 'rope', 2);
    talk(g, S.bridge);
    talk(g, S.ivaShore);
    stand(g, S.boat);
    g.command({ type: 'action' });
    expect(ilWorking(g.state.story)).toBe(false);
    addItem(g.state.inventory, 'plank', 3);
    addItem(g.state.inventory, 'rope', 3);
    work(g, S.boat);
    expect(g.state.story.step).toBe('net');
    expect(itemQty(g.state.inventory, 'plank')).toBe(0);
    work(g, S.net);
    expect(g.state.story.il.calmed).toBe(true);
    expect(itemQty(g.state.inventory, 'rope')).toBe(0);
  });

  it('walking away from the station stops the work; progress is only made in the open window', () => {
    const g = createGame({ seed: 5 });
    prologue(g);
    const S = g.state.story.sites;
    talk(g, S.marta);
    choose(g, 'deal');
    talk(g, S.marta);
    talk(g, S.ivaShore);
    stand(g, S.boat);
    g.command({ type: 'action' });
    const t0 = g.state.story.il.t0;
    // right at the start the telegraph is running: no progress
    g.tick(0.5);
    expect(ilClip(g.state.simTime, t0).clip).toBe('telegraph');
    expect(g.state.story.il.boat.progress).toBe(0);
    stand(g, S.boat, 30);
    g.tick(0.1);
    expect(ilWorking(g.state.story)).toBe(false);
  });

  it('the telegraph is longer than the Family minimum', () => {
    expect(ilClip(0, 0)).toMatchObject({ clip: 'telegraph' });
    expect(ilClip(1.19, 0).clip).toBe('telegraph');
    expect(ilClip(2.39, 0).clip).toBe('telegraph');
    expect(ilClip(2.5, 0).clip).toBe('attack');
    expect(ilClip(5, 0).clip).toBe('open');
  });

  it('four control profiles flip real switches', () => {
    const g = createGame({ seed: 5 });
    expect(PROFILE_IDS).toEqual(['little', 'explorer', 'adventurer', 'advanced']);
    g.command({ type: 'setControlProfile', profile: 'little' });
    expect(g.state.childMode).toBe(true);
    expect(g.state.a11y.oneHand).toBe(true);
    expect(g.state.controls.btnScale).toBe(PROFILES.little.btnScale);
    expect(g.state.controlProfile).toBe('little');
    g.command({ type: 'setControlProfile', profile: 'advanced' });
    expect(g.state.childMode).toBe(false);
    expect(g.state.a11y.oneHand).toBe(false);
    expect(g.state.controls.autoCam).toBe(false);
    g.command({ type: 'setControlProfile', profile: 'nonsense' as never });
    expect(g.state.controlProfile).toBe('advanced');
    // advanced: no pin even after the story started
    stand(g, g.state.story.sites.lantern);
    g.command({ type: 'action' });
    for (let i = 0; i < 12 && g.state.story.card; i++) g.command({ type: 'storyAdvance' });
    expect(goalMarkers(g.state)).toEqual([]);
    g.command({ type: 'setControlProfile', profile: 'explorer' });
    expect(goalMarkers(g.state)).toHaveLength(1);
  });

  it('mini games fill the museum slots and count plays', () => {
    const g = createGame({ seed: 5 });
    g.command({ type: 'storyMini', id: 'fireflies' });
    g.command({ type: 'storyMini', id: 'fireflies' });
    g.command({ type: 'storyMini', id: 'garden' });
    g.command({ type: 'storyMini', id: 'pet' });
    g.command({ type: 'storyMini', id: 'nope' });
    expect(g.state.story.mini).toEqual({ fireflies: 2, garden: 1, pet: 1 });
    expect(Object.keys(g.state.story.museum).sort()).toEqual(['fireflies_jar', 'garden_sprout', 'pet_pawprint']);
    expect(MUSEUM_SLOTS.length).toBeGreaterThanOrEqual(10);
  });

  it('museum records which family member filled a slot', () => {
    const g = createGame({ seed: 5 });
    g.state.activeId = 'host';
    g.command({ type: 'storyMini', id: 'garden' });
    expect(g.state.story.museum['garden_sprout']?.by).toBe(g.state.activeId);
  });

  it('progress survives a save code; sites are rebuilt, not saved', () => {
    const g = createGame({ seed: 5 });
    prologue(g);
    const blob = deserializeSave(serializeState(g.state))!;
    expect((blob.state!.story as unknown as { sites?: unknown }).sites).toBeUndefined();
    const g2 = createGame({ seed: 5 });
    applySaveBlob(g2.state, blob);
    expect(g2.state.story.step).toBe('stream');
    expect(g2.state.story.sites).toEqual(g.state.story.sites);
    expect(Object.keys(g2.state.story.museum).sort()).toEqual(['iva_page', 'lantern_spark', 'mistling']);
  });

  it('survives serialize/deserialize of the whole world and an old snapshot without a story', () => {
    const g = createGame({ seed: 5 });
    prologue(g);
    const data = g.serialize();
    const g2 = createGame({ seed: 5 });
    expect(g2.deserialize(data)).toBe(true);
    expect(g2.state.story.step).toBe('stream');
    const old = JSON.parse(data);
    delete old.state.story;
    const g3 = createGame({ seed: 5 });
    expect(g3.deserialize(JSON.stringify(old))).toBe(true);
    expect(g3.state.story.step).toBe('lantern');
  });

  it('site layout: lantern near camp, stream between camp and shore, stations on land at the lake', () => {
    const g = createGame({ seed: 5 });
    const S = g.state.story.sites;
    const c = g.state.camp;
    expect(Math.hypot(S.lantern.x - c.x, S.lantern.z - c.z)).toBeCloseTo(11, 0);
    const dCamp = Math.hypot(S.shore.x - c.x, S.shore.z - c.z);
    expect(Math.hypot(S.bridge.x - c.x, S.bridge.z - c.z)).toBeCloseTo(dCamp / 2, 0);
    for (const k of ['boat', 'net', 'ivaShore'] as const) {
      expect(g.heightAt(S[k].x, S[k].z)).toBeGreaterThan(g.waterLevel);
    }
    expect(g.heightAt(S.il.x, S.il.z)).toBeLessThan(g.waterLevel);
  });

  it('is deterministic: the same actions give the same world hash', () => {
    const run = (): string => {
      const g = createGame({ seed: 9 });
      prologue(g);
      return JSON.stringify(g.state.story);
    };
    expect(run()).toBe(run());
  });

  describe('optional quest: signatures on Jacqueline\'s cast', () => {
    const toShore = (g: Game): void => {
      prologue(g);
      const S = g.state.story.sites;
      talk(g, S.marta);
      choose(g, 'deal');
      talk(g, S.marta);
    };
    const ids = (g: Game): string[] => storyTargets(g.state).map((t) => t.id);

    it('is not offered in the prologue and never blocks the main route', () => {
      const g = createGame({ seed: 5 });
      expect(ids(g)).toEqual(['lantern']);
      prologue(g);
      const S = g.state.story.sites;
      stand(g, S.marta);
      expect(storyTargetNear(g.state)?.id).toBe('marta');
      expect(g.state.story.cast).toEqual({ on: false, marta: false, fisher: false, off: false });
    });

    it('signatures from Marta, the fisher and Adam, then the cast comes off into the museum; no timer', () => {
      const g = createGame({ seed: 5 });
      toShore(g);
      const S = g.state.story.sites;
      expect(g.state.story.step).toBe('shore');
      expect(ids(g)).toEqual(['iva', 'cast_marta', 'cast_fisher']);

      stand(g, S.marta);
      expect(storyTargetNear(g.state)?.id).toBe('cast_marta');
      talk(g, S.marta);
      expect(g.state.story.cast).toMatchObject({ on: true, marta: true, fisher: false });
      expect(castReady(g.state.story)).toBe(false);

      talk(g, S.ivaShore);
      expect(g.state.story.step).toBe('boat');
      expect(g.state.story.cast.fisher).toBe(false);
      talk(g, S.ivaShore);
      expect(g.state.story.cast.fisher).toBe(true);

      for (let i = 0; i < 6000; i++) g.tick(0.1);
      expect(g.state.story.cast).toMatchObject({ on: true, marta: true, fisher: true, off: false });
      expect(castAdam(g.state.story)).toBe(false);
      g.command({ type: 'storyMini', id: 'draw' });
      expect(castAdam(g.state.story)).toBe(true);
      expect(castReady(g.state.story)).toBe(true);
      expect(jacquelineCastOff(g.state)).toBe(false);

      stand(g, S.wisps);
      expect(storyTargetNear(g.state)?.id).toBe('cast_off');
      talk(g, S.wisps);
      expect(g.state.story.cast.off).toBe(true);
      expect(jacquelineCastOff(g.state)).toBe(true);
      expect(g.state.story.museum['signed_cast']).toBeTruthy();
      expect(g.state.story.museum['adam_sun']).toBeTruthy();
      expect(g.state.journal).toContain('journal.story_cast_off');
      expect(ids(g).some((x) => x.startsWith('cast_'))).toBe(false);
    });

    it("Adam's drawing made before the quest starts counts once it does; without the quest the cast stays on", () => {
      const g = createGame({ seed: 5 });
      g.command({ type: 'storyMini', id: 'draw' });
      expect(castAdam(g.state.story)).toBe(false);
      toShore(g);
      const S = g.state.story.sites;
      talk(g, S.marta);
      expect(castAdam(g.state.story)).toBe(true);
      expect(g.state.story.cast.off).toBe(false);
      expect(castReady(g.state.story)).toBe(false);
    });

    it('old saves without the quest get a fresh one', () => {
      const g = createGame({ seed: 5 });
      delete (g.state.story as unknown as { cast?: unknown }).cast;
      const g2 = createGame({ seed: 5 });
      const blob = deserializeSave(serializeState(g.state))!;
      applySaveBlob(g2.state, blob);
      expect(g2.state.story.cast).toEqual({ on: false, marta: false, fisher: false, off: false });
    });
  });
});

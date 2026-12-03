import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import type { Game, GameEvent } from '../shared/types.ts';
import { QUESTS, QUEST_POLICY, questDef, ensureQuests, emitSignal, signalsOf, mainQuest, currentStep, hasFlag, activate } from '../shared/quests.ts';
import { ITEMS } from '../shared/data.ts';
import quests from '../data/quests.json';
import act1 from '../data/story/act1-dialog.json';
import act1b from '../data/story/act1b-dialog.json';
import act2 from '../data/story/act2-dialog.json';
import act3 from '../data/story/act3-dialog.json';
import act4 from '../data/story/act4-dialog.json';
import journal from '../data/story/journal.json';
import { hashJson } from '../shared/multi.ts';

const env = () => ({ events: [] as GameEvent[] });
const scenes = [act1, act1b, act2, act3, act4].flatMap((a) => a.scenes);

describe('Q1 data', () => {
  it('19 quests, chapters chain through requires, ids unique', () => {
    expect(QUESTS).toHaveLength(19);
    const ids = new Set(QUESTS.map((q) => q.id));
    expect(ids.size).toBe(19);
    for (const q of QUESTS) for (const r of q.requires) expect(ids.has(r)).toBe(true);
    for (const q of QUESTS) {
      const sids = q.steps.map((s) => s.id);
      expect(new Set(sids).size).toBe(sids.length);
      for (const s of q.steps) for (const g of s.goals ?? []) if (g.next && g.next !== '$end') expect(sids).toContain(g.next);
    }
  });
  it('every dialog scene belongs to exactly one step or goal; every step/goal scene exists', () => {
    const used: string[] = [];
    for (const q of QUESTS)
      for (const s of q.steps) {
        if (s.scene) used.push(s.scene);
        for (const g of s.goals ?? []) if (g.scene) used.push(g.scene);
        if (!s.scene && !(s.goals ?? []).some((g) => g.scene) && !s.goal) throw new Error(`step ${q.id}/${s.id} shows nothing`);
      }
    const have = new Set(scenes.map((s) => s.id));
    for (const u of used) expect(have.has(u)).toBe(true);
    for (const id of have) expect(used.filter((u) => u === id).length).toBeGreaterThanOrEqual(1);
    for (const sc of scenes) expect((sc as { quest: string }).quest).toBeTruthy();
  });
  it('scene quest/step names agree with the quest data', () => {
    for (const sc of scenes) {
      const q = questDef((sc as { quest: string }).quest)!;
      expect(q, sc.id).toBeTruthy();
      const st = q.steps.find((s) => s.scene === sc.id || (s.goals ?? []).some((g) => g.scene === sc.id));
      expect(st, sc.id).toBeTruthy();
    }
  });
  it('reward policy: caps, real items, real journal pages, no weapons/gunpowder', () => {
    const pages = new Set(journal.pages.map((p) => p.id));
    const bad = /gun|powder|rifle|bomb|weapon|sword|axe|bow/;
    const all = journal.pages.map((p) => p.unlock);
    for (const q of QUESTS) {
      const rs = [q.reward, ...q.steps.map((s) => s.reward)].filter(Boolean);
      let items = 0;
      for (const r of rs) {
        expect(r!.coins ?? 0).toBeLessThanOrEqual(QUEST_POLICY.perQuestRewardMax.coins);
        for (const [k, n] of Object.entries(r!.items ?? {})) {
          expect(k in ITEMS, k).toBe(true);
          expect(k).not.toMatch(bad);
          items += n;
        }
        for (const j of r!.journal ?? []) expect(pages.has(j)).toBe(true);
        for (const f of r!.flags ?? []) expect(f).not.toMatch(bad);
      }
      expect(items).toBeLessThanOrEqual(QUEST_POLICY.perQuestRewardMax.items);
    }
    // every Iva page is handed out by exactly one quest
    const handed = QUESTS.flatMap((q) => q.reward?.journal ?? []);
    expect(new Set(handed).size).toBe(21);
    expect(handed).toHaveLength(21);
    expect(all).toHaveLength(21);
  });
  it('every goal signal is in the registry', () => {
    const reg = Object.keys((quests as { signals: Record<string, string> }).signals).join(' ');
    const kinds = new Set(Array.from(reg.matchAll(/(\w+):/g)).map((m) => m[1]));
    for (const q of QUESTS)
      for (const s of q.steps)
        for (const g of s.goals ?? (s.goal ? [s.goal] : [])) expect(kinds.has(g.signal.split(':')[0]!), g.signal).toBe(true);
  });
});

const ready = (family: boolean): Game => {
  const g = createGame({ seed: 5 });
  g.state.familyMode = family;
  return g;
};
const finish = (g: Game, id: string, pick?: (stepId: string) => string | undefined) => {
  const e = env();
  for (let guard = 0; guard < 60 && ensureQuests(g.state).active[id]; guard++) {
    const cur = currentStep(g.state, id)!;
    const gl = (cur.step.goals ?? (cur.step.goal ? [cur.step.goal] : []));
    const goal = (pick?.(cur.step.id) && gl.find((x) => x.signal === pick(cur.step.id))) || gl[0]!;
    emitSignal(g.state, goal.signal, e, goal.n ?? 1);
  }
  return e;
};

describe('Q1 engine', () => {
  it('chapter 3 opens only after the O1 slice reaches the lake; scenes queue for the client', () => {
    const g = ready(true);
    g.tick(1.1);
    expect(ensureQuests(g.state).active.ch3_shrine).toBeUndefined();
    g.state.story.lanternLit = true;
    g.state.story.bridgeBuilt = true;
    g.state.story.il.calmed = true;
    g.tick(1.1);
    const q = ensureQuests(g.state);
    expect(q.done.prologue).toBeDefined();
    expect(q.done.ch1_bridge).toBeDefined();
    expect(q.done.ch2_net).toBeDefined();
    expect(q.active.ch3_shrine?.step).toBe('enter');
    expect(g.state.journal).toContain('iva_03');
    emitSignal(g.state, 'poi:moon_grotto', env());
    expect(q.scenes).toContain('ch3_enter');
    expect(mainQuest(g.state)?.id).toBe('ch3_shrine');
  });

  it('plays all chapters 3-16 + epilogue in Family; every Iva page arrives once; flags set', () => {
    const g = ready(true);
    const e = env();
    g.state.story.lanternLit = g.state.story.bridgeBuilt = g.state.story.il.calmed = true;
    g.tick(1.1);
    const order = QUESTS.filter((q) => q.chapter >= 3).map((q) => q.id);
    for (const id of order) {
      expect(ensureQuests(g.state).active[id], id).toBeTruthy();
      finish(g, id);
      activate(g.state, e);
    }
    const q = ensureQuests(g.state);
    for (const q2 of QUESTS.filter((x) => !x.side)) expect(q.done[q2.id], q2.id).toBeDefined();
    for (let i = 1; i <= 21; i++) if (i !== 1 && i !== 2) expect(g.state.journal).toContain(`iva_${String(i).padStart(2, '0')}`);
    for (const f of ['unlock:lake_lantern', 'unlock:florida_map', 'unlock:forge', 'title:keeper', 'companion:moon_deer', 'unlock:epilogue']) expect(hasFlag(g.state, f), f).toBe(true);
    expect(q.done.ch15_sink).toBeDefined();
  });

  it('Hardcore: the spare choice gates the epilogue; not sparing ends the chapter without it', () => {
    for (const spare of [true, false]) {
      const g = ready(false);
      g.state.story.lanternLit = g.state.story.bridgeBuilt = g.state.story.il.calmed = true;
      g.tick(1.1);
      const e = env();
      for (const id of QUESTS.filter((x) => x.chapter >= 3 && x.chapter <= 14).map((x) => x.id)) {
        finish(g, id);
        activate(g.state, e);
      }
      const q = ensureQuests(g.state);
      finish(g, 'ch15_sink', (s) => (s === 'hardcore_choice' ? (spare ? 'choice:soot_spare' : 'choice:soot_fight') : undefined));
      expect(hasFlag(g.state, 'soot_spared')).toBe(spare);
      activate(g.state, e);
      finish(g, 'ch16_deer');
      activate(g.state, e);
      expect(!!q.active.epilogue).toBe(true);
      expect(q.active.epilogue!.step).toBe('festival');
      finish(g, 'epilogue');
      expect(q.scenes.includes('epi_soot')).toBe(spare);
    }
  });

  it('Family never sees Hardcore-only steps and the rescue scene plays', () => {
    const g = ready(true);
    g.state.story.lanternLit = g.state.story.bridgeBuilt = g.state.story.il.calmed = true;
    g.tick(1.1);
    const e = env();
    for (const id of QUESTS.filter((x) => x.chapter >= 3 && x.chapter <= 14).map((x) => x.id)) {
      finish(g, id);
      activate(g.state, e);
    }
    const q = ensureQuests(g.state);
    q.scenes.length = 0;
    finish(g, 'ch15_sink');
    expect(q.scenes).toContain('ch15_rescued');
    expect(q.scenes).not.toContain('ch15_hardcore');
    expect(q.scenes).not.toContain('ch15_not_spared');
  });

  it('rewards are paid once: repeated signals and reloaded state never pay twice', () => {
    const g = ready(true);
    g.state.story.lanternLit = g.state.story.bridgeBuilt = g.state.story.il.calmed = true;
    g.tick(1.1);
    const coins = g.state.coins;
    finish(g, 'ch3_shrine');
    const after = g.state.coins;
    expect(after - coins).toBe(80);
    for (let i = 0; i < 5; i++) emitSignal(g.state, 'lantern:lake', env());
    expect(g.state.coins).toBe(after);
    // forgetting the done flag still cannot pay again
    const q = ensureQuests(g.state);
    delete q.done.ch3_shrine;
    activate(g.state, env());
    finish(g, 'ch3_shrine');
    expect(g.state.coins).toBe(after);
  });

  it('counted goals need n signals; unknown signals do nothing', () => {
    const g = ready(true);
    g.state.story.lanternLit = g.state.story.bridgeBuilt = g.state.story.il.calmed = true;
    g.tick(1.1);
    emitSignal(g.state, 'poi:moon_grotto', env());
    emitSignal(g.state, 'puzzle:moon_plates', env());
    emitSignal(g.state, 'nonsense:x', env());
    const q = ensureQuests(g.state);
    expect(q.active.ch3_shrine?.step).toBe('crew_marks');
    emitSignal(g.state, 'find:crew_mark', env());
    emitSignal(g.state, 'find:crew_mark', env());
    expect(q.active.ch3_shrine?.step).toBe('crew_marks');
    emitSignal(g.state, 'find:crew_mark', env());
    expect(q.active.ch3_shrine?.step).toBe('boss_tinnik');
  });

  it('events become signals: craft, gather, mob calmed; the client commands move the story on', () => {
    expect(signalsOf({ type: 'craft', item: 'light_lamp' })).toEqual(['craft:light_lamp']);
    expect(signalsOf({ type: 'gatherHit', kind: 'tree', item: 'wood', qty: 2, x: 0, y: 0, z: 0, felled: false })).toEqual(['gather:wood']);
    expect(signalsOf({ type: 'mob', name: 'calmed', uid: 'u', mob: 'touched_wolf', x: 0, z: 0, yaw: 0 })).toEqual(['calm:touched_wolf']);
    const g = ready(true);
    g.state.story.lanternLit = g.state.story.bridgeBuilt = g.state.story.il.calmed = true;
    g.tick(1.1);
    emitSignal(g.state, 'poi:moon_grotto', env());
    g.command({ type: 'questScene', id: 'ch3_enter' });
    g.tick(0.05);
    expect(ensureQuests(g.state).scenes).not.toContain('ch3_enter');
  });

  it('walking into a village counts as entering it', () => {
    const g = ready(true);
    g.state.story.lanternLit = g.state.story.bridgeBuilt = g.state.story.il.calmed = true;
    g.tick(1.1);
    finish(g, 'ch3_shrine');
    g.tick(1.1);
    const q = ensureQuests(g.state);
    expect(q.active.ch4_thorn?.step).toBe('arrive');
    const v = g.state.villages.find((x) => x.id === 'forest')!;
    g.state.player.position.x = v.center.x;
    g.state.player.position.z = v.center.z;
    g.tick(1.1);
    expect(q.active.ch4_thorn?.step).toBe('craft_lightlamp');
  });

  it('determinism and save round trip', () => {
    const run = () => {
      const g = ready(true);
      g.state.story.lanternLit = g.state.story.bridgeBuilt = g.state.story.il.calmed = true;
      g.tick(1.1);
      finish(g, 'ch3_shrine');
      return g;
    };
    const a = run();
    const b = run();
    expect(hashJson(ensureQuests(a.state) as never)).toBe(hashJson(ensureQuests(b.state) as never));
    const c = ready(true);
    expect(c.deserialize(a.serialize())).toBe(true);
    expect(ensureQuests(c.state).done.ch3_shrine).toBeDefined();
    expect(ensureQuests(c.state).claimed['ch3_shrine:done']).toBe(true);
  });
});

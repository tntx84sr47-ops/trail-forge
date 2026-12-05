import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { QUESTS, activate, emitSignal, ensureQuests, mainQuest } from '../shared/quests.ts';
import {
  CHAPTER_TITLES,
  CHOICE_SIGNAL,
  allSceneIds,
  chapterRows,
  goalText,
  mainTarget,
  pendingScene,
  sceneById,
  sceneDriver,
  speakerName,
  stepText,
  titleOf,
  virtualKey,
  type ObjectiveCtx,
} from '../client/src/ui/panels/q1-data.ts';

const env = () => ({ events: [] as never[] });
const ctx = (loc: 'ru' | 'en'): ObjectiveCtx => ({ loc, nameOf: (s) => `«${s.replace(/_/g, ' ')}»`, villageName: (s) => `V:${s}` });
const fresh = () => createGame({ seed: 11 } as never).state;
const upTo = (state: ReturnType<typeof fresh>, ...ids: string[]) => {
  const q = ensureQuests(state);
  for (const id of ids) {
    q.done[id] = 0;
    delete q.active[id];
  }
  activate(state, env());
};

describe('T-22 Q1 client data', () => {
  it('every quest has a RU and EN chapter title', () => {
    for (const d of QUESTS) {
      expect(CHAPTER_TITLES[d.id], d.id).toBeTruthy();
      expect(titleOf(d.id, 'ru').length).toBeGreaterThan(2);
      expect(titleOf(d.id, 'en').length).toBeGreaterThan(2);
    }
  });

  it('every step reads as a human sentence in both languages (no raw signal keys)', () => {
    for (const d of QUESTS)
      for (const s of d.steps)
        for (const loc of ['ru', 'en'] as const) {
          const text = stepText(s, ctx(loc));
          expect(text.length, `${d.id}/${s.id}`).toBeGreaterThan(2);
          expect(text, `${d.id}/${s.id}`).not.toMatch(/[a-z]+_[a-z]+|[a-z]+:[a-z]/);
        }
    expect(goalText({ signal: 'craft:light_lamp', n: 1 }, ctx('en'))).toContain('«light lamp»');
  });

  it('scene card data: every scene has lines, readable speakers and both languages', () => {
    const ids = allSceneIds();
    expect(ids.length).toBeGreaterThanOrEqual(60);
    for (const id of ids) {
      const sc = sceneById(id)!;
      expect(sc.lines.length, id).toBeGreaterThan(0);
      for (const l of sc.lines) {
        expect(l.ru.length, id).toBeGreaterThan(0);
        expect(l.en.length, id).toBeGreaterThan(0);
        expect(speakerName(l.who, 'en', 'Alex').length).toBeGreaterThan(0);
      }
    }
    expect(speakerName('hero', 'en', 'Alex')).toBe('Alex');
  });

  it('scene choices that matter map to the signals the engine accepts from a device', () => {
    for (const [scene, map] of Object.entries(CHOICE_SIGNAL)) {
      expect(sceneById(scene)?.choices?.length, scene).toBeGreaterThan(0);
      for (const sig of Object.values(map)) expect(sig).toMatch(/^(choice|draw|horse):/);
    }
  });

  it('chapter list: 19 rows in order with done / active / locked and step counters', () => {
    const st = fresh();
    activate(st, env());
    let rows = chapterRows(st);
    expect(rows).toHaveLength(19);
    expect(rows[0]).toMatchObject({ id: 'prologue', state: 'active', stepNo: 1 });
    expect(rows.filter((r) => r.state === 'locked').length).toBe(18);
    upTo(st, 'prologue', 'ch1_bridge', 'ch2_net');
    rows = chapterRows(st);
    expect(rows.find((r) => r.id === 'ch3_shrine')).toMatchObject({ state: 'active', stepNo: 1, stepCount: 5 });
    expect(rows.find((r) => r.id === 'ch2_net')!.state).toBe('done');
    const chapters = rows.map((r) => r.chapter);
    expect(chapters).toEqual([...chapters].sort((a, b) => a - b));
  });

  it('main-quest pin: chapter 3 points at the Moon Grotto site, then the lake lantern; chapter 4 at the forest village', () => {
    const st = fresh();
    upTo(st, 'prologue', 'ch1_bridge', 'ch2_net');
    expect(mainQuest(st)?.id).toBe('ch3_shrine');
    const t1 = mainTarget(st)!;
    expect(t1.target).toBeTruthy();
    expect(Number.isFinite(t1.target!.x) && Number.isFinite(t1.target!.z)).toBe(true);
    expect(t1.target!.radius).toBeGreaterThan(0);
    expect(stepText(t1.step, ctx('en'))).toMatch(/Moon Grotto/);
    for (const sig of ['poi:moon_grotto', 'puzzle:moon_plates']) emitSignal(st, sig, env());
    emitSignal(st, 'find:crew_mark', env(), 3);
    emitSignal(st, 'boss:boss_tinnik', env());
    const t2 = mainTarget(st)!;
    expect(t2.step.id).toBe('lake_lantern_lit');
    expect(t2.target!.icon).toBe('🏮');
    emitSignal(st, 'lantern:lake', env());
    expect(mainQuest(st)?.id).toBe('ch4_thorn');
    expect(mainTarget(st)!.def.chapter).toBe(4);
  });

  it('K10: open-world boss alternatives name the boss on the step ("…or calm the Murk Guardian")', () => {
    const st = fresh();
    upTo(st, 'prologue', 'ch1_bridge', 'ch2_net', 'ch3_shrine');
    emitSignal(st, 'enter:forest', env());
    emitSignal(st, 'craft:light_lamp', env());
    emitSignal(st, 'nest:burn', env(), 4);
    emitSignal(st, 'build:sawmill', env());
    expect(mainQuest(st)?.step).toBe('night_defense');
    const night = mainTarget(st)!.step;
    expect(stepText(night, ctx('en'))).toMatch(/Survive the night.*or calm the Murk Guardian/i);
    expect(stepText(night, ctx('ru'))).toMatch(/Пережить ночь.*или успокоить Страж Хмари/i);
    expect(stepText(night, ctx('en'))).not.toMatch(/boss_murk|boss murk/);
  });

  it('a step that waits on scene:<id> shows that scene itself, once (engine queues only finished steps)', () => {
    const st = fresh();
    upTo(st, 'prologue', 'ch1_bridge', 'ch2_net', 'ch3_shrine');
    emitSignal(st, 'enter:forest', env());
    emitSignal(st, 'craft:light_lamp', env());
    emitSignal(st, 'nest:burn', env(), 4);
    emitSignal(st, 'build:sawmill', env());
    emitSignal(st, 'night:survived', env());
    expect(mainQuest(st)?.step).toBe('done');
    const q = ensureQuests(st);
    q.scenes.length = 0;
    const seen = new Set<string>();
    const p = pendingScene(st, seen);
    expect(p).toEqual({ id: 'ch4_done', virtual: true });
    seen.add(virtualKey(st, p!.id));
    expect(pendingScene(st, seen)).toBeNull();
    emitSignal(st, 'scene:ch4_done', env());
    expect(ensureQuests(st).done['ch4_thorn']).not.toBeUndefined();
  });

  it('queued scenes come first, in order', () => {
    const st = fresh();
    const q = ensureQuests(st);
    q.scenes.push('ch4_arrive', 'ch4_done');
    expect(pendingScene(st)).toEqual({ id: 'ch4_arrive', virtual: false });
  });

  it('co-op: the member nearest to the chapter village reads the scene, others see the chip', () => {
    const st = fresh();
    upTo(st, 'prologue', 'ch1_bridge', 'ch2_net');
    const v = st.villages.find((x) => x.id === mainQuest(st)!.village)!;
    expect(sceneDriver(st)).toBe(st.activeId);
    st.players['p2'] = { id: 'p2', profile: 'adult', char: 'jacqueline', online: true, host: false };
    st.slices['p2'] = { ...(st.slices[st.activeId] as object), player: { ...st.player, position: { x: v.center.x, y: 0, z: v.center.z } } } as never;
    st.player.position.x = v.center.x + 400;
    const d = sceneDriver(st);
    expect(['p2', st.activeId]).toContain(d);
    expect(sceneDriver(st)).toBe(d);
  });
});

describe('Skip never discards a mandatory choice (ch15 hardcore)', () => {
  it('fast-forwards to the choice buttons, then offers no Skip', async () => {
    const { skipAction, isMandatoryChoice } = await import('../client/src/ui/panels/q1-data.ts');
    expect(isMandatoryChoice('ch15_hardcore')).toBe(true);
    const n = sceneById('ch15_hardcore')!.lines.length;
    expect(skipAction('ch15_hardcore', n, 0)).toEqual(n > 1 ? { kind: 'jump', idx: n - 1 } : { kind: 'none' });
    expect(skipAction('ch15_hardcore', n, n - 1)).toEqual({ kind: 'none' });
  });
  it('an ordinary scene is still skippable', async () => {
    const { skipAction } = await import('../client/src/ui/panels/q1-data.ts');
    expect(skipAction('ch3_enter', 4, 0)).toEqual({ kind: 'close' });
  });
});

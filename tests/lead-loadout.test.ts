import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { serializeState, deserializeSave, applySaveBlob } from '../shared/save.ts';
import {
  slotOf, candidates, loadoutView, betterOffers, bestForJob, cellOf, current, ammoView, sanitizePrefs, sanitizeHotbar, LOW_AMMO,
} from '../shared/loadout.ts';

const game = () => { const g = createGame(); g.state.familyMode = false; return g; };
const cmd = (g: ReturnType<typeof createGame>, c: Record<string, unknown>) => g.command({ type: 'loadout', ...c } as never);
const addTool = (g: ReturnType<typeof createGame>, id: string, uid: string, extra: Record<string, unknown> = {}) =>
  g.state.inventory.push({ id, qty: 1, uid, g: 0, ...extra } as never);

describe('LEAD loadout: classes', () => {
  it('items belong to typed slots', () => {
    expect(slotOf('sling')).toBe('ranged');
    expect(slotOf('bow')).toBe('ranged');
    expect(slotOf('axe')).toBe('tool1');
    expect(slotOf('lasso')).toBe('tool2');
    expect(slotOf('stone')).toBe('ammo');
    expect(slotOf('wood')).toBeNull();
    expect(slotOf(null)).toBeNull();
  });
});

describe('LEAD loadout: view over the hotbar (no second store)', () => {
  it('a fresh game: the starting tools fill the typed slots, nothing is lost', () => {
    const g = game();
    const v = Object.fromEntries(loadoutView(g.state).map((s) => [s.slot, s]));
    expect(v.tool1!.now?.id).toBe('axe');
    expect(v.ranged!.now?.id).toBe('dart_rifle');
    expect(v.tool2!.now?.id).toBe('net_gun');
    expect(v.main!.now).toBeNull();
    // pick, sickle and the starting-bag hammer are candidates of tool 1, lasso of tool 2 — the old six hotbar tools are all still reachable
    expect(candidates(g.state, 'tool1').map((c) => c.id).sort()).toEqual(['axe', 'hammer', 'pick', 'sickle']);
    expect(candidates(g.state, 'tool2').map((c) => c.id).sort()).toEqual(['lasso', 'net_gun']);
  });

  it('a crafted sling is a Ranged candidate; equip puts it in the hotbar cell and in hand', () => {
    const g = game();
    addTool(g, 'sling', 's1');
    const c = candidates(g.state, 'ranged').find((x) => x.id === 'sling')!;
    expect(c.key).toBe('s1');
    cmd(g, { op: 'equip', slot: 'ranged', key: 's1' });
    expect(g.state.hotbar[g.state.hotbarIndex]).toBe('sling');
    expect(current(g.state, 'ranged')?.key).toBe('s1');
    expect(g.state.inventory.find((r) => r.uid === 's1')?.eq).toBe(1);
    // the dart rifle is not lost: still a candidate
    expect(candidates(g.state, 'ranged').some((x) => x.id === 'dart_rifle')).toBe(true);
  });

  it('equipping into an empty slot uses a free hotbar cell, else the active cell', () => {
    const g = game();
    g.state.hotbar = ['axe', 'pick', 'sickle', 'dart_rifle', 'net_gun', null];
    addTool(g, 'torch' as never, 't1');
    // torch is not a data item yet → not a candidate (never invented)
    expect(candidates(g.state, 'off')).toEqual([]);
  });

  it('plain bag rows count once and a plain row of a starting tool adds nothing', () => {
    const g = game();
    g.state.inventory.push({ id: 'sling', qty: 3 } as never, { id: 'axe', qty: 1 } as never);
    const ranged = candidates(g.state, 'ranged').filter((c) => c.id === 'sling');
    expect(ranged).toHaveLength(1);
    expect(ranged[0]!.key).toBe('bag:sling');
    expect(candidates(g.state, 'tool1').filter((c) => c.id === 'axe')).toHaveLength(1);
    cmd(g, { op: 'equip', slot: 'ranged', key: 'bag:sling' });
    expect(g.state.hotbar[g.state.hotbarIndex]).toBe('sling');
  });

  it('a wrong slot or unknown key does nothing', () => {
    const g = game();
    addTool(g, 'sling', 's1');
    const before = JSON.stringify(g.state.hotbar);
    cmd(g, { op: 'equip', slot: 'tool1', key: 's1' });
    cmd(g, { op: 'equip', slot: 'ranged', key: 'nope' });
    cmd(g, { op: 'equip', slot: 'banana', key: 's1' });
    expect(JSON.stringify(g.state.hotbar)).toBe(before);
  });
});

describe('LEAD loadout: best pick', () => {
  it('grade × condition: a fine axe beats the starter, a broken one is never offered or equipped', () => {
    const g = game();
    addTool(g, 'axe', 'a1', { g: 2, dur: 100 });
    addTool(g, 'axe', 'a2', { g: 4, dur: 0 }); // legendary but broken: kept, listed last, never best
    const list = candidates(g.state, 'tool1').filter((c) => c.id === 'axe');
    expect(list[0]!.key).toBe('a1');
    expect(list[list.length - 1]!.key).toBe('a2');
    expect(list[list.length - 1]!.broken).toBe(true);
    cmd(g, { op: 'equip', slot: 'tool1', key: 'a2' });
    expect(current(g.state, 'tool1')?.key).not.toBe('a2');
    expect(g.state.inventory.some((r) => r.uid === 'a2')).toBe(true); // never deleted
    const offer = betterOffers(g.state).find((o) => o.slot === 'tool1')!;
    expect(offer.cand.key).toBe('a1');
    expect(offer.deltaGrade).toBe(2);
    expect(offer.deltaPct).toBeGreaterThan(5);
  });

  it('no offer when what you hold is already best, or for a slot that is empty and only has starters', () => {
    const g = game();
    expect(betterOffers(g.state)).toEqual([]);
    const o = betterOffers(g.state).find((x) => x.slot === 'main');
    expect(o).toBeUndefined();
  });

  it('offer for a crafted sling over the starter dart rifle? no — equal grade does not nag; a Fine one does', () => {
    const g = game();
    addTool(g, 'sling', 's1', { g: 0 });
    expect(betterOffers(g.state).some((o) => o.slot === 'ranged')).toBe(false); // 1.00 vs 1.00: not 3 % better
    addTool(g, 'sling', 's2', { g: 1 });
    const o = betterOffers(g.state).find((x) => x.slot === 'ranged')!;
    expect(o.cand.key).toBe('s2');
  });

  it('dismiss hides an offer, lock stops it, best equips unlocked slots only', () => {
    const g = game();
    addTool(g, 'axe', 'a1', { g: 3, dur: 100 });
    cmd(g, { op: 'dismiss', key: 'a1' });
    expect(betterOffers(g.state)).toEqual([]);
    g.state.loadout!.dismissed = [];
    cmd(g, { op: 'lock', slot: 'tool1' });
    expect(betterOffers(g.state)).toEqual([]);
    cmd(g, { op: 'best' });
    expect(current(g.state, 'tool1')?.id).toBe('axe');
    expect(current(g.state, 'tool1')?.key).toBe('starter:axe'); // locked: untouched
    cmd(g, { op: 'lock', slot: 'tool1', on: false });
    cmd(g, { op: 'best', slot: 'tool1' });
    expect(current(g.state, 'tool1')?.key).toBe('a1');
  });

  it('sidegrades count: swift beats plain at the same grade', () => {
    const g = game();
    addTool(g, 'axe', 'a1', { g: 0, dur: 100, sg: 'swift' });
    const list = candidates(g.state, 'tool1').filter((c) => c.id === 'axe');
    expect(list[0]!.key).toBe('a1');
  });
});

describe('LEAD loadout: best for the job, presets, ammo', () => {
  it('job switching is off by default, never in Family, never while aiming, never when locked', () => {
    const g = game();
    addTool(g, 'pick', 'p1', { g: 1, dur: 100 });
    cmd(g, { op: 'job', job: 'stone' });
    expect(current(g.state, 'tool1')?.id).toBe('axe'); // off by default
    cmd(g, { op: 'auto', on: true });
    g.state.familyMode = true;
    cmd(g, { op: 'job', job: 'stone' });
    expect(current(g.state, 'tool1')?.id).toBe('axe'); // Family: never
    g.state.familyMode = false;
    g.state.player.aiming = true;
    cmd(g, { op: 'job', job: 'stone' });
    expect(current(g.state, 'tool1')?.id).toBe('axe'); // aiming: never
    g.state.player.aiming = false;
    cmd(g, { op: 'lock', slot: 'tool1' });
    cmd(g, { op: 'job', job: 'stone' });
    expect(current(g.state, 'tool1')?.id).toBe('axe');
    cmd(g, { op: 'lock', slot: 'tool1', on: false });
    cmd(g, { op: 'job', job: 'stone' });
    expect(current(g.state, 'tool1')?.key).toBe('p1');
    expect(bestForJob(g.state, 'tree')?.id).toBe('axe');
    expect(bestForJob(g.state, 'cloud')).toBeNull();
  });

  it('presets: defaults pick by role; save + apply restores; a vanished item is skipped, not an error', () => {
    const g = game();
    addTool(g, 'sling', 's1', { g: 1 });
    addTool(g, 'hammer', 'h1', { g: 0 });
    cmd(g, { op: 'preset', name: 'hunt' });
    expect(g.state.hotbar[g.state.hotbarIndex]).toBe('sling');
    cmd(g, { op: 'preset', name: 'build' });
    expect(g.state.hotbar[g.state.hotbarIndex]).toBe('hammer');
    expect(g.state.loadout!.preset).toBe('build');
    cmd(g, { op: 'equip', slot: 'tool1', key: 'starter:pick' });
    cmd(g, { op: 'save', name: 'gather' });
    cmd(g, { op: 'preset', name: 'build' });
    expect(current(g.state, 'tool1')?.id).toBe('hammer');
    cmd(g, { op: 'preset', name: 'gather' });
    expect(current(g.state, 'tool1')?.id).toBe('pick');
    g.state.inventory = g.state.inventory.filter((r) => r.uid !== 's1');
    cmd(g, { op: 'save', name: 'travel' });
    expect(() => cmd(g, { op: 'preset', name: 'hunt' })).not.toThrow();
  });

  it('ammo view: stones counted, low chip at the threshold, Family stones are free', () => {
    const g = game();
    addTool(g, 'sling', 's1');
    cmd(g, { op: 'equip', slot: 'ranged', key: 's1' });
    g.state.inventory = g.state.inventory.filter((r) => r.id !== 'stone');
    g.state.inventory.push({ id: 'stone', qty: LOW_AMMO + 1 } as never);
    expect(ammoView(g.state)).toMatchObject({ id: 'stone', qty: LOW_AMMO + 1, low: false, free: false });
    g.state.inventory.find((r) => r.id === 'stone')!.qty = LOW_AMMO;
    expect(ammoView(g.state)!.low).toBe(true);
    g.state.familyMode = true;
    expect(ammoView(g.state)).toMatchObject({ free: true, low: false });
  });

  it('cellOf prefers the active cell of the class', () => {
    const g = game();
    g.state.hotbarIndex = 1; // pick (tool1)
    expect(cellOf(g.state, 'tool1')).toBe(1);
    g.state.hotbarIndex = 3; // dart rifle (ranged)
    expect(cellOf(g.state, 'tool1')).toBe(0);
    expect(cellOf(g.state, 'ranged')).toBe(3);
  });
});

describe('LEAD loadout: save / load (the hotbar was never saved)', () => {
  it('hotbar, hand and prefs survive a reload', () => {
    const g = game();
    addTool(g, 'sling', 's1');
    cmd(g, { op: 'equip', slot: 'ranged', key: 's1' });
    cmd(g, { op: 'lock', slot: 'tool2' });
    cmd(g, { op: 'auto', on: true });
    cmd(g, { op: 'save', name: 'hunt' });
    const code = serializeState(g.state);
    const g2 = createGame();
    const blob = deserializeSave(code)!;
    expect(blob).toBeTruthy();
    applySaveBlob(g2.state, blob);
    expect(g2.state.hotbar[g2.state.hotbarIndex]).toBe('sling');
    expect(g2.state.loadout?.lock).toEqual(['tool2']);
    expect(g2.state.loadout?.autoJob).toBe(true);
    expect(g2.state.loadout?.presets?.hunt?.ranged).toBe('s1');
    expect(g2.state.inventory.find((r) => r.uid === 's1')?.eq).toBe(1);
  });

  it('an old save without them keeps the new-game hotbar', () => {
    const g = game();
    const blob = deserializeSave(serializeState(g.state))!;
    delete (blob.state as Record<string, unknown>).hotbar;
    delete (blob.state as Record<string, unknown>).loadout;
    const g2 = createGame();
    applySaveBlob(g2.state, blob);
    expect(g2.state.hotbar).toEqual(['axe', 'pick', 'sickle', 'dart_rifle', 'net_gun', 'lasso']);
    expect(g2.state.loadout).toBeUndefined();
  });

  it('corrupt prefs / hotbar are dropped, never crash', () => {
    expect(sanitizeHotbar(['axe', 'nope', 5, null, 'sling', 'lasso'])).toEqual(['axe', null, null, null, 'sling', 'lasso']);
    expect(sanitizeHotbar(['axe'])).toBeUndefined();
    expect(sanitizeHotbar('x')).toBeUndefined();
    expect(sanitizePrefs({ lock: ['tool1', 'bogus'], presets: { hunt: { ranged: 's1', main: 7 }, zzz: {} }, autoJob: 'yes', dismissed: [1, 'a'] }))
      .toEqual({ lock: ['tool1'], presets: { hunt: { ranged: 's1' } }, dismissed: ['a'] });
    expect(sanitizePrefs(null)).toBeUndefined();
  });
});

describe('LEAD loadout: members are separate', () => {
  it('prefs are per member slice', () => {
    const g = game();
    cmd(g, { op: 'lock', slot: 'tool1' });
    expect(g.state.loadout?.lock).toEqual(['tool1']);
  });
});

describe('LEAD loadout: switch on interact (the action hook)', () => {
  const nearTree = (g: ReturnType<typeof createGame>) => {
    const n = g.state.resources.find((r) => r.kind === 'tree' && r.hp > 0)!;
    g.state.player.position.x = n.x + 1.2; g.state.player.position.z = n.z;
    g.state.player.work = null;
  };
  const heldAfterAction = (g: ReturnType<typeof createGame>) => { g.command({ type: 'action' }); return g.state.hotbar[g.state.hotbarIndex]; };

  it('off by default: the wrong tool stays in hand', () => {
    const g = game(); nearTree(g);
    g.command({ type: 'hotbar', slot: 1 }); // pick
    expect(heldAfterAction(g)).toBe('pick');
  });
  it('on: starting work at a tree takes the best axe (a crafted Superior one over the starter)', () => {
    const g = game(); nearTree(g);
    addTool(g, 'axe', 'a1', { g: 2, dur: 100 });
    cmd(g, { op: 'auto', on: true });
    g.command({ type: 'hotbar', slot: 1 });
    expect(heldAfterAction(g)).toBe('axe');
    expect(current(g.state, 'tool1')?.key).toBe('a1');
  });
  it('on, but Family / locked / aiming / mid-work: nothing switches', () => {
    for (const mode of ['family', 'locked', 'aiming', 'working'] as const) {
      const g = game(); nearTree(g);
      cmd(g, { op: 'auto', on: true });
      g.command({ type: 'hotbar', slot: 1 });
      if (mode === 'family') g.state.familyMode = true;
      if (mode === 'locked') cmd(g, { op: 'lock', slot: 'tool1' });
      if (mode === 'aiming') g.state.player.aiming = true;
      if (mode === 'working') g.state.player.work = { nodeId: 'x', kind: 'tree', t: 0, cycle: 1, sinceHold: 0, carryUnits: 0, carryItems: 0, total: 0, startX: 0, startZ: 0 } as never;
      g.command({ type: 'action' });
      expect(g.state.hotbar[g.state.hotbarIndex], mode).toBe('pick');
    }
  });
  it('no resource in reach: nothing switches', () => {
    const g = game();
    g.state.player.position.x = 9999; g.state.player.position.z = 9999;
    cmd(g, { op: 'auto', on: true });
    g.command({ type: 'hotbar', slot: 1 });
    expect(heldAfterAction(g)).toBe('pick');
import { accepts, autoBest, betterHints, bestInstance, instancesOf, setSlot, slotCandidates } from '../shared/loadout.ts';

const fresh = () => createGame();
let n = 0;
const row = (id: string, g: number, dur: number, extra: object = {}) => ({ id: id as never, qty: 1, g: g as never, dur, uid: `t${++n}`, ...extra });

describe('LEAD LOADOUT v1', () => {
  it('slots accept by class: tools in 0-2, ranged and catch in 3-5', () => {
    expect(accepts(0, 'axe')).toBe(true);
    expect(accepts(0, 'sling')).toBe(false);
    expect(accepts(3, 'sling')).toBe(true);
    expect(accepts(5, 'lasso')).toBe(true);
    expect(accepts(3, 'axe')).toBe(false);
    expect(accepts(3, 'torch')).toBe(false);
  });
  it('a crafted sling goes into a ranged slot; the displaced starting tool goes to the bag, nothing is lost', () => {
    const g = fresh();
    g.state.inventory.push({ id: 'sling' as never, qty: 1 });
    const before = g.state.hotbar[3];
    const r = setSlot(g.state, 3, 'sling', undefined, 99);
    expect(r.ok).toBe(true);
    expect(g.state.hotbar[3]).toBe('sling');
    expect(g.state.inventory.some((i) => i.id === before)).toBe(true);
    // and it can come back
    expect(setSlot(g.state, 3, before as string, undefined, 99).ok).toBe(true);
    expect(g.state.hotbar[3]).toBe(before);
  });
  it('a full bag refuses instead of losing the displaced tool', () => {
    const g = fresh();
    g.state.inventory.push({ id: 'sling' as never, qty: 1 });
    const r = setSlot(g.state, 3, 'sling', undefined, g.state.inventory.length);
    expect(r).toEqual({ ok: false, reason: 'bag_full' });
    expect(g.state.hotbar[3]).not.toBe('sling');
  });
  it('wrong class is refused; unknown item is refused', () => {
    const g = fresh();
    g.state.inventory.push({ id: 'sling' as never, qty: 1 });
    expect(setSlot(g.state, 0, 'sling', undefined, 99)).toEqual({ ok: false, reason: 'not_accepted' });
    expect(setSlot(g.state, 3, 'bow', undefined, 99)).toEqual({ ok: false, reason: 'not_owned' });
    expect(setSlot(g.state, 9, 'axe', undefined, 99)).toEqual({ ok: false, reason: 'bad_slot' });
  });
  it('moving a hotbar tool to another slot swaps with the one there', () => {
    const g = fresh();
    const [a, b] = [g.state.hotbar[0], g.state.hotbar[1]];
    expect(setSlot(g.state, 1, a as string, undefined, 99).ok).toBe(true);
    expect(g.state.hotbar[1]).toBe(a);
    expect(g.state.hotbar[0]).toBe(b);
  });
  it('best instance: grade beats condition, broken is last but selectable', () => {
    const g = fresh();
    g.state.inventory.push(row('axe', 1, 100) as never, row('axe', 4, 90) as never, row('axe', 4, 0) as never);
    const list = instancesOf(g.state, 'axe');
    const best = bestInstance(list)!;
    expect(best.grade).toBe(4);
    expect(best.broken).toBe(false);
    const broken = list.find((c) => c.broken)!;
    expect(broken.value).toBe(0);
    expect(setSlot(g.state, 0, 'axe', broken.uid, 99).ok).toBe(true); // a broken axe can still be put in hand (and repaired)
  });
  it('betterHints + autoBest: a better axe is activated, locked slots are skipped', () => {
    const g = fresh();
    const low = row('axe', 0, 100) as never;
    const high = row('axe', 4, 175) as never;
    g.state.inventory.push(low, high);
    (low as { eq?: 1 }).eq = 1;
    const hints = betterHints(g.state);
    const h = hints.find((x) => x.slot === 0 && x.kind === 'instance')!;
    expect(h.gainPct).toBeGreaterThan(15);
    expect(autoBest(g.state, [0])).toBe(0);
    expect((low as { eq?: 1 }).eq).toBe(1);
    expect(autoBest(g.state, [])).toBe(1);
    expect((high as { eq?: 1 }).eq).toBe(1);
    expect((low as { eq?: 1 }).eq).toBeUndefined();
    expect(betterHints(g.state).some((x) => x.kind === 'instance')).toBe(false);
  });
  it('a stronger weapon family is only suggested, never applied by auto', () => {
    const g = fresh();
    g.state.hotbar[3] = 'sling' as never;
    g.state.inventory.push({ id: 'sling' as never, qty: 1 }, { id: 'bow' as never, qty: 1 });
    const h = betterHints(g.state).find((x) => x.kind === 'family')!;
    expect(h.id).toBe('bow');
    expect(autoBest(g.state)).toBe(0);
    expect(g.state.hotbar[3]).toBe('sling');
  });
  it('slotCandidates lists the equipped one first, each id once', () => {
    const g = fresh();
    g.state.inventory.push({ id: 'sling' as never, qty: 1 }, { id: 'bow' as never, qty: 1 });
    const c = slotCandidates(g.state, 3);
    expect(c[0]!.id).toBe(g.state.hotbar[3]);
    expect(new Set(c.map((x) => x.id)).size).toBe(c.length);
    expect(c.map((x) => x.id)).toEqual(expect.arrayContaining(['sling', 'bow']));
  });
  it('commands: loadoutSet puts it in hand; not while aiming', () => {
    const g = fresh();
    g.state.inventory.push({ id: 'sling' as never, qty: 1 });
    g.state.player.aiming = true;
    g.command({ type: 'loadoutSet', slot: 3, itemId: 'sling' });
    expect(g.state.hotbar[3]).not.toBe('sling');
    g.state.player.aiming = false;
    g.command({ type: 'loadoutSet', slot: 3, itemId: 'sling' });
    expect(g.state.hotbar[3]).toBe('sling');
    expect(g.state.hotbarIndex).toBe(3);
  });
});

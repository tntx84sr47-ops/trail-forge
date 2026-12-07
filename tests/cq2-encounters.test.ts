// CQ2: the real encounter matrix (tests/cq2-encounters.ts, docs/B1-ENCOUNTERS.md) — what every creature does, pinned.
import { describe, it, expect } from 'vitest';
import { encounterMatrix, fingerprint, metAtNight, type Encounter } from './cq2-encounters.ts';
import { MOB_DEFS } from '../shared/combat/mobs.ts';
import { BOSS_DEFS } from '../shared/combat/bosses.ts';

const rows = encounterMatrix();
const pick = (id: string, mode: 'family' | 'hardcore') => rows.find((r) => r.id === id && r.mode === mode)!;
const fam = rows.filter((r) => r.mode === 'family');
const hc = rows.filter((r) => r.mode === 'hardcore');
const tele = (r: Encounter) => Object.values(r.telegraphs).reduce((s, n) => s + n, 0);

/** By design they show no wind-up in 20 s of a player standing by. */
const QUIET: Record<string, string> = {
  // murk_slug left this list in K3: it is met at night on its lake shore (metAtNight) and really oozes there
  boss_mirror_keeper: 'puzzle boss: no attacks',
  boss_lost_lights_turtle: 'puzzle boss: no attacks',
};

describe('CQ2 encounter matrix', () => {
  it('covers every mob and every spawnable boss in both modes, and every encounter finishes', () => {
    const mobs = Object.keys(MOB_DEFS);
    const bosses = Object.keys(BOSS_DEFS).filter((id) => BOSS_DEFS[id]!.driver !== 'story');
    expect(rows).toHaveLength((mobs.length + bosses.length) * 2);
    for (const r of rows) expect(r.finished, `${r.id} ${r.mode}`).toBe(true);
  });

  it('Family: nobody loses health or items, nobody is knocked out, nothing ends "defeated"', () => {
    for (const r of fam) {
      expect(r.hpLost, r.id).toBe(0);
      expect(r.itemsLost, r.id).toBe(0);
      expect(r.knockouts, r.id).toBe(0);
      expect(r.outcome, r.id).not.toMatch(/defeated/);
    }
  });

  it('every creature shows its attack within 20 s of real play (except the listed quiet ones)', () => {
    for (const r of rows) {
      if (QUIET[r.id]) continue;
      if (r.id === 'artel_scout' && r.mode === 'family') continue; // Family: the scout naps and calls the crew (pinned below)
      expect(tele(r), `${r.id} ${r.mode}`).toBeGreaterThan(0);
    }
    for (const id of Object.keys(QUIET)) expect(tele(pick(id, 'family')) + tele(pick(id, 'hardcore'))).toBe(0);
    expect(pick('artel_scout', 'family').modes).toContain('sleep');
  });

  it('take turns: a turn-taking pack has at most 1 winding up at once in Family, 2 in Hardcore', () => {
    for (const id of Object.keys(MOB_DEFS)) {
      if (!MOB_DEFS[id]!.turns) continue;
      expect(pick(id, 'family').maxBusy, id).toBeLessThanOrEqual(1);
      expect(pick(id, 'hardcore').maxBusy, id).toBeLessThanOrEqual(2);
    }
    expect(pick('touched_wolf', 'family').waitTicks).toBeGreaterThan(0); // a 4-wolf pack really waits its turn
  });

  it('Hardcore is harder: more wind-ups at a standing player than Family for every pack of 3+', () => {
    for (const r of hc) if (r.kind === 'mob' && r.n >= 3 && !QUIET[r.id]) expect(tele(r), r.id).toBeGreaterThanOrEqual(tele(pick(r.id, 'family')));
  });

  it('outcomes by design: mobs never die (touched → calmed, Murk → dissolve); bosses are defeated in Hardcore except the spirit deer', () => {
    for (const r of rows.filter((x) => x.kind === 'mob')) expect(r.outcome, `${r.id} ${r.mode}`).toMatch(MOB_DEFS[r.id]!.kind === 'murk' ? /^dissolve/ : /^calmed/);
    for (const r of hc.filter((x) => x.kind === 'boss')) expect(r.outcome, r.id).toBe(r.id === 'boss_dark_deer' || r.id === 'boss_white_elk' ? 'calmed' : 'defeated');
  });

  it('look-alikes found by the matrix stay listed (docs/B1-ENCOUNTERS.md "Creatures that play the same")', () => {
    const fp = new Map<string, string[]>();
    for (const f of fam) {
      const k = fingerprint(f, pick(f.id, 'hardcore'));
      fp.set(k, [...(fp.get(k) ?? []), f.id]);
    }
    const same = [...fp.values()].filter((v) => v.length > 1).map((v) => v.sort().join(',')).sort();
    console.log('CQ2 look-alikes:', same);
    // a new pair means two creatures now play the same: give one its own move, or update this list on purpose
    expect(same).toEqual([
      // boss_captain_soot,boss_soot_murk split in CQ2-e (tests/cq2e-captain-soot.test.ts)
      // boss_dark_deer,boss_white_elk split in CQ2-d (tests/cq2d-white-elk.test.ts)
      'boss_lost_lights_turtle,boss_mirror_keeper',
      'murk_guardian,murk_swarm',
      // touched_eel,touched_pike split in CQ2-c (tests/cq2c-pike-eel.test.ts)
    ]);
  });

  it('K3 worst cells fixed: the slug is met at night and oozes; no Family creature is calmed by its first net; a net slips through the swarm', () => {
    // 1) murk_slug: night-only in the spawn zones (lake shore) → met at night, winds up and leaves the player tired
    expect(metAtNight('murk_slug')).toBe(true);
    expect(metAtNight('touched_wolf')).toBe(false);
    for (const m of ['family', 'hardcore'] as const) {
      expect(pick('murk_slug', m).night).toBe(true);
      expect(tele(pick('murk_slug', m)), m).toBeGreaterThan(0);
    }
    expect(pick('murk_slug', 'family').seconds).toBeGreaterThan(10);
    // 2) pike / eel / mole had calm 45 = exactly one net (0.1 s): now two nets at least
    for (const id of ['touched_pike', 'touched_eel', 'murk_mole']) {
      expect(MOB_DEFS[id]!.calm, id).toBeGreaterThan(45);
      expect(pick(id, 'family').seconds, id).toBeGreaterThanOrEqual(1.5);
    }
    // 3) a cloud of insects: a net holds a quarter (light and smoke are the answer) — no longer a 0.1 s catch
    expect(MOB_DEFS.murk_swarm!.netHold).toBe(0.25);
    expect(pick('murk_swarm', 'family').seconds).toBeGreaterThan(5);
    // nothing in Family is over in the first tick any more
    for (const r of fam) if (r.kind === 'mob') expect(r.seconds, r.id).toBeGreaterThan(0.5);
  });
});

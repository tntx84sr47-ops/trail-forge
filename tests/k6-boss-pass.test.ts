// COMBAT K6 boss pass (tests/k6-boss-pass.ts, docs/combat/K6-BOSS-PASS.md): no boss falls to standing still or to one
// action at no cost; the three Family puzzle fixes hold.
import { describe, expect, it } from 'vitest';
import { bossPass } from './k6-boss-pass.ts';
import { createGame } from '../shared/index.ts';
import type { GameEvent } from '../shared/types.ts';
import { hurtBoss, spawnBoss } from '../shared/combat/bosses.ts';
import { GOLEM_HIDE_FAMILY } from '../shared/combat/boss-artel-golem.ts';
import { GUARDIAN_FAMILY_SHIELD } from '../shared/combat/boss-murk-guardian.ts';
import { THORN_DARK_FAMILY } from '../shared/combat/boss-thorn-queen.ts';

const rows = bossPass();
const pick = (id: string, mode: 'family' | 'hardcore') => rows.find((r) => r.id === id && r.mode === mode)!;

describe('K6 boss pass (real sim)', () => {
  it('no boss in either mode is beaten by a member standing still (except where the design says so)', () => {
    for (const r of rows) expect(r.stillWin, `${r.id} ${r.mode}`).toBe(false);
  });

  it('no puzzle boss is won by one action at no cost about as fast as fair play', () => {
    for (const r of rows) expect(r.exploit, `${r.id} ${r.mode} spam ${r.spam.seconds} s fair ${r.fair.seconds} s`).toBe(false);
  });

  it('Hardcore: never dodging gets the adult knocked out by every fighting boss (dodging matters)', () => {
    for (const r of rows.filter((x) => x.mode === 'hardcore' && x.attacks > 0)) expect(r.spam.knockouts, r.id).toBeGreaterThan(0);
  });

  it('puzzle-only bosses (no attacks) are never won by a tool', () => {
    for (const r of rows.filter((x) => x.attacks === 0)) expect(r.spam.finished, `${r.id} ${r.mode}`).toBe(false);
  });

  it('the three Family fixes: nets alone are now clearly slower than the puzzle (≥ 1.5×)', () => {
    for (const id of ['boss_murk_guardian', 'boss_thorn_queen', 'boss_artel_golem']) {
      const r = pick(id, 'family');
      expect(r.fair.finished, id).toBe(true);
      expect(!r.spam.finished || r.spam.seconds >= r.fair.seconds * 1.5, `${id} spam ${r.spam.seconds} fair ${r.fair.seconds}`).toBe(true);
    }
  });
});

describe('K6 rules: Family only, never zero (no soft lock), Hardcore unchanged', () => {
  function boss(id: string, family: boolean) {
    const g = createGame({ seed: 3 });
    g.state.familyMode = family;
    g.state.parental.hardcoreUnlocked = !family;
    const e = { events: [] as GameEvent[], heightAt: g.heightAt };
    const p = g.state.player.position;
    const b = spawnBoss(g.state, id, p.x + 40, p.z, e)!;
    b.mode = 'idle';
    const hit = (n = 10) => {
      b.mode = 'idle'; // a net staggers the boss and staggered bosses take ×2: measure each hit fresh
      const a = b.bar;
      hurtBoss(g.state, b, n, e, 'net');
      return a - b.bar;
    };
    return { b, hit };
  }

  it('Golem: outside the vent Family ×0.25, inside ×2; Hardcore ×1 / ×2', () => {
    const f = boss('boss_artel_golem', true);
    expect(f.hit()).toBeCloseTo(10 * GOLEM_HIDE_FAMILY);
    f.b.m = { ...(f.b.m ?? {}), vent: 2 };
    expect(f.hit()).toBeCloseTo(20);
    const h = boss('boss_artel_golem', false);
    expect(h.hit()).toBeCloseTo(10);
  });

  it('Thorn Queen: no mushroom lit Family ×0.5, Hardcore ×1', () => {
    expect(boss('boss_thorn_queen', true).hit()).toBeCloseTo(10 * THORN_DARK_FAMILY);
    expect(boss('boss_thorn_queen', false).hit()).toBeCloseTo(10);
  });

  it('Murk Guardian: fewer than two lights Family ×0.1 (> 0: a quest fight cannot soft-lock), Hardcore ×0.5', () => {
    expect(GUARDIAN_FAMILY_SHIELD).toBeGreaterThan(0);
    expect(boss('boss_murk_guardian', true).hit()).toBeCloseTo(10 * GUARDIAN_FAMILY_SHIELD);
    expect(boss('boss_murk_guardian', false).hit()).toBeCloseTo(5);
  });
});

import { describe, expect, it } from 'vitest';
import { KickBudget, RUN_KICK, SNOW_COVER, kickGround, kickPlan, runKickOf } from '../shared/combat/surface-kick';
import { KINDS } from '../client/src/fx/particle-plan';

const kinds = (p: ReturnType<typeof kickPlan>) => p.map((q) => q.kind);
const total = (p: ReturnType<typeof kickPlan>) => p.reduce((a, q) => a + q.n, 0);

describe('SURFACE-KICK ground', () => {
  it('water and building floors win over snow; snow wins over the soil under it', () => {
    expect(kickGround('water', 1, 'clear')).toBe('water');
    expect(kickGround('wood', 1, 'clear')).toBe('wood');
    expect(kickGround('grass', SNOW_COVER, 'clear')).toBe('snow');
    expect(kickGround('stone', 0.9, 'clear')).toBe('snow');
    expect(kickGround('grass', SNOW_COVER - 0.01, 'clear')).toBe('grass');
  });
  it('rain turns beach sand into mud; Tinnik marsh is always mud', () => {
    expect(kickGround('sand', 0, 'clear')).toBe('sand');
    expect(kickGround('sand', 0, 'rain')).toBe('mud');
    expect(kickGround('mud', 0, 'storm')).toBe('mud');
    expect(kickGround('grass', 0, 'clear', 'boss_tinnik')).toBe('mud');
    expect(kickGround('field', 0, 'clear')).toBe('grass');
  });
});

describe('SURFACE-KICK plan', () => {
  it('a river splashes with spray and a ring on the water surface, no dust', () => {
    const p = kickPlan('water', 'step', 9, 1.6);
    expect(kinds(p)).toEqual(['water', 'ring']);
    expect(p.every((q) => q.atWater)).toBe(true);
    expect(kickPlan('water', 'strike', 9, 1.6).find((q) => q.kind === 'ring')!.n).toBe(2);
  });
  it('snow puffs white powder only; mud throws clods and never dust', () => {
    expect(kinds(kickPlan('snow', 'step', 9, 1.6))).toEqual(['snow']);
    const mud = kickPlan('mud', 'step', 9, 1.6, 'rain');
    expect(kinds(mud)).toContain('clod');
    expect(kinds(mud)).not.toContain('dust');
  });
  it('dry sand keeps today\'s look (dust + grey grit); wet ground raises no dust anywhere', () => {
    expect(kickPlan('sand', 'step', 9, 1.6)).toEqual([
      { kind: 'dust', n: 9, scale: 1.6 },
      { kind: 'stone', n: 3, scale: 1.2 },
    ]);
    for (const g of ['grass', 'stone', 'wood', 'mud'] as const) expect(kinds(kickPlan(g, 'step', 9, 1.6, 'rain'))).not.toContain('dust');
    expect(kinds(kickPlan('grass', 'step', 9, 1.6, 'clear'))).toContain('dust');
  });
  it('stays within 1.6x of the old dust + grit budget and is empty for nothing', () => {
    const old = 9 + Math.ceil(9 / 3);
    for (const g of ['water', 'snow', 'mud', 'sand', 'grass', 'stone', 'wood'] as const)
      for (const a of ['step', 'strike', 'shake', 'run'] as const)
        for (const w of ['clear', 'rain']) expect(total(kickPlan(g, a, 9, 1.6, w))).toBeLessThanOrEqual(old * 1.6);
    expect(kickPlan('sand', 'step', 0, 1)).toEqual([]);
  });
  it('every kind it emits exists in the shared particle pool', () => {
    for (const g of ['water', 'snow', 'mud', 'sand', 'grass', 'stone', 'wood'] as const)
      for (const w of ['clear', 'rain'])
        for (const k of kinds(kickPlan(g, 'strike', 9, 1.6, w))) expect(KINDS as readonly string[]).toContain(k);
    expect(KINDS.indexOf('rope')).toBe(13); // the new kinds were appended, older shader indices unchanged
  });
});

describe('SURFACE-KICK running mobs', () => {
  it('big beasts throw more; unknown ones a little', () => {
    expect(runKickOf('touched_boar').n).toBeGreaterThan(runKickOf('touched_wolf').n);
    expect(runKickOf('nobody')).toEqual({ n: 2, scale: 0.6 });
  });
  it('the budget caps kicks per second and refills', () => {
    const b = new KickBudget(3);
    expect([b.take(), b.take(), b.take(), b.take()]).toEqual([true, true, true, false]);
    b.tick(0.5);
    expect(b.take()).toBe(false);
    b.tick(0.6);
    expect(b.take()).toBe(true);
    expect(RUN_KICK.perS).toBeGreaterThan(0);
  });
});

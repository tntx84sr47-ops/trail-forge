import { describe, it, expect } from 'vitest';
import { marketDuty, marketSample, marketPose } from '../client/src/actors/npc-market-art';
import type { NpcState } from '../shared/types';

describe('agent07 trader display', () => {
  it('shows decorative samples only during actual idle trader duty', () => {
    for (const profession of ['trader','farmer','guard'] as const)
    for (const taskKind of ['trade','idle','care','yard'] as const)
    for (const anim of ['idle','walk','work','build','fight'] as const)
    for (const clip of ['talk','idle','walk','carry','sleep'])
    for (const speaking of [false,true])
    for (const working of [false,true])
    for (const cargo of [null,{resource:'food',amount:1}] as const)
    for (const taskTargetId of [null,'market-id','day:meal:hearth']) {
      const n = {profession,taskKind,anim,cargo,taskTargetId} satisfies Partial<NpcState>;
      expect(marketDuty(n,clip,speaking,working)).toBe(profession==='trader' && taskKind==='trade'
        && anim==='idle' && clip==='talk' && !speaking && !working && !cargo && taskTargetId!=='day:meal:hearth');
    }
  });
  it('assigns stable, approximately balanced sample variants', () => {
    const counts = {produce:0,vessels:0,textile:0};
    for(let i=0;i<10007;i++) {
      const seed=i/10007;
      const type=marketSample(seed);
      expect(marketSample(seed)).toBe(type);
      counts[type]++;
    }
    for(const count of Object.values(counts)) {
      expect(count).toBeGreaterThan(3330);
      expect(count).toBeLessThan(3340);
    }
    expect(marketSample(NaN)).toBe('produce');
  });
  it('keeps the display gesture bounded and continuous', () => {
    for(const seed of [0,12,31,68,99]) for(let i=0;i<600;i++){
      const t=i/30, p=marketPose(t,seed), q=marketPose(t+.001,seed);
      expect(p.shoulderX).toBeGreaterThanOrEqual(-.771);
      expect(p.shoulderX).toBeLessThanOrEqual(-.419);
      expect(p.elbowX).toBeGreaterThanOrEqual(-.771);
      expect(p.elbowX).toBeLessThanOrEqual(-.449);
      for(const k of Object.keys(p) as (keyof typeof p)[]) {
        expect(Number.isFinite(p[k])).toBe(true);
        expect(Math.abs(p[k]-q[k])).toBeLessThan(.001);
      }
    }
  });
});

import type { NpcState } from '@shared/index.ts';
type MarketInput = Partial<Pick<NpcState,'anim'|'profession'|'taskKind'|'taskTargetId'|'cargo'>>;
export type MarketSample = 'produce' | 'vessels' | 'textile';
/** The duty is real; goods are decorative, not an offer, stock or transaction. */
export function marketDuty(n: MarketInput, clip: string, speaking: boolean, working: boolean): boolean {
  return !speaking && !working && !n.cargo && n.anim === 'idle'
    && n.profession === 'trader' && n.taskKind === 'trade' && clip === 'talk'
    && !(n.taskTargetId ?? '').startsWith('day:');
}
export function marketSample(seed: number): MarketSample {
  const u = Number.isFinite(seed) ? Math.max(0,Math.min(.999999,seed)) : 0;
  return u < 1/3 ? 'produce' : u < 2/3 ? 'vessels' : 'textile';
}
export function marketPose(t: number, seed: number) {
  const a=(Number.isFinite(t)?t:0)*.8+(Number.isFinite(seed)?seed:0);
  const display=Math.max(0,Math.sin(a))**2;
  return { shoulderX:-.42-.35*display, shoulderY:-.20, shoulderZ:-.14,
    elbowX:-.45-.32*display, headX:.035+.055*display, headY:Math.sin(a*.45)*.15 };
}

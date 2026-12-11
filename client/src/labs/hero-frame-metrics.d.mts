export interface HeroFrameMetrics {samples:number;p50:number|null;p95:number|null;p99:number|null;max:number|null;overBudget:number|null;longFrames:number}
export function frameMetrics(samples:ArrayLike<number>,refreshBudget?:number):HeroFrameMetrics;

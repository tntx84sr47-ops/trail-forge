/** Bounded per-resident visual manner. Uses the existing seed and life clock, never sim state. */
export interface NpcManner {
  talkTempo: number;
  talkAmplitude: number;
  sideBias: number;
  nodAmplitude: number;
  walkSwing: number;
}
const unit = (v: number): number => v - Math.floor(v);
export function npcManner(seed: number): NpcManner {
  const s = Number.isFinite(seed) ? seed : 0;
  const a = unit(Math.sin(s * 12.9898 + 1.7) * 43758.5453);
  const b = unit(Math.sin(s * 78.233 + 5.1) * 19341.137);
  const c = unit(Math.sin(s * 39.425 + 9.3) * 28411.733);
  return {
    talkTempo: 0.82 + a * 0.36,
    talkAmplitude: 0.65 + b * 0.45,
    sideBias: (c - 0.5) * 0.28,
    nodAmplitude: 0.025 + c * 0.025,
    walkSwing: 0.84 + a * 0.24,
  };
}
/** Only free walking has unconstrained arms. No changes to the phase, legs or held cargo. */
export function mannerWalkAllowed(clip: string, working: boolean, child: boolean, elder: boolean): boolean {
  return clip === 'walk' && !working && !child && !elder;
}

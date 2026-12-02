/** Pure lightning envelope: a hard strike, a flicker gap, a second pulse, then a fade. t = seconds since the strike. */
export function lightningEnvelope(t: number): number {
  if (t < 0 || t > 0.6) return 0;
  if (t < 0.07) return 1;
  if (t < 0.13) return 0.18;
  if (t < 0.22) return 0.8;
  return 0.8 * Math.pow(1 - (t - 0.22) / 0.38, 2);
}


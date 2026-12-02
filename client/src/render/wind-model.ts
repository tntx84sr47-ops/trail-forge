/** Pure wind model (no three.js), shared with tests. */
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export interface WindState {
  angle: number;
  strength: number;
  gust: number;
}

/** Pure wind model (also used by tests): direction angle, strength 0..1 and gust 0..1 at time t. */
export function windAt(t: number, base: number, weather: string): WindState {
  const angle = 0.6 + Math.sin(t * 0.021) * 0.55 + Math.sin(t * 0.0071 + 1.3) * 0.4;
  const weatherK = weather === 'storm' ? 0.4 : weather === 'rain' ? 0.18 : 0;
  const strength = Math.min(1, 0.22 + Math.max(0, base) * 0.45 + weatherK);
  const g = 0.5 + 0.5 * Math.sin(t * 0.43 + Math.sin(t * 0.11) * 2);
  const gust = smooth(0.35, 0.95, g * (0.55 + 0.45 * Math.sin(t * 0.9 + 0.7) ** 2)) * (0.5 + 0.5 * strength);
  return { angle, strength, gust };
}


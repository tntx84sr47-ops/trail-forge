import { WEATHER_KINDS, type WeatherKind } from './g6/weather-model';

export type BaseState = 'clear' | 'rain' | 'storm' | 'fog';

/** Maps the authoritative sim weather to the G6 visual kind. The sim never produces snow/autumn/hurricane yet. */
export function kindForState(w: string): { kind: WeatherKind; intensity: number } {
  switch (w) {
    case 'rain':
      return { kind: 'rain', intensity: 1 };
    case 'storm':
      return { kind: 'storm', intensity: 1 };
    case 'fog':
      return { kind: 'morning_fog', intensity: 0.85 };
    default:
      return { kind: 'clear', intensity: 0 };
  }
}

/** `?wx=snow&wi=0.8` visual-only override for QA and labs; never touches game state. */
export function parseWeatherOverride(search: string): { kind: WeatherKind; intensity: number } | null {
  const q = new URLSearchParams(search);
  const k = q.get('wx');
  if (!k || !(WEATHER_KINDS as readonly string[]).includes(k)) return null;
  const i = Number(q.get('wi') ?? 1);
  return { kind: k as WeatherKind, intensity: Number.isFinite(i) ? Math.max(0, Math.min(1, i)) : 1 };
}

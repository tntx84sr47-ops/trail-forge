/** Pure time-of-day curve (no three.js), shared with tests. */
export interface TimeGrade {
  /** 0 day … 1 deep night */
  night: number;
  /** golden-hour weight (dawn and dusk) */
  gold: number;
  /** dawn only: thin morning mist */
  dawn: number;
  /** multiplier on the tone-mapping exposure: the night is lifted so children can still see */
  exposure: number;
  /** 0..1 overcast: rain / storm / fog desaturate the picture */
  gloom: number;
}

const sm = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Pure curve of the day: same sun elevation as sky.ts (day = max(0, sin((t-.25)·2π))). */
export function timeGrade(timeOfDay: number, weather: string): TimeGrade {
  const day = Math.max(0, Math.sin((timeOfDay - 0.25) * Math.PI * 2));
  const night = 1 - sm(0.0, 0.18, day);
  const gold = sm(0.02, 0.12, day) * (1 - sm(0.2, 0.42, day));
  const dawn = timeOfDay < 0.5 ? gold : 0;
  const gloom = weather === 'storm' ? 1 : weather === 'rain' ? 0.65 : weather === 'fog' ? 0.4 : 0;
  return { night, gold, dawn, exposure: 1 + 0.32 * night + 0.06 * gloom, gloom };
}


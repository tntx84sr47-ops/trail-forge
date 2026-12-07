/** Pure time-of-day curve (no three.js), shared with tests. G167: stronger gold + blue hour + fog mul. */
export interface TimeGrade {
  /** 0 day … 1 deep night */
  night: number;
  /** golden-hour weight (dawn and dusk) */
  gold: number;
  /** blue hour after sunset / before sunrise (cool lift) */
  blue: number;
  /** dawn only: thin morning mist */
  dawn: number;
  /** multiplier on the tone-mapping exposure: the night is lifted so children can still see */
  exposure: number;
  /** 0..1 overcast: rain / storm / fog desaturate the picture */
  gloom: number;
  /** fog density multiplier (dawn mist + dusk + wet air) */
  fogMul: number;
}

const sm = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Pure curve of the day: same sun elevation as sky.ts (day = max(0, sin((t-.25)·2π))). */
export function timeGrade(timeOfDay: number, weather: string, cloudCover?: number): TimeGrade {
  const day = Math.max(0, Math.sin((timeOfDay - 0.25) * Math.PI * 2));
  const night = 1 - sm(0.0, 0.18, day);
  // Wider, stronger golden band (owner: AA travel feel)
  const gold = sm(0.015, 0.14, day) * (1 - sm(0.18, 0.48, day));
  const dawn = timeOfDay < 0.5 ? gold : 0;
  // Blue hour: sun barely up / just down — not noon, not deep night
  const blue = sm(0.01, 0.05, day) * (1 - sm(0.08, 0.22, day));
  const gloom = cloudCover === undefined ? (weather === 'storm' ? 1 : weather === 'rain' ? 0.65 : weather === 'fog' ? 0.4 : 0) : Math.max(0, Math.min(1, cloudCover));
  const fogMul = 1 + 0.95 * dawn + 0.35 * blue + 0.25 * gloom + 0.15 * gold * (1 - gloom);
  return {
    night,
    gold,
    blue,
    dawn,
    exposure: 1 + 0.32 * night + 0.08 * gold + 0.05 * blue + 0.06 * gloom,
    gloom,
    fogMul,
  };
}

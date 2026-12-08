/** LEAD D-1 (owner idea 18): reading time of a subtitle line (ms): 2 s + 65 ms a character, 2.5-12 s — slow enough for a 9-year-old, never stuck. */
export const readMs = (chars: number): number => Math.max(2500, Math.min(12000, 2000 + 65 * Math.max(0, chars)));

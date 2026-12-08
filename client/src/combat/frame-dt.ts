/**
 * S-e9a221b (P0) — the frame loop's first rAF timestamp can be EARLIER than the `performance.now()` taken when main.ts
 * loaded (the rAF time is the frame's start), so the first frame's dt was negative (v1: about −0.45 s) and the sim
 * stepped backwards once: a small hop at start. main.ts calls this right before it measures the frame
 * (one COMBAT hook line): a timestamp before `last` moves `last` back to it, so that frame's dt is 0, never < 0.
 */
export const frameDtStats = { clamped: 0, worstMs: 0 };

/** The `last` to measure this frame from: never later than `now`. */
export function frameStart(now: number, last: number): number {
  if (!(now < last)) return last;
  frameDtStats.clamped++;
  frameDtStats.worstMs = Math.min(frameDtStats.worstMs, now - last);
  return now;
}

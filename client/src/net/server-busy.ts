/**
 * LIVEOPS S-c9aa539: when the room server cannot keep up, moves stutter and a family thinks the phone is broken. The hub's
 * pong now carries `gap` = the real time between its 50 ms steps (hub-vitals.ts; honest on Cloudflare too). Two slow pongs
 * in a row (> BUSY_GAP_MS; pongs come every ~10 s) → one toast «Сервер перегружен — движения могут дёргаться», at most
 * once per TOLD_EVERY_MS. A toast, not a permanent chip: the left rail at 956x440 is already full. Old servers (no `gap`)
 * say nothing.
 */
export const BUSY_GAP_MS = 150;
export const SLOW_IN_A_ROW = 2;
export const TOLD_EVERY_MS = 10 * 60 * 1000;
export const BUSY_KEY = 'liveops.server_busy';

export class ServerBusy {
  private slow = 0;
  private toldAt = -Infinity;
  /** One pong's gap at time `now`. True when the busy line should be shown now. */
  feed(gapMs: number, now: number): boolean {
    this.slow = gapMs > BUSY_GAP_MS ? this.slow + 1 : 0;
    if (this.slow < SLOW_IN_A_ROW || now - this.toldAt < TOLD_EVERY_MS) return false;
    this.toldAt = now;
    return true;
  }
}

/** Listens to the net client's `serverGap` events and shows the hud toast. */
export function watchServerBusy(net: { on(fn: (e: { k: string; ms?: number }) => void): unknown }, toast: (key: string) => void, now: () => number = () => Date.now()): ServerBusy {
  const b = new ServerBusy();
  net.on((e) => {
    if (e.k === 'serverGap' && typeof e.ms === 'number' && b.feed(e.ms, now())) toast(BUSY_KEY);
  });
  return b;
}

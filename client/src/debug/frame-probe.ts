/** LEAD (owner 2026-12-07: "the game jerks, frame noise, the hero falls through the ground"). Measurement only:
 *  with `?probe=1` (or when a test calls __probe.start) every rendered frame records dt, the hero's logical position,
 *  where the rig is drawn, the camera, and the ground under the hero. Nothing runs when it is not started. */
type V = { x: number; y: number; z: number };
export type ProbeRow = { t: number; dt: number; p: V; rig: V; cam: V; ground: number; mounted: boolean };
const rows: ProbeRow[] = [];
let on = typeof location !== 'undefined' && /[?&]probe=1\b/.test(location.search);
let last = 0;

export function frameProbe(now: number, p: V, rig: V, cam: V, ground: number, mounted: boolean): void {
  if (!on) return;
  const dt = last ? now - last : 0;
  last = now;
  if (rows.length > 6000) rows.shift();
  rows.push({ t: now, dt, p: { ...p }, rig: { ...rig }, cam: { ...cam }, ground, mounted });
}
if (typeof window !== 'undefined') {
  (window as unknown as { __probe: unknown }).__probe = {
    start() { rows.length = 0; last = 0; on = true; },
    stop() { on = false; },
    rows: () => rows,
  };
}

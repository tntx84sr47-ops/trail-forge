/**
 * G193: quiet-hours soft-cap (pass 2). Parental quiet must not mute the world again.
 * G160 raised 0.25 → 0.45; pass 2 → 0.58 so beds/music still read on phone speakers.
 */
export const QUIET_SOFT_CAP = 0.58;

/** Effective master gain after mute + quiet soft-cap. */
export function quietTargetMaster(opts: {
  master: number;
  muted: boolean;
  quiet: boolean;
}): number {
  if (opts.muted) return 0;
  const m = Math.max(0, Math.min(1, opts.master));
  return opts.quiet ? Math.min(m, QUIET_SOFT_CAP) : m;
}

/**
 * CRAFT-2 stage 6 (LEAD, T-46): the optional FOCUS moment (FFXIV-lite). While a graded piece (QUALITY_GEAR) is being made the
 * craft shows three focus marks, at 25 / 50 / 75 % of the job. A tap near a mark ("hit") raises the mastery used by the grade roll
 * by FOCUS_STEP (0.05) — up to +0.15 for three hits. Skipping it costs nothing: the piece is rolled exactly as before.
 *   - never a penalty: a miss is just "no bonus"; Family / Classic / Hardcore all behave the same (nothing can fail here);
 *   - child profile: the three hits come by themselves (auto-focus), no tapping needed;
 *   - at full mastery (s = 1) the bonus changes nothing (the odds are already at the owner's 75 % Legendary), the cap of the recipe still holds;
 *   - authoritative: the server judges the tap against the job's own progress, the client only draws the ring.
 * Pure helpers; the job row carries fHit (hits) and fDone (marks resolved).
 */
import { QUALITY_GEAR } from './quality.ts';
import type { GameEvent, GameState } from './types.ts';

export const FOCUS_MARKS = [0.25, 0.5, 0.75] as const;
export const FOCUS_STEP = 0.05;
/** Jobs shorter than this (progress units, about seconds) have no focus: too little time to tap. */
export const FOCUS_MIN_DURATION = 3;

export type FocusJob = { recipeId: string; duration: number; progress: number; fHit?: number; fDone?: number };

/** Tap window half-width in progress units (about seconds): 0.35 — marks are >= 0.75 apart even on a 3 s job, so windows never overlap. */
export const focusWindow = (_job: FocusJob): number => 0.35;
export const focusMarkAt = (job: FocusJob, i: number): number => job.duration * (FOCUS_MARKS[i] ?? 2);

/** Does this output have a grade to improve and is the job long enough? */
export const focusEligible = (outputId: string, job: FocusJob): boolean => QUALITY_GEAR.has(outputId) && job.duration >= FOCUS_MIN_DURATION;

/** The next mark index still open (0..2) or null when all three are resolved. */
export const focusNext = (job: FocusJob): number | null => {
  const d = job.fDone ?? 0;
  return d >= FOCUS_MARKS.length ? null : d;
};

/** Is a tap valid right now? (the ring is "open" for the client): the progress is inside the next mark's window. */
export function focusOpen(job: FocusJob): boolean {
  const i = focusNext(job);
  return i !== null && Math.abs(job.progress - focusMarkAt(job, i)) <= focusWindow(job);
}

/** Closes marks that were passed without a tap (a miss is silent). Child profile: every mark counts as a hit. */
export function focusTick(job: FocusJob, kid: boolean): void {
  for (let i = job.fDone ?? 0; i < FOCUS_MARKS.length; i++) {
    if (job.progress < focusMarkAt(job, i) + focusWindow(job)) break;
    job.fDone = i + 1;
    if (kid) job.fHit = (job.fHit ?? 0) + 1;
  }
}

/** Judges a tap on the running job. Returns 'hit' | 'early' (outside every window: nothing happens, nothing is lost) | null (no focus now). */
export function focusTap(state: GameState, outputOf: (recipeId: string) => string | undefined, events: GameEvent[]): 'hit' | 'early' | null {
  const job = state.craftQueue[0];
  if (!job || state.childMode) return null;
  const out = outputOf(job.recipeId);
  if (!out || !focusEligible(out, job)) return null;
  if (!focusOpen(job)) return 'early';
  job.fHit = (job.fHit ?? 0) + 1;
  job.fDone = (job.fDone ?? 0) + 1;
  events.push({ type: 'toast', key: 'toast.focus_hit' });
  return 'hit';
}

/** Mastery added to the grade roll for this finished job. */
export const focusBonus = (job: { fHit?: number }): number => Math.max(0, Math.min(FOCUS_MARKS.length, job.fHit ?? 0)) * FOCUS_STEP;

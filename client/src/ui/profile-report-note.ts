/**
 * LIVEOPS S-13e2433: a QA report to the studio needs a grown-up (PIN or a 1.5 s hold) only on a child profile
 * (shared/report-gate.ts). Switching the phone's profile in Parental changes that too, silently — so the switch says it:
 * child → adult: «Отчёты в студию теперь уходят без PIN» / back: «Отчёт в студию снова через взрослого».
 * Listens to the Parental profile select (#prof, LEAD's panel) without touching it; the hud's own toast shows the line.
 */
import { reportGate } from '@shared/report-gate.ts';

type Parental = { profile: 'child' | 'adult'; pinHash: string };

/** The toast key for a profile switch, or null when the report rule did not change (or the switch was refused). */
export function reportNoteKey(before: Parental | undefined, after: Parental | undefined): string | null {
  if (!before || !after || before.profile === after.profile) return null;
  const was = reportGate(before), now = reportGate(after);
  if (was !== 'none' && now === 'none') return 'liveops.reports_no_pin';
  if (was === 'none' && now !== 'none') return 'liveops.reports_grownup';
  return null;
}

/** The Parental panel's profile select. */
export const PROFILE_SELECT = '#prof';

/** Watches the profile select; after the game applied the switch (it can refuse child → adult without the PIN), toasts. */
export function watchProfileReportNote(getParental: () => Parental | undefined, toast: (key: string) => void, doc: Document = document): void {
  doc.addEventListener('change', (e) => {
    if (!(e.target as HTMLElement | null)?.matches?.(PROFILE_SELECT)) return;
    const p = getParental();
    const before = p && { profile: p.profile, pinHash: p.pinHash }; // capture phase: before the panel's own handler runs the command
    setTimeout(() => {
      const key = reportNoteKey(before, getParental());
      if (key) toast(key);
    }, 0);
  }, true);
}

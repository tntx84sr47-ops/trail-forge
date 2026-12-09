/** LEAD ORPHAN-1: the one rule for «this world looks unused», used by the hub tests and by the phone's world lists. A hint only, never an action. */
export const UNUSED_MINUTES = 10;
export const looksUnused = (played: number | undefined, members: number): boolean => played !== undefined && played < UNUSED_MINUTES && members <= 1;

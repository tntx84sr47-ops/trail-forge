/** The big Dismount button has been used, so the horse bar's small copy can step aside. */
export const BIG_OFF_KEY = 'tf.ride.bigOff';

export function bigDismountUsed(): boolean {
  try {
    return localStorage.getItem(BIG_OFF_KEY) === '1';
  } catch {
    return false;
  }
}

export function markBigDismount(): void {
  try {
    localStorage.setItem(BIG_OFF_KEY, '1');
  } catch {
    /* blocked storage: the small button stays */
  }
}

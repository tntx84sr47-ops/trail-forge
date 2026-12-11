/** Story-NPC visibility only. Keep the old initial 80 m threshold; retain visibility inside the 78–82 m band. */
export function storyNpcVisible(previous: boolean | undefined, distance: number): boolean {
  if (!Number.isFinite(distance) || distance < 0) return false;
  if (previous === undefined) return distance <= 80;
  return previous ? distance <= 82 : distance < 78;
}

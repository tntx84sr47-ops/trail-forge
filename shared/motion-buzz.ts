/**
 * Which buzz a change of motion deserves. The hop and the landing are edges, not every frame.
 */

export function motionBuzz(
  prevVy: number, prevGround: boolean, vy: number, ground: boolean,
): 'jump' | 'land' | null {
  if (prevGround && !ground && vy > 4) return 'jump';
  if (!prevGround && ground && prevVy < -3) return 'land';
  return null;
}

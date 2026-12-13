/**
 * Jump and landing buzzes. Mount is already the horse pulse. The axe is in the sound handler.
 */
import { motionBuzz } from '@shared/motion-buzz.ts';
import { haptics } from './haptics.ts';

let prevVy = 0;
let prevGround = true;

export function noteMotion(p: { velocity: { y: number }; grounded: boolean }): void {
  const buzz = motionBuzz(prevVy, prevGround, p.velocity.y, p.grounded);
  prevVy = p.velocity.y;
  prevGround = p.grounded;
  if (buzz) haptics.pulse(buzz);
}

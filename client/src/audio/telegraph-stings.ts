/**
 * G173: telegraph language — one sting per wind-up shape (circle / cone / strip).
 * Distinct from boss A3 voices; plays on the SFX bus so the player hears the shape.
 */
import type { TelegraphShape } from '../../../shared/combat/mobs.ts';
import type { SoundName } from './bank.ts';
import { audioEngine, type Point } from './engine.ts';

export const TELE_STING: Record<TelegraphShape, SoundName> = {
  circle: 'tele-circle',
  cone: 'tele-cone',
  strip: 'tele-strip',
};

export function telegraphSting(shape: string | undefined | null): SoundName | null {
  if (shape === 'circle' || shape === 'cone' || shape === 'strip') return TELE_STING[shape];
  return null;
}

/** Relative gain so shapes read differently (cone brightest, strip longer whoosh). */
export function telegraphStingGain(shape: TelegraphShape): number {
  if (shape === 'cone') return 0.72;
  if (shape === 'strip') return 0.65;
  return 0.58;
}

/** Play the shape sting at world position (boss voice still plays separately when available). */
export function playTelegraphSting(shape: string | undefined | null, pos?: Point): SoundName | null {
  const name = telegraphSting(shape);
  if (!name) return null;
  const g = telegraphStingGain(shape as TelegraphShape);
  audioEngine.play(name, pos, g);
  return name;
}

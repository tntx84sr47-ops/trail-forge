/**
 * B1 K6 — live-capture hints (RU / EN): a mark over the animal and one short banner line per state change.
 *   capture:alert  👀 "Насторожился — ещё дротик"   capture:calm   💤 "Уснул — лови сейчас!"
 *   capture:almost 🍃 "Почти! Следующий бросок вернее" capture:wake   ❗ "Проснулся — но ещё сонный"
 * DOM only; driven by the shared `fx` events from shared/combat/capture.ts (host and guest alike).
 */
import { getLocale } from '../i18n';
import { calmMarks } from './calm-marks';
import type { DungeonBanner } from './dungeon-banner';

const HINT: Record<string, [string, string, string]> = {
  alert: ['👀', 'Насторожился — ещё дротик', 'Alert — one more dart'],
  calm: ['💤', 'Уснул — лови сейчас!', 'Asleep — catch it now!'],
  almost: ['🍃', 'Почти! Следующий бросок вернее', 'Almost! The next throw is surer'],
  wake: ['❗', 'Проснулся — но ещё сонный', 'Woke up — but still sleepy'],
};

export const captureHintStats = { shown: 0, last: '' };

/** Text for a `capture:*` fx name (null: not a capture hint). Exported for tests. */
export function captureHintText(name: string, ru: boolean): { mark: string; line: string } | null {
  if (!name.startsWith('capture:')) return null;
  const h = HINT[name.slice(8)];
  return h ? { mark: h[0], line: ru ? h[1] : h[2] } : null;
}

export function showCaptureHint(name: string, x: number, y: number, z: number, banner: DungeonBanner): void {
  const h = captureHintText(name, getLocale() === 'ru');
  if (!h) return;
  calmMarks().addAt(x, y, z, h.mark);
  banner.say(h.line);
  captureHintStats.shown++;
  captureHintStats.last = name;
}

/** B1 K9: Jacqueline's guard order (the HUD toggle covers follow / wait with the existing toasts). */
const JAC: Record<string, [string, string]> = {
  'jac:guard': ['Жаклин сторожит это место', 'Jacqueline guards this spot'],
};
export function jacHintText(name: string, ru: boolean): string | null {
  const h = JAC[name];
  return h ? (ru ? h[0] : h[1]) : null;
}
export function showJacHint(name: string, banner: DungeonBanner): void {
  const t = jacHintText(name, getLocale() === 'ru');
  if (t) banner.say(t);
}

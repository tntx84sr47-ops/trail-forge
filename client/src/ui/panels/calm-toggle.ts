/**
 * G137: in-game "Calm effects" toggle (COMBAT K3 ask).
 * Sets combatFeel.reduced alongside the OS prefers-reduced-motion flag.
 */
import { combatFeel } from '../../combat/feel.ts';

const KEY = 'tf.calmEffects';

let userOn = false;
let osOn = false;
let wired = false;

try {
  userOn = localStorage.getItem(KEY) === '1';
} catch {
  /* private mode */
}

function apply(): void {
  combatFeel.reduced = userOn || osOn;
}

export function calmEffectsOn(): boolean {
  return userOn;
}

export function setCalmEffects(on: boolean): void {
  userOn = !!on;
  try {
    localStorage.setItem(KEY, userOn ? '1' : '0');
  } catch {
    /* ignore */
  }
  apply();
}

/** Wire OS media query once; call apply() each frame so OS sync cannot clear a user preference. */
export function mountCalmToggle(): { update(): void } {
  if (!wired) {
    wired = true;
    try {
      const m = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
      if (m) {
        osOn = m.matches;
        m.addEventListener?.('change', (e) => {
          osOn = e.matches;
          apply();
        });
      }
    } catch {
      /* tests / no media */
    }
    apply();
  }
  return {
    update() {
      if (userOn && !combatFeel.reduced) apply();
      else if (!userOn && !osOn && combatFeel.reduced) apply();
      else if ((userOn || osOn) !== combatFeel.reduced) apply();
    },
  };
}

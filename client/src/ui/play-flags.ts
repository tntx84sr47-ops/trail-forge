/**
 * Switches for the new touch behaviour. `?name=0` turns one off, `?name=1` forces it on.
 * A saved Settings checkbox is next. `robot` means a headless test stays on the old path
 * unless the spec asks.
 */
const STORE = 'tf.play.flags';

export function playFlag(name: string): boolean {
  try {
    const j = JSON.parse(localStorage.getItem(STORE) || '{}') as Record<string, unknown>;
    if (typeof j[name] === 'boolean') return j[name] as boolean;
  } catch {
    /* empty store */
  }
  return true;
}

export function setPlayFlag(name: string, on: boolean): void {
  try {
    const j = JSON.parse(localStorage.getItem(STORE) || '{}') as Record<string, unknown>;
    j[name] = on;
    localStorage.setItem(STORE, JSON.stringify(j));
  } catch {
    /* blocked storage: the URL still works */
  }
}

export function switched(name: string, robot = false): boolean {
  try {
    const q = new URLSearchParams(location.search).get(name);
    if (q === '0') return false;
    if (q === '1') return true;
    const saved = (() => {
      try {
        const j = JSON.parse(localStorage.getItem(STORE) || '{}') as Record<string, unknown>;
        return typeof j[name] === 'boolean' ? (j[name] as boolean) : null;
      } catch {
        return null;
      }
    })();
    if (saved !== null) return saved;
    if (robot && typeof navigator !== 'undefined' && navigator.webdriver) return false;
  } catch {
    /* no location */
  }
  return true;
}

/** Controls card after the tutorial. Off in automation unless ?coach=1. */
export function coachOn(): boolean {
  return switched('coach', true);
}

/** The world prompt pill is the Action button. */
export function promptActOn(): boolean {
  return switched('promptact', false);
}

/** Mounted steering, camera glide, gallop lag. */
export function rideFeelOn(): boolean {
  return switched('ridefeel', false);
}

/** Toddler must tap Dismount once. Off in automation unless ?todbeat=1. */
export function toddlerBeatOn(): boolean {
  return switched('todbeat', true);
}

/** New camera: avoid solids, pinch, return behind, talk framing. On for a person. ?cam=0 is the old boom. A headless test stays on the old boom unless ?cam=1. */
export function camOn(): boolean {
  return switched('cam', true);
}

/** Buzzes. ?haptic=0 is silent. The parental vibrate switch still has to be on. */
export function hapticOn(): boolean {
  return switched('haptic', false);
}

function savedFlag(name: string): boolean | null {
  try {
    const j = JSON.parse(localStorage.getItem(STORE) || '{}') as Record<string, unknown>;
    return typeof j[name] === 'boolean' ? (j[name] as boolean) : null;
  } catch {
    return null;
  }
}

/** Camera sway. ?sway=0 is the calm lens. An unset phone that asked the OS for less motion is calm too. */
export function swayOn(): boolean {
  try {
    const q = new URLSearchParams(location.search).get('sway');
    if (q === '0') return false;
    if (q === '1') return true;
  } catch {
    /* no location */
  }
  const saved = savedFlag('sway');
  if (saved !== null) return saved;
  try {
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  } catch {
    /* no matchMedia */
  }
  return true;
}

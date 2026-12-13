/**
 * Switches for the new touch behaviour. `?name=0` turns one off, `?name=1` forces it on.
 * `robot` means a headless test (navigator.webdriver) stays on the old path unless the spec asks.
 */
export function switched(name: string, robot = false): boolean {
  try {
    const q = new URLSearchParams(location.search).get(name);
    if (q === '0') return false;
    if (q === '1') return true;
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

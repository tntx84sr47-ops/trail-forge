/** PC input — user UI-size multiplier on top of the automatic desktop HUD zoom. Stored per device, applied as --tf-ui on <html>. */
export const UI_SCALE_MIN = 0.7;
export const UI_SCALE_MAX = 1.6;

export function clampUiScale(v: number): number {
  if (!Number.isFinite(v)) return 1;
  return Math.min(UI_SCALE_MAX, Math.max(UI_SCALE_MIN, Math.round(v * 100) / 100));
}

export function loadUiScale(): number {
  try {
    const raw = localStorage.getItem('tf-ui-scale');
    return raw === null ? 1 : clampUiScale(Number(raw));
  } catch {
    return 1;
  }
}

export function applyUiScale(v: number, persist = false): void {
  const c = clampUiScale(v);
  document.documentElement.style.setProperty('--tf-ui', String(c));
  if (persist) {
    try {
      localStorage.setItem('tf-ui-scale', String(c));
    } catch {
      /* ignore */
    }
  }
}

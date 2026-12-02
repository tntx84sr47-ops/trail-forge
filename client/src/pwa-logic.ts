export const HINT_EVERY_MS = 3 * 24 * 3600 * 1000;

export interface HintInput {
  now: number;
  lastShownAt: number | null;
  installed: boolean;
  standalone: boolean;
  canInstall: boolean;
}

/** Show the install hint on a browser that can install, not yet installed, at most once per 3 days. */
export function shouldShowInstallHint(i: HintInput): boolean {
  if (i.installed || i.standalone || !i.canInstall) return false;
  return i.lastShownAt === null || i.now - i.lastShownAt >= HINT_EVERY_MS;
}

export function isIosSafari(ua: string, platform = '', touchPoints = 0): boolean {
  const ios = /iPad|iPhone|iPod/.test(ua) || (platform === 'MacIntel' && touchPoints > 1);
  const webkitOnly = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA/.test(ua);
  return ios && webkitOnly;
}


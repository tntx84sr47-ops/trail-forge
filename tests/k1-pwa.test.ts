import { describe, it, expect } from 'vitest';
import { shouldShowInstallHint, isIosSafari, HINT_EVERY_MS } from '../client/src/pwa-logic.ts';

const base = { now: 1_000_000_000, lastShownAt: null, installed: false, standalone: false, canInstall: true };

describe('K1 install hint', () => {
  it('shows on first visit, then only every 3 days', () => {
    expect(shouldShowInstallHint(base)).toBe(true);
    expect(shouldShowInstallHint({ ...base, lastShownAt: base.now - HINT_EVERY_MS + 1000 })).toBe(false);
    expect(shouldShowInstallHint({ ...base, lastShownAt: base.now - HINT_EVERY_MS })).toBe(true);
  });
  it('never when installed, running standalone, or the browser cannot install', () => {
    expect(shouldShowInstallHint({ ...base, installed: true })).toBe(false);
    expect(shouldShowInstallHint({ ...base, standalone: true })).toBe(false);
    expect(shouldShowInstallHint({ ...base, canInstall: false })).toBe(false);
  });
  it('detects iOS Safari but not iOS Chrome or desktop', () => {
    const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
    const chrome = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1';
    const desktop = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36';
    expect(isIosSafari(safari)).toBe(true);
    expect(isIosSafari(chrome)).toBe(false);
    expect(isIosSafari(desktop)).toBe(false);
  });
});

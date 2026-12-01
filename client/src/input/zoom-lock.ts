/** iOS Safari page-zoom lock: gestures, double-tap, and visualViewport reset. */

export interface ZoomLockHandles {
  dispose(): void;
}

export function installZoomLock(root: HTMLElement = document.body): ZoomLockHandles {
  const isEditable = (t: EventTarget | null) => {
    if (!(t instanceof HTMLElement)) return false;
    const tag = t.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
  };

  const block = (e: Event) => {
    e.preventDefault();
  };

  // Safari pinch gestures
  document.addEventListener('gesturestart', block, { passive: false, capture: true });
  document.addEventListener('gesturechange', block, { passive: false, capture: true });
  document.addEventListener('gestureend', block, { passive: false, capture: true });
  document.addEventListener('dblclick', block, { passive: false, capture: true });

  // Double-tap zoom: two touchends < 300ms apart outside inputs
  let lastTapMs = 0;
  const onTouchEnd = (e: TouchEvent) => {
    if (isEditable(e.target)) return;
    // Never swallow quick taps on controls: buttons/panels already have touch-action: manipulation
    // (no double-tap zoom there), and preventDefault on touchend cancels the click on iOS.
    const el = e.target as Element | null;
    if (el && el.closest && el.closest('button,a,[role="button"],input,select,textarea,label,#panel,#menu,#hotbar,[data-btn],[data-act]')) return;
    const now = performance.now();
    if (e.touches.length === 0 && now - lastTapMs < 300) {
      e.preventDefault();
      lastTapMs = 0;
      return;
    }
    if (e.touches.length === 0) lastTapMs = now;
  };
  document.addEventListener('touchend', onTouchEnd, { passive: false, capture: true });

  // Reset scale UI when visualViewport is zoomed
  let banner = document.getElementById('zoomReset') as HTMLButtonElement | null;
  if (!banner) {
    banner = document.createElement('button');
    banner.id = 'zoomReset';
    banner.type = 'button';
    banner.hidden = true;
    banner.className = 'zoom-reset';
    banner.innerHTML = `<b>Сбросить масштаб</b><span>сведите два пальца</span>`;
    root.appendChild(banner);
  }
  const reset = () => {
    window.scrollTo(0, 0);
    try {
      // Best-effort: some WebViews honor this after user gesture
      const meta = document.querySelector('meta[name="viewport"]');
      if (meta) {
        meta.setAttribute(
          'content',
          'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover',
        );
      }
    } catch {
      /* ignore */
    }
    banner!.hidden = true;
  };
  banner.onclick = reset;

  const checkScale = () => {
    const scale = window.visualViewport?.scale ?? 1;
    banner!.hidden = !(Math.abs(scale - 1) > 0.02);
  };
  window.visualViewport?.addEventListener('resize', checkScale);
  window.visualViewport?.addEventListener('scroll', checkScale);
  window.addEventListener('resize', checkScale);
  checkScale();

  // Expose for e2e
  (window as unknown as { __tfZoom?: { scale: () => number; check: () => void } }).__tfZoom = {
    scale: () => window.visualViewport?.scale ?? 1,
    check: checkScale,
  };

  return {
    dispose() {
      document.removeEventListener('gesturestart', block, true);
      document.removeEventListener('gesturechange', block, true);
      document.removeEventListener('gestureend', block, true);
      document.removeEventListener('dblclick', block, true);
      document.removeEventListener('touchend', onTouchEnd, true);
      window.visualViewport?.removeEventListener('resize', checkScale);
      window.visualViewport?.removeEventListener('scroll', checkScale);
      window.removeEventListener('resize', checkScale);
      banner?.remove();
    },
  };
}

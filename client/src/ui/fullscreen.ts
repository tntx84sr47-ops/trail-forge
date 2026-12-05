/**
 * G146: enter / leave browser fullscreen for phone play.
 * iPhone Safari often refuses Fullscreen API — then we toast the Home Screen path.
 */
export type FullscreenToast = (key: string) => void;

function docEl(): HTMLElement {
  return document.documentElement;
}

export function isFullscreen(): boolean {
  const d = document as Document & { webkitFullscreenElement?: Element | null };
  return !!(document.fullscreenElement || d.webkitFullscreenElement || (window.navigator as Navigator & { standalone?: boolean }).standalone);
}

export function canRequestFullscreen(): boolean {
  const el = docEl() as HTMLElement & { webkitRequestFullscreen?: () => void };
  return typeof el.requestFullscreen === 'function' || typeof el.webkitRequestFullscreen === 'function';
}

export async function toggleFullscreen(toast?: FullscreenToast): Promise<'on' | 'off' | 'ios'> {
  const d = document as Document & {
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => void;
  };
  if (document.fullscreenElement || d.webkitFullscreenElement) {
    if (document.exitFullscreen) await document.exitFullscreen();
    else d.webkitExitFullscreen?.();
    return 'off';
  }
  const el = docEl() as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
  try {
    if (el.requestFullscreen) await el.requestFullscreen();
    else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    else throw new Error('no-fs');
    return 'on';
  } catch {
    // iPhone Safari: hide chrome as much as we can + tell the player about Home Screen
    try {
      window.scrollTo(0, 1);
    } catch {
      /* ignore */
    }
    toast?.('toast.fullscreen_ios');
    return 'ios';
  }
}

export function bindFullscreenButton(btn: HTMLElement, toast?: FullscreenToast): void {
  const sync = () => {
    const on = isFullscreen();
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  };
  btn.addEventListener('click', () => {
    void toggleFullscreen(toast).then(sync);
  });
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('webkitfullscreenchange', sync as EventListener);
  sync();
}

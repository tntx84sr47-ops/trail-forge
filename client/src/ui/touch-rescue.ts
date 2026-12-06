/**
 * Multi-touch click rescue (owner bug: "buttons often do not fire on the first tap while the stick is held").
 * iOS Safari does not always synthesise a `click` for a tap made while another finger is down on a touch-action:none surface.
 * If a touch tap on a button ends while another finger is still down and no click follows shortly, we click the button ourselves.
 */
const BUTTONY = 'button, [data-act], [role="button"], .pn-x, .cm-close, [data-hdone], .dlg-x';

export function installTouchRescue(doc: Document = document): () => void {
  const down = new Map<number, { x: number; y: number; t: number; el: HTMLElement | null; multi: boolean }>();
  let clickSeenAt = -1e9;
  const onDown = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') return;
    const el = (e.target as HTMLElement | null)?.closest?.(BUTTONY) as HTMLElement | null;
    down.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp, el, multi: down.size > 0 });
  };
  const onUp = (e: PointerEvent) => {
    const d = down.get(e.pointerId);
    down.delete(e.pointerId);
    if (!d || e.pointerType !== 'touch' || !d.el) return;
    const multi = d.multi || down.size > 0;
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14;
    if (!multi || moved || e.timeStamp - d.t > 500) return;
    const el = d.el;
    const t0 = performance.now();
    setTimeout(() => {
      if (clickSeenAt >= t0 - 5 || !el.isConnected || (el as HTMLButtonElement).disabled) return;
      el.click();
    }, 140);
  };
  const onCancel = (e: PointerEvent) => void down.delete(e.pointerId);
  const onClick = () => {
    clickSeenAt = performance.now();
  };
  doc.addEventListener('pointerdown', onDown, true);
  doc.addEventListener('pointerup', onUp, true);
  doc.addEventListener('pointercancel', onCancel, true);
  doc.addEventListener('click', onClick, true);
  return () => {
    doc.removeEventListener('pointerdown', onDown, true);
    doc.removeEventListener('pointerup', onUp, true);
    doc.removeEventListener('pointercancel', onCancel, true);
    doc.removeEventListener('click', onClick, true);
  };
}

/** LEAD perf (owner 2026-12-07 "graphics lag terribly"): the WebGL canvas no longer keeps every frame
 *  (preserveDrawingBuffer: false — on iOS keeping it costs a full-screen copy each frame). A screenshot for a QA / bug
 *  report therefore renders one fresh frame right before it copies the canvas, in the same task, so the copy is never black. */
let renderNow: (() => void) | null = null;
export function setCaptureRenderer(fn: () => void): void { renderNow = fn; }
export function renderForCapture(): void { try { renderNow?.(); } catch { /* a failed extra frame must never break a report */ } }
if (typeof window !== 'undefined') (window as unknown as { __tfRenderForCapture?: () => void }).__tfRenderForCapture = renderForCapture; // e2e check

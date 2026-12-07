/**
 * LEAD (G1 follow-up): one rule for every card that can pop up by itself (Q1 scene, O1 story card).
 * A card must never OPEN under the thumb while the player aims or holds a Fire button: the tap that follows would land
 * on the card (Skip / Next) instead of Fire, losing the shot and skipping the story at once. A card waits and opens
 * HOLD_GRACE_MS after release. A card that is already on screen is never hidden by this.
 */
export const HOLD_GRACE_MS = 700;

/** True while a finger aims or holds Fire (the HUD buttons carry `.on` while pressed). */
export function uiHoldsInput(state: { player: { aiming?: boolean } }, doc: Pick<Document, 'querySelector'> = document): boolean {
  return !!state.player.aiming || !!doc.querySelector('[data-btn="fire"].on, [data-btn="fire2"].on');
}

/** Per-card gate: `mayOpen(cardHidden, state)` is false while holding and for HOLD_GRACE_MS after release, for a hidden card. */
export function holdGate(now: () => number = Date.now, holds: (s: { player: { aiming?: boolean } }) => boolean = uiHoldsInput) {
  let until = 0;
  return {
    mayOpen(cardHidden: boolean, state: { player: { aiming?: boolean } }): boolean {
      if (holds(state)) until = now() + HOLD_GRACE_MS;
      return !cardHidden || now() >= until;
    },
  };
}

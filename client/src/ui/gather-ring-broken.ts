/**
 * WORLD S-8d5ca8e (LEAD idea after S-98c591f): with a broken tool in hand the gather card already says «🔧 Топор сломан», but
 * the gold progress ring over the tree / rock still looked ready to work. Now that ring turns grey and its icon becomes 🔧,
 * so the world itself tells the child "this will not work like this". In Family the by-hand fallback still gathers (slower),
 * so «держи» stays; elsewhere the word under the ring becomes «Сломано» / "Broken".
 * hud.ts rebuilds the prompt every frame and calls `markGatherRing` right after; pure string/DOM helpers, no three.
 */
export const GATHER_RING_CSS_ID = 'tf-gather-ring-broken-css';

export function gatherRingCss(): string {
  return `
.world-prompt .wp-ring.wp-broken circle { stroke: rgba(150, 150, 150, .85); }
/* the ring only draws progress (empty at 0 %), so a broken tool also gets a full grey track: visible before the first hit */
.world-prompt .wp-ring.wp-broken { border-radius: 50%; box-shadow: inset 0 0 0 3px rgba(150, 150, 150, .7), 0 0 0 1px rgba(0, 0, 0, .25); }
.world-prompt .wp-hold.wp-broken { color: #ffb4a8; }
`;
}

/** What the prompt shows for a broken tool: the 🔧 icon and, outside Family, the word instead of «hold» (null = keep). */
export function brokenRingText(family: boolean, brokenWord: string): { icon: string; hold: string | null } {
  return { icon: '🔧', hold: family ? null : brokenWord };
}

export interface Box { top: number; bottom: number; left: number; right: number }

/** S-4339a01: px to move the prompt down so it clears the card (0 when they do not overlap). */
export function overlapShift(prompt: Box, card: Box, gap = 6): number {
  const hit = prompt.left < card.right && prompt.right > card.left && prompt.top < card.bottom && prompt.bottom > card.top;
  return hit ? Math.ceil(card.bottom + gap - prompt.top) : 0;
}

/** Cards fixed at the top centre that the ring over a node can slide under (horse trust today). */
export const TOP_CARDS = ['#tf-horse-trust'];

/** Marks the world prompt after hud drew it; a no-op change when the tool is fine. */
export function markGatherRing(el: HTMLElement, broken: boolean, family: boolean, brokenWord: string): void {
  const doc = el.ownerDocument;
  if (broken && !doc.getElementById(GATHER_RING_CSS_ID)) {
    const st = doc.createElement('style');
    st.id = GATHER_RING_CSS_ID;
    st.textContent = gatherRingCss();
    doc.head.appendChild(st);
  }
  // S-4339a01: hud re-sets style.top every frame, so this shift never accumulates
  for (const sel of TOP_CARDS) {
    const card = doc.querySelector<HTMLElement>(sel);
    const cr = card?.getBoundingClientRect();
    if (!cr || !cr.height || !cr.width) continue; // hidden cards are display:none → an empty rect
    const dy = overlapShift(el.getBoundingClientRect(), cr);
    if (dy > 0) el.style.top = `${(parseFloat(el.style.top) || 0) + dy}px`;
  }
  // the marks live on the parts hud rebuilds every frame, never on the shared #worldPrompt (the talk prompt reuses it)
  if (!broken) return;
  const tx = brokenRingText(family, brokenWord);
  el.querySelector('.wp-ring')?.classList.add('wp-broken');
  const ico = el.querySelector<HTMLElement>('.wp-ico');
  if (ico) { ico.textContent = tx.icon; ico.classList.add('wp-broken'); }
  const hold = el.querySelector<HTMLElement>('.wp-hold');
  if (hold && tx.hold) { hold.textContent = tx.hold; hold.classList.add('wp-broken'); }
}

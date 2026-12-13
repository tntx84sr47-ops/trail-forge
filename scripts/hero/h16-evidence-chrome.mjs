/** Shared H16 evidence chrome strip — tf-cutscene alone does NOT hide HUD. */

export function applyEvidenceChromeInPage() {
  const STYLE_ID = 'tf-h16-evidence-chrome';
  const CSS =
    '#ui-root,#hud,#q1-layer,#thoughtLayer,#speechLayer,#presenceLayer,#tf-horse-aa,#tf-near-dock,#tf-hero-plate,#tf-pack-chip,.topbar,.minimap-wrap,.hotbar,.combat,.toast,.toast-stack,.stick-zone,.look-pad,#centerDot,#w1-landmarks,.cplate,.fx-layer,#b1CalmMarks,#zoomReset,#s1-chat-btn,#s1-chat,#s1-world,#tf-tip,#tf-horse-stable{display:none!important;visibility:hidden!important;pointer-events:none!important;}';
  let style = document.getElementById(STYLE_ID);
  if (!style) {
    style = document.createElement('style');
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }
  style.textContent = CSS;
  for (const sel of ['#ui-root', '#hud', '#q1-layer', '#thoughtLayer', '#tf-horse-aa', '#presenceLayer']) {
    const el = document.querySelector(sel);
    if (el instanceof HTMLElement) {
      el.hidden = true;
      el.style.setProperty('display', 'none', 'important');
      el.setAttribute('aria-hidden', 'true');
    }
  }
  const st = window.__tf?.state;
  if (st) {
    st.dialog = null;
    st.panel = null;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
  }
}

/** @param {{ evaluate: (fn: () => unknown) => Promise<unknown> }} page */
export async function hideEvidenceChrome(page) {
  await page.evaluate(applyEvidenceChromeInPage);
}

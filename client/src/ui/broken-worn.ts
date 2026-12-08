/** LIVEOPS S-fdae4b7: installs broken-worn-css.ts and keeps the tag's word in the current language. */
import { t } from '../i18n';
import { BROKEN_VAR, BROKEN_WORN_CSS_ID, brokenWornCss, cssWord } from './broken-worn-css';

function setWord(root: HTMLElement) {
  root.style.setProperty(BROKEN_VAR, cssWord(t('items.broken')));
}

/** Installs the style once and keeps the tag's word in the current language. Safe to call twice. */
export function installBrokenWorn(doc: Document = document): void {
  if (doc.getElementById(BROKEN_WORN_CSS_ID)) return;
  const st = doc.createElement('style');
  st.id = BROKEN_WORN_CSS_ID;
  st.textContent = brokenWornCss();
  doc.head.appendChild(st);
  const root = doc.documentElement;
  setWord(root);
  new MutationObserver(() => setWord(root)).observe(root, { attributes: true, attributeFilter: ['lang'] });
}

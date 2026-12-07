/** LEAD (owner 2026-12-07 "windows are unintuitive"): a strip that scrolls sideways shows it — the edge that hides more
 *  items fades out (craft tabs: "Buildings" was cut off with no hint that the strip scrolls). Works for any element with
 *  class `cs-tabs` or attribute `data-fade-x`. Cheap: one capture scroll listener + a re-check after each render. */
const SEL = '.cs-tabs, [data-fade-x]';

export function updateScrollFade(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>(SEL).forEach(mark);
}

function mark(el: HTMLElement): void {
  const max = el.scrollWidth - el.clientWidth;
  el.classList.toggle('fade-r', max > 4 && el.scrollLeft < max - 4);
  el.classList.toggle('fade-l', max > 4 && el.scrollLeft > 4);
}

let installed = false;
export function installScrollFade(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  document.addEventListener('scroll', (e) => {
    const t = e.target as HTMLElement | null;
    if (t && t.matches?.(SEL)) mark(t);
  }, { capture: true, passive: true });
  window.addEventListener('resize', () => updateScrollFade());
}

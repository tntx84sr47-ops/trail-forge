/**
 * LEAD S-af6846e: a toddler who cannot read gets the adults-only refusal as a shield icon only; a child keeps the text. Presentation only.
 * No DOM library in root deps, so a tiny fake document stands in.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BOOK_KEY } from '../client/src/start/profiles.ts';

class El {
  id = ''; className = ''; hidden = true; textContent = ''; innerHTML = ''; style = { cssText: '' };
  attrs: Record<string, string> = {}; kids: El[] = [];
  setAttribute(k: string, v: string) { this.attrs[k] = v; }
  appendChild(e: El) { this.kids.push(e); return e; }
  replaceChildren(...e: El[]) { this.kids = e; this.textContent = ''; }
}
const els = new Map<string, El>();

function setup(kind: 'child' | 'toddler' | 'adult') {
  els.clear();
  const store: Record<string, string> = {
    [BOOK_KEY]: JSON.stringify({ v: 1, active: 'kid-1', list: [{ id: 'kid-1', name: 'Kid', kind, app: '', lang: 'ru', createdAt: 0 }] }),
  };
  vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: () => {}, removeItem: () => {} });
  vi.stubGlobal('window', { setTimeout, clearTimeout });
  vi.stubGlobal('document', {
    body: { appendChild: (e: El) => { els.set(e.id, e); return e; } },
    createElement: () => new El(),
    getElementById: (id: string) => els.get(id) ?? null,
  });
}

describe('toddler icon-only refusal plate', () => {
  beforeEach(() => { vi.resetModules(); });

  it('a toddler sees only the shield, with the text kept for screen readers', async () => {
    setup('toddler');
    const { adultsOnlyArtToast, activeToddler } = await import('../client/src/render/gfx/adults-only-art.ts');
    expect(activeToddler()).toBe(true);
    adultsOnlyArtToast('Только для взрослых', 100);
    const toast = els.get('pn-toast')!;
    expect(toast.textContent).toBe('');
    expect(toast.kids).toHaveLength(1);
    expect(toast.kids[0]!.attrs['aria-label']).toBe('Только для взрослых');
    expect(toast.kids[0]!.innerHTML).toContain('<svg');
  });

  it('a child keeps the written message', async () => {
    setup('child');
    const { adultsOnlyArtToast, activeToddler } = await import('../client/src/render/gfx/adults-only-art.ts');
    expect(activeToddler()).toBe(false);
    adultsOnlyArtToast('Только для взрослых', 100);
    const toast = els.get('pn-toast')!;
    expect(toast.textContent).toBe('Только для взрослых');
    expect(toast.kids).toHaveLength(0);
  });
});

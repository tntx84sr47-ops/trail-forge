/**
 * G04 construction planner lab, opened with ?conlab=1[&actor=A|B][&lang=ru]. Fixture authority in localStorage
 * (construction-mock.ts), loud MOCK badge. Open two tabs (actor A and B) to see two clients share one site.
 * Never mounted by the game; no network, no autosave.
 */
import { mountConstruction } from '../construction/view.ts';
import type { Lang } from '../construction/dto.ts';
import { createConstructionMock, type Actor } from './construction-mock.ts';

export function mountConstructionLab(): void {
  document.getElementById('ui-root')?.setAttribute('hidden', '');
  document.getElementById('game-canvas')?.setAttribute('hidden', '');
  const qs = new URLSearchParams(location.search);
  let lang: Lang = qs.get('lang') === 'ru' ? 'ru' : 'en';
  const actor: Actor = qs.get('actor') === 'B' ? 'B' : 'A';
  const source = createConstructionMock(actor);
  const host = document.createElement('div');
  document.body.append(host);
  const badge = (): string => (lang === 'ru' ? `ЛАБОРАТОРИЯ · ТЕСТОВЫЕ ДАННЫЕ · игрок ${actor}` : `LAB · MOCK DATA · player ${actor}`);
  const view = mountConstruction(host, source, { lang, badge: badge(), pollMs: 2000 });
  if (qs.get('bar') === '1') {
    const bar = document.createElement('div');
    bar.id = 'cnLabBar';
    bar.style.cssText = 'position:fixed;z-index:99999;left:0;right:0;bottom:0;height:40px;display:flex;gap:6px;background:#000;border-top:1px solid #ffb36b;padding:2px 6px;overflow-x:auto';
    const btn = (label: string, f: () => void, id: string): void => {
      const b = document.createElement('button');
      b.textContent = label;
      b.id = id;
      b.style.cssText = 'min-height:36px;white-space:nowrap;background:#222;color:#fff;border:1px solid #666;border-radius:8px;padding:0 10px;font:13px system-ui';
      b.onclick = f;
      bar.append(b);
    };
    btn('RU/EN', () => { lang = lang === 'ru' ? 'en' : 'ru'; view.setLang(lang); }, 'cnlab-lang');
    btn('reset world', () => { source.reset(); void view.refresh(); }, 'cnlab-reset');
    btn('empty crate', () => { source.setStock('crate:shared', 'wood', 0); source.setStock('crate:shared', 'stone', 0); void view.refresh(); }, 'cnlab-empty');
    document.body.append(bar);
    host.style.cssText = 'position:fixed;inset:0 0 40px 0;z-index:50';
    const st = document.createElement('style');
    st.textContent = '#cnLabHost .cn{position:absolute}';
    document.head.append(st);
    host.id = 'cnLabHost';
  }
  (window as unknown as { __cnlab: unknown }).__cnlab = { source, view };
}

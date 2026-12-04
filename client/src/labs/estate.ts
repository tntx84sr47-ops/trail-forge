/**
 * G07 estate lab, opened with ?eslab=1[&lang=ru][&viewer=A|B|C|G][&n=1000][&bar=1]. Fixture authority in localStorage
 * (estate-mock.ts), loud MOCK badge. Route / Open storage / Repair only record the call in window.__eslab.calls.
 */
import { mountEstate } from '../estate/view.ts';
import type { Lang } from '../estate/dto.ts';
import { createEstateMock } from './estate-mock.ts';

export function mountEstateLab(): void {
  document.getElementById('ui-root')?.setAttribute('hidden', '');
  document.getElementById('game-canvas')?.setAttribute('hidden', '');
  const qs = new URLSearchParams(location.search);
  let lang: Lang = qs.get('lang') === 'ru' ? 'ru' : 'en';
  const source = createEstateMock({ viewer: qs.get('viewer') ?? 'A' });
  const n = Number(qs.get('n'));
  if (Number.isFinite(n) && n > 30) source.setCount(Math.min(5000, Math.floor(n)));
  const calls: { act: string; id: string }[] = [];
  const host = document.createElement('div');
  document.body.append(host);
  const badge = (): string => (lang === 'ru' ? 'ЛАБОРАТОРИЯ · ТЕСТОВЫЕ ДАННЫЕ' : 'LAB · MOCK DATA');
  const view = mountEstate(host, source, {
    lang,
    badge: badge(),
    pollMs: 4000,
    hooks: { onRoute: (p) => calls.push({ act: 'route', id: p.id }), onOpenStorage: (p) => calls.push({ act: 'open', id: p.id }), onRepair: (p) => calls.push({ act: 'repair', id: p.id }) },
  });
  if (qs.get('bar') === '1') {
    const bar = document.createElement('div');
    bar.id = 'esLabBar';
    bar.style.cssText = 'position:fixed;z-index:99999;left:0;right:0;bottom:0;height:40px;display:flex;gap:6px;background:#000;border-top:1px solid #ffb36b;padding:2px 6px;overflow-x:auto';
    const btn = (label: string, f: () => void, id: string): void => {
      const b = document.createElement('button');
      b.textContent = label;
      b.id = id;
      b.style.cssText = 'min-height:36px;white-space:nowrap;background:#222;color:#fff;border:1px solid #666;border-radius:8px;padding:0 10px;font:13px system-ui';
      b.onclick = f;
      bar.append(b);
    };
    btn('RU/EN', () => { lang = lang === 'ru' ? 'en' : 'ru'; view.setLang(lang); }, 'eslab-lang');
    for (const v of ['A', 'B', 'C', 'G']) btn(`viewer ${v}`, () => { source.setViewer(v); void view.refresh(); }, `eslab-v${v}`);
    btn('reset', () => { source.reset(); void view.refresh(); }, 'eslab-reset');
    btn('drop next reply', () => source.dropNext(), 'eslab-drop');
    document.body.append(bar);
    host.style.cssText = 'position:fixed;inset:0 0 40px 0;z-index:50';
    host.id = 'esLabHost';
    const st = document.createElement('style');
    st.textContent = '#esLabHost .es{position:absolute}';
    document.head.append(st);
  }
  (window as unknown as { __eslab: unknown }).__eslab = { source, view, calls };
}

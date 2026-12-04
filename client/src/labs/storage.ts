/**
 * G05 storage and cargo lab, opened with ?stlab=1[&lang=ru][&bar=1]. Fixture authority in localStorage (storage-mock.ts),
 * loud MOCK badge. Never mounted by the game; no network, no autosave.
 */
import { mountStorage } from '../storage/view.ts';
import type { Lang } from '../storage/dto.ts';
import { createStorageMock } from './storage-mock.ts';

export function mountStorageLab(): void {
  document.getElementById('ui-root')?.setAttribute('hidden', '');
  document.getElementById('game-canvas')?.setAttribute('hidden', '');
  const qs = new URLSearchParams(location.search);
  let lang: Lang = qs.get('lang') === 'ru' ? 'ru' : 'en';
  const source = createStorageMock();
  const host = document.createElement('div');
  document.body.append(host);
  const badge = (): string => (lang === 'ru' ? 'ЛАБОРАТОРИЯ · ТЕСТОВЫЕ ДАННЫЕ' : 'LAB · MOCK DATA');
  const view = mountStorage(host, source, { lang, badge: badge(), pollMs: 4000 });
  if (qs.get('bar') === '1') {
    const bar = document.createElement('div');
    bar.id = 'stLabBar';
    bar.style.cssText = 'position:fixed;z-index:99999;left:0;right:0;bottom:0;height:40px;display:flex;gap:6px;background:#000;border-top:1px solid #ffb36b;padding:2px 6px;overflow-x:auto';
    const btn = (label: string, f: () => void, id: string): void => {
      const b = document.createElement('button');
      b.textContent = label;
      b.id = id;
      b.style.cssText = 'min-height:36px;white-space:nowrap;background:#222;color:#fff;border:1px solid #666;border-radius:8px;padding:0 10px;font:13px system-ui';
      b.onclick = f;
      bar.append(b);
    };
    btn('RU/EN', () => { lang = lang === 'ru' ? 'en' : 'ru'; view.setLang(lang); }, 'stlab-lang');
    btn('reset world', () => { source.reset(); void view.refresh(); }, 'stlab-reset');
    btn('drop next reply', () => source.dropNext(), 'stlab-drop');
    document.body.append(bar);
    host.style.cssText = 'position:fixed;inset:0 0 40px 0;z-index:50';
    host.id = 'stLabHost';
    const st = document.createElement('style');
    st.textContent = '#stLabHost .st{position:absolute}';
    document.head.append(st);
  }
  (window as unknown as { __stlab: unknown }).__stlab = { source, view };
}

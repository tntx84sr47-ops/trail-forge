/**
 * G06 progression lab, opened with ?prlab=1[&lang=ru][&level=150][&bar=1]. Fixture authority in localStorage (progression-mock.ts),
 * loud MOCK badge. Never mounted by the game; no network.
 */
import { mountProgression } from '../progression/view.ts';
import type { Lang } from '../progression/dto.ts';
import { createProgressionMock } from './progression-mock.ts';

export function mountProgressionLab(): void {
  document.getElementById('ui-root')?.setAttribute('hidden', '');
  document.getElementById('game-canvas')?.setAttribute('hidden', '');
  const qs = new URLSearchParams(location.search);
  let lang: Lang = qs.get('lang') === 'ru' ? 'ru' : 'en';
  const lvq = Number(qs.get('level'));
  const source = createProgressionMock();
  if (Number.isFinite(lvq) && lvq >= 1) source.setLevel(lvq);
  const host = document.createElement('div');
  document.body.append(host);
  const badge = (): string => (lang === 'ru' ? 'ЛАБОРАТОРИЯ · ТЕСТОВЫЕ ДАННЫЕ' : 'LAB · MOCK DATA');
  const view = mountProgression(host, source, { lang, badge: badge(), pollMs: 4000 });
  if (qs.get('bar') === '1') {
    const bar = document.createElement('div');
    bar.id = 'prLabBar';
    bar.style.cssText = 'position:fixed;z-index:99999;left:0;right:0;bottom:0;height:40px;display:flex;gap:6px;background:#000;border-top:1px solid #ffb36b;padding:2px 6px;overflow-x:auto';
    const btn = (label: string, f: () => void, id: string): void => {
      const b = document.createElement('button');
      b.textContent = label;
      b.id = id;
      b.style.cssText = 'min-height:36px;white-space:nowrap;background:#222;color:#fff;border:1px solid #666;border-radius:8px;padding:0 10px;font:13px system-ui';
      b.onclick = f;
      bar.append(b);
    };
    btn('RU/EN', () => { lang = lang === 'ru' ? 'en' : 'ru'; view.setLang(lang); }, 'prlab-lang');
    for (const l of [5, 30, 150, 1000]) btn(`L${l}`, () => { source.setLevel(l); void view.refresh(); }, `prlab-l${l}`);
    btn('+XP spree', () => { for (let i = 0; i < 3; i++) source.addXp(1, 'wood', { ru: 'собрано дерево', en: 'gathered wood' }); void view.refresh(); }, 'prlab-xp');
    btn('reset', () => { source.reset(); void view.refresh(); }, 'prlab-reset');
    btn('drop next reply', () => source.dropNext(), 'prlab-drop');
    document.body.append(bar);
    host.style.cssText = 'position:fixed;inset:0 0 40px 0;z-index:50';
    const st = document.createElement('style');
    st.textContent = '#prLabHost .pr{position:absolute}';
    host.id = 'prLabHost';
    document.head.append(st);
  }
  (window as unknown as { __prlab: unknown }).__prlab = { source, view };
}

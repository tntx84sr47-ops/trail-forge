/**
 * G08 exchange lab, opened with ?exlab=1. Fixture data only (exchange-mock.ts), loud MOCK badge, scenario switches for
 * the states a review needs: zero depth, one-sided book, 1000+ quantities, no trades yet, stale prices, a moving price.
 * Never mounted by the game; no network, no autosave.
 */
import { mountExchange } from '../exchange/view.ts';
import type { Lang } from '../exchange/dto.ts';
import { SCENARIOS, createMockSource, type ScenarioId } from './exchange-mock.ts';

export function mountExchangeLab(): void {
  document.getElementById('ui-root')?.setAttribute('hidden', '');
  document.getElementById('game-canvas')?.setAttribute('hidden', '');
  const qs = new URLSearchParams(location.search);
  let lang: Lang = qs.get('lang') === 'ru' ? 'ru' : 'en';
  const scenario = (SCENARIOS as string[]).includes(qs.get('scenario') ?? '') ? (qs.get('scenario') as ScenarioId) : 'normal';
  const ttl = Number(qs.get('ttl')) || 20_000;
  const source = createMockSource({ scenario, now: Date.now, quoteTtlMs: ttl });
  const host = document.createElement('div');
  document.body.append(host);
  const badge = (): string => (lang === 'ru' ? 'ЛАБОРАТОРИЯ · ТЕСТОВЫЕ ДАННЫЕ' : 'LAB · MOCK DATA');
  let view = mountExchange(host, source, { lang, badge: badge(), pollMs: 4000 });

  const bar = document.createElement('div');
  bar.id = 'exLabBar';
  bar.style.cssText = 'position:fixed;z-index:99999;left:0;right:0;bottom:0;height:40px;display:flex;gap:6px;background:#000;border-top:1px solid #ffb36b;padding:2px 6px;overflow-x:auto';
  const btn = (label: string, f: () => void, id: string): void => {
    const b = document.createElement('button');
    b.textContent = label;
    b.id = id;
    b.style.cssText = 'min-height:36px;white-space:nowrap;background:#222;color:#fff;border:1px solid #666;border-radius:8px;padding:0 10px;font:13px system-ui';
    b.onclick = f;
    bar.append(b);
  };
  const remount = (): void => {
    const s = view.state();
    view.destroy();
    view = mountExchange(host, source, { lang, badge: badge(), pollMs: 4000 });
    void s;
  };
  for (const s of SCENARIOS) btn(s, () => { source.setScenario(s); remount(); }, `exlab-${s}`);
  btn('tick price', () => { const s = view.state(); source.tickPrice(s.marketId, s.itemId); }, 'exlab-tick');
  btn('RU/EN', () => { lang = lang === 'ru' ? 'en' : 'ru'; view.setLang(lang); }, 'exlab-lang');
  if (qs.get('bar') === '1') {
    host.style.cssText = 'position:fixed;inset:0 0 40px 0;z-index:50';
    const st = document.createElement('style');
    st.textContent = '#exLabHost .ex{position:absolute}';
    document.head.append(st);
    host.id = 'exLabHost';
    document.body.append(bar);
  }
  (window as unknown as { __exlab: unknown }).__exlab = { source, view: () => view };
}

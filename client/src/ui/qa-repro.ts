/**
 * QA-INBOX-1 (LIVEOPS) stage C: reproduce an owner report. Open the game with ?qa=QA-XXXX-XXXX (the link `npm run qa:pull`
 * prints): a small card shows the report (categories, note, build) and the owner's screenshot; «Go to the spot» puts the
 * hero where the owner stood, facing the same way, «Same time & weather» sets the clock and the sky from the report.
 * Solo worlds only for the jump (in a room the server owns positions). Development tool: harmless for players — without
 * ?qa= nothing is mounted.
 */
import { decodeTfReport, normalizeQaCode, type QaRecord } from '@shared/qa-inbox.ts';
import type { Game } from '@shared/index.ts';
import { getLocale } from '../i18n';

const T = {
  loading: ['Загружаю отчёт', 'Loading report'],
  missing: ['Отчёт не найден (удалён или старше 45 дней)', 'Report not found (deleted or older than 45 days)'],
  go: ['📍 На место', '📍 Go to the spot'],
  sky: ['🕒 То же время и погода', '🕒 Same time & weather'],
  pic: ['🖼 Снимок владельца', '🖼 Owner screenshot'],
  room: ['В комнате позицию задаёт сервер — открой ссылку без ?room', 'In a room the server owns positions — open the link without ?room'],
  build: ['сборка', 'build'],
  other: ['Отчёт из другой сборки', 'Report from another build'],
} as const;
const tr = (k: keyof typeof T) => T[k][getLocale() === 'ru' ? 0 : 1];
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const BTN = 'min-height:40px;padding:0 10px;border-radius:10px;border:1px solid #678;background:#232d31;color:#e8f0e0;font:600 13px system-ui;touch-action:manipulation';

/** yaw=… from the tester's text line «player: pos=… yaw=…». */
export function qaYaw(text: string): number | null {
  const m = /\byaw=(-?\d+(?:\.\d+)?)/.exec(text);
  return m ? Number(m[1]) : null;
}

/** Put the solo hero where the report was taken. Returns false when there is nothing to do. */
export function qaGoToSpot(game: Game, rec: Pick<QaRecord, 'pos' | 'text'>): boolean {
  const p = rec.pos;
  const pl = game.state.player;
  if (!p || !pl) return false;
  pl.position.x = p.x;
  pl.position.z = p.z;
  pl.position.y = Math.max(p.y, game.heightAt(p.x, p.z) + 0.05);
  const yaw = qaYaw(rec.text);
  if (yaw !== null) pl.yaw = yaw;
  return true;
}

/** Time of day and weather from the decoded TFREPORT (only values of the right type are taken). */
export function qaSameSky(game: Game, rec: Pick<QaRecord, 'tf'>): boolean {
  const st = (decodeTfReport(rec.tf)?.state ?? {}) as { timeOfDay?: unknown; weather?: unknown };
  let done = false;
  if (typeof st.timeOfDay === 'number' && st.timeOfDay >= 0 && st.timeOfDay <= 1) {
    game.state.timeOfDay = st.timeOfDay;
    done = true;
  }
  if (st.weather === 'clear' || st.weather === 'rain' || st.weather === 'storm' || st.weather === 'fog') {
    game.state.weather = st.weather;
    done = true;
  }
  return done;
}

export function installQaRepro(game: Game, info: { sha: string }, base: string, search = location.search): () => void {
  const code = normalizeQaCode(new URLSearchParams(search).get('qa'));
  if (!code) return () => {};
  const inRoom = new URLSearchParams(search).has('room');
  const card = document.createElement('div');
  card.id = 'qaRepro';
  card.style.cssText = 'position:fixed;left:50%;top:max(44px,env(safe-area-inset-top));transform:translateX(-50%);z-index:69;max-width:min(620px,92vw);padding:8px 10px;border-radius:12px;background:rgba(16,22,26,.92);border:1px solid #2f6fb0;color:#e8f0e0;font:13px system-ui;display:flex;flex-direction:column;gap:6px;pointer-events:auto';
  card.textContent = `${tr('loading')} ${code}…`;
  document.body.append(card);
  let rec: QaRecord | null = null;
  let picUrl = '';

  const render = () => {
    if (!rec) return;
    const other = rec.sha && info.sha && !info.sha.startsWith(rec.sha) && !rec.sha.startsWith(info.sha);
    card.innerHTML = `<div style="display:flex;gap:8px;align-items:baseline;flex-wrap:wrap">
        <b style="font:800 15px ui-monospace,monospace;letter-spacing:1px">🔎 ${rec.id}</b>
        <span>${esc(rec.cats.join(', ') || '-')} · ${esc(rec.lanes.join(', '))}</span>
        <span style="opacity:.7">${tr('build')} ${esc(rec.sha)}${other ? ` · <span style="color:#ffb35a">${tr('other')}</span>` : ''}</span>
        <span style="flex:1"></span><button type="button" data-qr="close" style="${BTN};min-height:32px">✕</button></div>
      ${rec.note ? `<div style="font-size:14px">«${esc(rec.note)}»</div>` : ''}
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        ${rec.pos ? `<button type="button" data-qr="go" style="${BTN}">${tr('go')}</button>` : ''}
        ${rec.tf ? `<button type="button" data-qr="sky" style="${BTN}">${tr('sky')}</button>` : ''}
        ${rec.shot ? `<button type="button" data-qr="pic" style="${BTN}">${tr('pic')}</button>` : ''}
      </div>
      <div id="qaReproMsg" style="font-size:12px;opacity:.8"></div>
      <img id="qaReproPic" alt="" hidden style="max-width:100%;max-height:52vh;border-radius:8px;border:1px solid #567">`;
  };

  void fetch(`${base}/qa/r/${code}`)
    .then(async (r) => {
      if (r.status !== 200) throw new Error(String(r.status));
      rec = (await r.json()) as QaRecord;
      render();
    })
    .catch(() => {
      card.textContent = `${code}: ${tr('missing')}`;
    });

  const onClick = (e: Event) => {
    const el = (e.target as HTMLElement).closest('[data-qr]') as HTMLElement | null;
    if (!el || !rec) return;
    e.stopPropagation();
    const msg = card.querySelector('#qaReproMsg') as HTMLElement | null;
    const what = el.dataset.qr;
    if (what === 'close') card.remove();
    else if (what === 'go') {
      if (inRoom) {
        if (msg) msg.textContent = tr('room');
      } else if (qaGoToSpot(game, rec) && msg && rec.pos) msg.textContent = `x ${rec.pos.x} · z ${rec.pos.z}`;
    } else if (what === 'sky') qaSameSky(game, rec);
    else if (what === 'pic') {
      const img = card.querySelector('#qaReproPic') as HTMLImageElement | null;
      if (!img) return;
      if (!picUrl) picUrl = `${base}/qa/r/${rec.id}/shot.jpg`;
      img.src = picUrl;
      img.hidden = !img.hidden;
    }
  };
  card.addEventListener('click', onClick);
  // The card must not steal the camera swipe or the stick: it only takes touches on itself.
  for (const ev of ['touchstart', 'pointerdown'] as const) card.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  return () => card.remove();
}

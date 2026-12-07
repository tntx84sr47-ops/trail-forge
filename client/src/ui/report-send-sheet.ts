/**
 * LIVEOPS VQ3 — "Send to the developers": the consent sheet in front of every report that leaves the phone.
 * It lists exactly what goes out and what never does, the screenshot is a visible choice, and nothing is sent until Send
 * is tapped. A child profile needs a grown-up: the parental PIN when one is set, otherwise a 1.5 s hold on Send.
 * After sending, the sheet shows the report code (the owner pastes it to an agent) and a "Take it back" button.
 * Own DOM (z 75, above the QA sheet); opened from the QA sheet (qa-tester.ts) and from Pause > Report (hud.ts).
 */
import { captureCanvasShot } from '../bug-report';
import { getLocale } from '../i18n';
import { verifyPin } from '@shared/parental.ts';
import { copyText } from '../bug-report';
import { flushOutbox, outbox, reportBase, scrubNote, sendReport, withdrawReport, type ReportPayload } from '../net/report-send.ts';

export interface SendSheetOpts {
  /** Builds the report text from the (already scrubbed) note; called once, at Send. */
  buildText: (note: string) => string;
  note?: string;
  cats?: string[];
  src: 'qa' | 'pause';
  sha: string;
  version: string;
  parental: { profile: 'child' | 'adult'; pinHash: string };
  /** Test/preview override of the server (else ?server=, the built-in one, or this host). */
  base?: string;
}

const HOLD_MS = 1500;

const L = {
  ru: {
    title: 'Отправить разработчикам',
    what: 'Что уйдёт на сервер игры:',
    items: ['этот отчёт: сборка, экран, место в мире, NPC рядом, ошибки игры', 'твоя заметка (почта и телефоны вычёркиваются)'],
    shot: 'снимок экрана игры (только игра, без камеры)',
    never: 'Не уходит никогда: имя, возраст, чат, сохранения, контакты.',
    keep: 'Хранится до 30 дней. Забрать отчёт можно в любой момент.',
    send: 'Отправить',
    cancel: 'Отмена',
    grownup: 'Нужен взрослый:',
    pin: 'PIN родителя',
    hold: 'Взрослый: удерживай «Отправить» 1,5 с',
    badPin: 'PIN не подошёл',
    sending: 'Отправляю…',
    done: 'Отчёт отправлен. Код отчёта:',
    codeHint: 'Скопируй код и вставь в чат разработчику — он откроет отчёт по коду.',
    copy: 'Скопировать код',
    copied: 'Код скопирован',
    take: 'Забрать отчёт',
    taken: 'Отчёт удалён с сервера',
    close: 'Готово',
    offline: 'Нет связи с сервером. Отчёт сохранён на телефоне и уйдёт, когда снова откроешь это окно.',
    slow: 'Слишком много отчётов подряд — подожди 10 минут.',
    refused: 'Сервер не принял отчёт.',
    waiting: (n: number) => `Ждут отправки: ${n}`,
    flushed: (n: number) => `Отправлены отложенные отчёты: ${n}`,
  },
  en: {
    title: 'Send to the developers',
    what: 'What goes to the game server:',
    items: ['this report: build, screen, place in the world, NPCs nearby, game errors', 'your note (e-mails and phone numbers are blanked)'],
    shot: 'a screenshot of the game (the game only, no camera)',
    never: 'Never sent: name, age, chat, saves, contacts.',
    keep: 'Kept for up to 30 days. You can take the report back at any time.',
    send: 'Send',
    cancel: 'Cancel',
    grownup: 'A grown-up is needed:',
    pin: 'Parent PIN',
    hold: 'Grown-up: hold Send for 1.5 s',
    badPin: 'Wrong PIN',
    sending: 'Sending…',
    done: 'Report sent. Report code:',
    codeHint: 'Copy the code and paste it in the chat with the developer — they open the report by its code.',
    copy: 'Copy code',
    copied: 'Code copied',
    take: 'Take the report back',
    taken: 'Report deleted from the server',
    close: 'Done',
    offline: 'No connection to the server. The report is kept on this phone and goes the next time you open this window.',
    slow: 'Too many reports in a row — wait 10 minutes.',
    refused: 'The server did not accept the report.',
    waiting: (n: number) => `Waiting to send: ${n}`,
    flushed: (n: number) => `Sent the waiting reports: ${n}`,
  },
};

const BTN = 'min-height:44px;padding:0 14px;border-radius:10px;border:1px solid #678;background:#232d31;color:inherit;font:700 14px system-ui;touch-action:manipulation';

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

/** Open the sheet; resolves when it closes (with the code if a report went out). */
export function openReportSend(parent: HTMLElement, o: SendSheetOpts): Promise<string | null> {
  const lang = getLocale() === 'ru' ? 'ru' : 'en';
  const T = L[lang];
  const base = o.base ?? reportBase(location, (import.meta.env.VITE_TF_SERVER as string | undefined) ?? '');
  const child = o.parental.profile === 'child';
  const needPin = child && !!o.parental.pinHash;
  const needHold = child && !needPin;
  document.getElementById('tfReportSend')?.remove();
  const ov = document.createElement('div');
  ov.id = 'tfReportSend';
  ov.style.cssText = 'position:fixed;inset:0;z-index:75;background:rgba(8,12,14,.9);color:#e8f0e0;font:14px system-ui;display:flex;align-items:center;justify-content:center;pointer-events:auto;touch-action:pan-y';
  parent.append(ov);
  let result: string | null = null;
  let done!: (v: string | null) => void;
  const closed = new Promise<string | null>((r) => (done = r));
  const close = () => {
    ov.remove();
    done(result);
  };
  const card = (html: string) =>
    (ov.innerHTML = `<div data-rs="card" style="width:min(600px,94vw);max-height:92vh;overflow:auto;background:#1b2428;border:1px solid #567;border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:8px">${html}</div>`);
  const status = (msg: string, bad = false) => {
    const el = ov.querySelector('[data-rs="status"]') as HTMLElement | null;
    if (el) {
      el.textContent = msg;
      el.style.color = bad ? '#ffb4a0' : '#bfe0a8';
    }
  };

  const consent = () => {
    const waiting = outbox().length;
    card(`<b style="font-size:16px">📨 ${T.title}</b>
      <div>${T.what}</div>
      <ul style="margin:0;padding-left:20px;line-height:1.45">${T.items.map((i) => `<li>${i}</li>`).join('')}
        <li><label style="display:inline-flex;gap:8px;align-items:center;min-height:36px"><input type="checkbox" data-rs="shot" checked style="width:22px;height:22px"> ${T.shot}</label></li></ul>
      <div style="color:#c9d6c0">${T.never}<br>${T.keep}</div>
      ${child ? `<div style="color:#f3d27a"><b>${T.grownup}</b> ${needPin ? `<input data-rs="pin" type="password" inputmode="numeric" maxlength="8" placeholder="${T.pin}" style="width:120px;min-height:36px;border-radius:8px;border:1px solid #567;background:#10171a;color:inherit;padding:0 8px;font:16px system-ui">` : T.hold}</div>` : ''}
      <div data-rs="status" style="min-height:18px;color:#bfe0a8">${waiting ? T.waiting(waiting) : ''}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" data-rs="send" style="${BTN};flex:1;background:#3a7d44;border:0;color:#fff;position:relative;overflow:hidden"><span data-rs="fill" style="position:absolute;left:0;top:0;bottom:0;width:0;background:rgba(255,255,255,.25)"></span><span style="position:relative">${T.send}</span></button>
        <button type="button" data-rs="cancel" style="${BTN}">${T.cancel}</button>
      </div>`);
    if (waiting) void flushOutbox(base).then((codes) => codes.length && status(T.flushed(codes.length)));
    const send = ov.querySelector('[data-rs="send"]') as HTMLButtonElement;
    const fill = ov.querySelector('[data-rs="fill"]') as HTMLElement;
    ov.querySelector('[data-rs="cancel"]')!.addEventListener('click', close);
    if (!needHold) {
      send.addEventListener('click', () => void go());
      return;
    }
    // A child profile with no PIN: a grown-up holds Send for 1.5 s (a quick tap by a small finger does nothing).
    let t0 = 0;
    let raf = 0;
    const stop = () => {
      t0 = 0;
      cancelAnimationFrame(raf);
      fill.style.width = '0';
    };
    const step = () => {
      if (!t0) return;
      const k = Math.min(1, (performance.now() - t0) / HOLD_MS);
      fill.style.width = `${k * 100}%`;
      if (k >= 1) {
        stop();
        void go();
      } else raf = requestAnimationFrame(step);
    };
    send.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      t0 = performance.now();
      raf = requestAnimationFrame(step);
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const) send.addEventListener(ev, stop);
  };

  let busy = false;
  const go = async () => {
    if (busy) return;
    if (needPin) {
      const pin = (ov.querySelector('[data-rs="pin"]') as HTMLInputElement).value;
      if (!verifyPin({ pinHash: o.parental.pinHash } as Parameters<typeof verifyPin>[0], pin)) return status(T.badPin, true);
    }
    busy = true;
    status(T.sending);
    const withShot = (ov.querySelector('[data-rs="shot"]') as HTMLInputElement).checked;
    const note = scrubNote((o.note ?? '').slice(0, 600));
    const cv = document.querySelector('#game-canvas') as HTMLCanvasElement | null;
    const shot = withShot && cv ? await captureCanvasShot(cv) : null;
    const p: ReportPayload = {
      text: o.buildText(note),
      note,
      cats: o.cats ?? [],
      sha: o.sha,
      ver: o.version,
      lang,
      screen: `${window.innerWidth}x${window.innerHeight}@${(window.devicePixelRatio || 1).toFixed(1)}`,
      src: o.src,
      ...(shot && shot.dataUrl.length < 250_000 ? { shot: shot.dataUrl } : {}),
    };
    const r = await sendReport(base, p);
    busy = false;
    if (!r.ok || !r.code) return status(r.reason === 'offline' || r.reason === 'server_busy' ? T.offline : r.reason === 'slow_down' ? T.slow : T.refused, true);
    result = r.code;
    sent(r.code);
  };

  const sent = (code: string) => {
    card(`<b style="font-size:16px">✅ ${T.done}</b>
      <div data-rs="code" style="font:800 28px ui-monospace,monospace;letter-spacing:2px;text-align:center;padding:8px;border-radius:10px;background:#10171a;user-select:all">${esc(code)}</div>
      <div style="color:#c9d6c0">${T.codeHint}</div>
      <div data-rs="status" style="min-height:18px"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" data-rs="copy" style="${BTN};flex:1;background:#3a7d44;border:0;color:#fff">${T.copy}</button>
        <button type="button" data-rs="take" style="${BTN}">${T.take}</button>
        <button type="button" data-rs="close" style="${BTN}">${T.close}</button>
      </div>`);
    ov.querySelector('[data-rs="copy"]')!.addEventListener('click', async () => status((await copyText(code)) ? T.copied : code));
    ov.querySelector('[data-rs="close"]')!.addEventListener('click', close);
    ov.querySelector('[data-rs="take"]')!.addEventListener('click', async () => {
      if (await withdrawReport(base, code)) {
        result = null;
        status(T.taken);
        (ov.querySelector('[data-rs="take"]') as HTMLButtonElement).disabled = true;
      } else status(T.offline, true);
    });
  };

  consent();
  return closed;
}

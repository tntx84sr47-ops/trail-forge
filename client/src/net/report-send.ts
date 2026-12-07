/**
 * LIVEOPS VQ3 — send a QA report to the game server's report inbox (server/reports/report-store.ts).
 * Nothing here runs by itself: `sendReport` is called only from the consent sheet (ui/report-send-sheet.ts) after the
 * player tapped Send. A report that cannot leave (no network, server down) waits in a small local outbox (at most
 * OUTBOX_MAX reports, no screenshots) and goes the next time the sheet is opened. No three.js here (root tests import it).
 */
import { serverUrl } from './tf-client.ts';

export const OUTBOX_MAX = 3;
export const SENT_MAX = 10;
const K_DEVICE = 'tf.report.device';
const K_OUTBOX = 'tf.report.outbox';
const K_SENT = 'tf.report.sent';

export interface ReportPayload {
  text: string;
  note: string;
  cats: string[];
  sha: string;
  ver: string;
  lang: 'ru' | 'en';
  screen: string;
  src: 'qa' | 'pause';
  shot?: string;
}
export interface SentReport {
  code: string;
  t: number;
  note: string;
}
/** One flat shape (the client tsconfig does not narrow boolean-tagged unions): code when ok, reason when not. */
export interface SendResult {
  ok: boolean;
  code?: string;
  reason?: 'offline' | 'slow_down' | 'server_busy' | 'refused';
  queued?: boolean;
}

type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const mem = new Map<string, string>();
const memKV: KV = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: (k) => void mem.delete(k) };
function store(): KV {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : memKV;
  } catch {
    return memKV;
  }
}
const readJson = <T>(k: string, d: T): T => {
  try {
    const raw = store().getItem(k);
    return raw ? (JSON.parse(raw) as T) : d;
  } catch {
    return d;
  }
};
const writeJson = (k: string, v: unknown) => {
  try {
    store().setItem(k, JSON.stringify(v));
  } catch {
    /* storage full or blocked: the report simply is not kept */
  }
};

/** HTTP base of the report inbox: the same server the game socket uses (?server= override, the built-in one, or this host). */
export function reportBase(loc: { protocol: string; host: string; search: string }, built = ''): string {
  const ws = serverUrl(loc, built);
  return ws.replace(/^ws/i, 'http').replace(/\/tf-ws\/?$/, '').replace(/\/+$/, '');
}

/** A random per-install key (20 hex): lets the server rate-limit one phone and lets this phone withdraw its reports. */
export function deviceKey(): string {
  const s = store();
  let k = s.getItem(K_DEVICE);
  if (k && /^[a-z0-9]{16,40}$/.test(k)) return k;
  const b = new Uint8Array(10);
  (globalThis.crypto ?? { getRandomValues: (a: Uint8Array) => a.map(() => Math.floor(Math.random() * 256)) }).getRandomValues(b);
  k = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  s.setItem(K_DEVICE, k);
  return k;
}

/** Mask what a child (or a tired parent) might type by mistake: e-mail addresses and phone numbers. */
export function scrubNote(s: string): string {
  return s.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]').replace(/\+?\d(?:[\s()-]{0,2}\d){6,}/g, '[number]');
}

export const outbox = (): ReportPayload[] => readJson<ReportPayload[]>(K_OUTBOX, []);
export const sentReports = (): SentReport[] => readJson<SentReport[]>(K_SENT, []);

function queue(p: ReportPayload): boolean {
  const { shot: _shot, ...light } = p; // the outbox never keeps screenshots (bounded local storage)
  const box = [...outbox(), { ...light, text: light.text.slice(0, 16_000) }].slice(-OUTBOX_MAX);
  writeJson(K_OUTBOX, box);
  return true;
}
function remember(code: string, note: string) {
  writeJson(K_SENT, [{ code, t: Date.now(), note: note.slice(0, 60) }, ...sentReports()].slice(0, SENT_MAX));
}

type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => Promise<{ status: number; json(): Promise<unknown> }>;

async function post(base: string, p: ReportPayload, f: Fetch): Promise<SendResult> {
  let res: { status: number; json(): Promise<unknown> };
  try {
    res = await f(`${base}/report`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...p, consent: true, device: deviceKey() }) });
  } catch {
    return { ok: false, reason: 'offline', queued: false };
  }
  const j = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
  if (res.status === 201 && j.code) return { ok: true, code: j.code };
  if (res.status === 429) return { ok: false, reason: j.error === 'server_busy' ? 'server_busy' : 'slow_down', queued: false };
  if (res.status >= 500 || res.status === 404) return { ok: false, reason: 'offline', queued: false };
  return { ok: false, reason: 'refused', queued: false };
}

/** Send one report (the player already consented on the sheet). Offline → kept in the outbox for later. */
export async function sendReport(base: string, p: ReportPayload, f: Fetch = fetch as unknown as Fetch): Promise<SendResult> {
  const r = await post(base, p, f);
  if (r.ok && r.code) remember(r.code, p.note);
  else if (r.reason === 'offline' || r.reason === 'server_busy') return { ...r, queued: queue(p) };
  return r;
}

/** Try the waiting reports again (called when the sheet opens). Returns the codes that went out. */
export async function flushOutbox(base: string, f: Fetch = fetch as unknown as Fetch): Promise<string[]> {
  const box = outbox();
  if (!box.length) return [];
  const left: ReportPayload[] = [];
  const codes: string[] = [];
  for (const p of box) {
    const r = await post(base, p, f);
    if (r.ok && r.code) {
      codes.push(r.code);
      remember(r.code, p.note);
    } else if (r.reason !== 'refused') left.push(p);
  }
  writeJson(K_OUTBOX, left);
  return codes;
}

/** Withdraw a report this phone sent (the server checks the device key). */
export async function withdrawReport(base: string, code: string, f: Fetch = fetch as unknown as Fetch): Promise<boolean> {
  try {
    const res = await f(`${base}/report/${encodeURIComponent(code)}`, { method: 'DELETE', headers: { 'x-tf-device': deviceKey() } });
    if (res.status !== 200 && res.status !== 404) return false;
  } catch {
    return false;
  }
  writeJson(K_SENT, sentReports().filter((s) => s.code !== code));
  return true;
}

/**
 * LIVEOPS VQ3 — QA report transport: a small, bounded report inbox (coord/QA.md "report transport with consent/auth and
 * bounded storage"). Pure and framework-free: the Cloudflare Durable Object (server/cf/worker.ts, TFReports) and the
 * Node server (server/world/node-server.ts) both call `handleReport` with their own key/value store.
 *
 * Rules (docs/liveops/REPORTS.md):
 * - consent: a report is stored only when the body says `consent: true` (the client sends it only after the player
 *   tapped Send on a screen that lists what goes out); nothing is ever sent in the background;
 * - auth: POST is open (rate limited per device and per day); a single report is read by its unguessable code
 *   (a capability: 60 random bits, Crockford base32) — the owner pastes the code to an agent; LISTING and deleting other
 *   reports need the owner token (`REPORTS_TOKEN`, a server secret, constant-time compare); a sender can withdraw its
 *   own report with its device key;
 * - bounded storage: at most MAX_REPORTS reports and MAX_TOTAL_BYTES in all, each report at most MAX_REPORT_BYTES; the
 *   oldest go first; anything older than RETENTION_DAYS is dropped on the next write or sweep;
 * - privacy: e-mail addresses are masked everywhere and phone-like digit runs in the typed note (the client also masks
 *   the note before it builds the report text); the device key is never returned by a
 *   read; no IP address is stored.
 */

/** Same shape as the hub's Store (server/world/hub.ts), so both servers reuse their adapters. */
export interface ReportKV {
  get(key: string): Promise<string | undefined>;
  put(key: string, value: string): Promise<void>;
  del?(key: string): Promise<void>;
}

export const REPORT_PROTOCOL = 1;
export const MAX_REPORTS = 200;
export const MAX_TOTAL_BYTES = 24 * 1024 * 1024;
export const MAX_TEXT = 16_000;
export const MAX_NOTE = 600;
export const MAX_SHOT = 260_000; // a data URL of a ~420 px JPEG is 15–60 KB; this leaves room, never megabytes
export const MAX_BODY = MAX_TEXT + MAX_NOTE + MAX_SHOT + 4_000;
export const MAX_REPORT_BYTES = MAX_BODY;
export const RETENTION_DAYS = 30;
export const DEVICE_BURST = 5; // per device in 10 minutes
export const DEVICE_DAY = 30; // per device in 24 h
export const GLOBAL_DAY = 400; // whole server in 24 h
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const IDX = 'rep:idx';
const key = (id: string) => `rep:${id}`;

export const CATEGORY_RE = /^[a-z0-9-]{1,24}$/;
export const DEVICE_RE = /^[a-z0-9]{16,40}$/;
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford base32: no I, L, O, U
export const REPORT_ID_RE = /^[0-9A-HJKMNP-TV-Z]{12}$/;

export interface ReportMeta {
  id: string;
  t: number;
  bytes: number;
  sha: string;
  cats: string[];
  /** Short hash of the device key (who sent it, without the key itself): groups reports of one phone. */
  dev: string;
  shot: boolean;
  src: 'qa' | 'pause';
}

export interface StoredReport extends ReportMeta {
  v: number;
  ver: string;
  lang: 'ru' | 'en';
  screen: string;
  note: string;
  text: string;
  shotDataUrl?: string;
  /** Full device key, kept only to let the sender withdraw the report; never returned by a read. */
  device: string;
}

interface Index {
  list: ReportMeta[];
  /** Send times (ms) of the last 24 h, for the global cap. */
  day: number[];
}

export interface ReportEnv {
  now: () => number;
  /** 0 ≤ x < 1; crypto-backed in production, seeded in tests. */
  rand: () => number;
  /** Owner token (server secret). Empty/undefined = listing and owner delete are off. */
  token?: string;
}

export interface ReportRequest {
  method: string;
  /** Path after the host, e.g. /report or /report/ABCD… (query string allowed). */
  path: string;
  headers: Record<string, string | undefined>;
  body?: string;
}

export interface ReportResponse {
  status: number;
  body: string;
  type: 'application/json' | 'text/plain; charset=utf-8';
}

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
/** Mask e-mail addresses everywhere (the machine-made report text keeps its numbers: dates, positions). */
export const scrubEmails = (s: string): string => s.replace(EMAIL_RE, '[email]');
/** What the player typed: mask e-mail addresses and phone-like runs of 7+ digits (spaces, dashes, brackets allowed). */
export function scrub(s: string): string {
  return scrubEmails(s).replace(/\+?\d(?:[\s()-]{0,2}\d){6,}/g, '[number]');
}

/** 12 Crockford base32 characters = 60 random bits. */
export function newReportId(rand: () => number): string {
  let s = '';
  for (let i = 0; i < 12; i++) s += ALPHABET[Math.floor(rand() * 32) & 31];
  return s;
}

/** Human form of a code: XXXX-XXXX-XXXX (what the player sees and pastes). Accepts any case, dashes, spaces, O/I/L. */
export function formatReportId(id: string): string {
  return `${id.slice(0, 4)}-${id.slice(4, 8)}-${id.slice(8, 12)}`;
}
export function parseReportId(raw: string): string | null {
  const s = raw.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return REPORT_ID_RE.test(s) ? s : null;
}

/** FNV-1a, 8 hex chars: a stable, non-reversible tag for a device key. */
export function devTag(device: string): string {
  let h = 2166136261;
  for (let i = 0; i < device.length; i++) {
    h ^= device.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Constant-time string compare (token checks). */
export function safeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');

export type Parsed = { ok: true; r: Omit<StoredReport, 'id' | 't' | 'bytes' | 'dev'> } | { ok: false; error: string };

/** Validate a POST body. Everything is clipped; the only hard refusals are no consent, a bad device key, a bad shot. */
export function parseReport(raw: unknown): Parsed {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'bad_json' };
  const b = raw as Record<string, unknown>;
  if (b.consent !== true) return { ok: false, error: 'no_consent' };
  const device = str(b.device, 64);
  if (!DEVICE_RE.test(device)) return { ok: false, error: 'bad_device' };
  const text = scrubEmails(str(b.text, MAX_TEXT));
  const note = scrub(str(b.note, MAX_NOTE));
  if (!text.trim() && !note.trim()) return { ok: false, error: 'empty' };
  let shotDataUrl: string | undefined;
  if (b.shot !== undefined && b.shot !== null && b.shot !== '') {
    if (typeof b.shot !== 'string' || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(b.shot)) return { ok: false, error: 'bad_shot' };
    if (b.shot.length > MAX_SHOT) return { ok: false, error: 'shot_too_big' };
    shotDataUrl = b.shot;
  }
  const cats = Array.isArray(b.cats) ? [...new Set(b.cats.filter((c): c is string => typeof c === 'string' && CATEGORY_RE.test(c)))].slice(0, 10) : [];
  return {
    ok: true,
    r: {
      v: REPORT_PROTOCOL,
      sha: str(b.sha, 16).replace(/[^a-zA-Z0-9]/g, '') || 'dev',
      ver: str(b.ver, 16).replace(/[^a-zA-Z0-9.-]/g, ''),
      lang: b.lang === 'ru' ? 'ru' : 'en',
      screen: str(b.screen, 24).replace(/[^0-9x@.]/g, ''),
      cats,
      note,
      text,
      shot: !!shotDataUrl,
      ...(shotDataUrl ? { shotDataUrl } : {}),
      device,
      src: b.src === 'pause' ? 'pause' : 'qa',
    },
  };
}

async function loadIndex(kv: ReportKV): Promise<Index> {
  try {
    const raw = await kv.get(IDX);
    const j = raw ? (JSON.parse(raw) as Index) : null;
    if (j && Array.isArray(j.list) && Array.isArray(j.day)) return j;
  } catch {
    /* a broken index starts over; the reports it named are orphaned and never served */
  }
  return { list: [], day: [] };
}

/** Drop expired reports and trim to the caps (oldest first). Returns the ids removed. */
export async function sweep(kv: ReportKV, now: number, idx?: Index, incoming = 0): Promise<string[]> {
  const index = idx ?? (await loadIndex(kv));
  const gone: string[] = [];
  const cut = now - RETENTION_DAYS * DAY;
  index.list.sort((a, b) => a.t - b.t);
  let total = index.list.reduce((s, m) => s + m.bytes, 0);
  while (index.list.length && (index.list[0]!.t < cut || index.list.length + (incoming ? 1 : 0) > MAX_REPORTS || total + incoming > MAX_TOTAL_BYTES)) {
    const m = index.list.shift()!;
    total -= m.bytes;
    gone.push(m.id);
    await kv.del?.(key(m.id));
  }
  index.day = index.day.filter((t) => t > now - DAY);
  if (!idx) await kv.put(IDX, JSON.stringify(index));
  return gone;
}

const json = (status: number, body: unknown): ReportResponse => ({ status, body: JSON.stringify(body), type: 'application/json' });

function bearer(h: ReportRequest['headers']): string {
  const a = h['authorization'] ?? h['Authorization'] ?? '';
  return a.startsWith('Bearer ') ? a.slice(7).trim() : '';
}
const isOwner = (req: ReportRequest, env: ReportEnv) => !!env.token && safeEqual(bearer(req.headers), env.token);

/** Plain-text rendering of one report (what an agent reads with ?format=text). */
export function reportText(r: StoredReport): string {
  return [
    `TF REPORT ${formatReportId(r.id)} · ${new Date(r.t).toISOString()} · build ${r.sha} v${r.ver} · ${r.lang} · ${r.screen} · from ${r.src} · device ${r.dev}`,
    `categories: ${r.cats.join(', ') || '-'}`,
    `note: ${r.note || '-'}`,
    `screenshot: ${r.shot ? 'yes (GET /report/<code>/shot)' : 'no'}`,
    '',
    r.text,
  ].join('\n');
}

/**
 * Route one HTTP request under /report. Paths:
 *   POST   /report                    → 201 {ok, id, code}         (consent required; rate limited)
 *   GET    /report/<code>             → 200 report JSON (no device key) | ?format=text → plain text
 *   GET    /report/<code>/shot        → 200 {shot: dataUrl}
 *   DELETE /report/<code>             → 200 (owner token, or header x-tf-device = the sender's device key)
 *   GET    /reports                   → 200 {list: meta[]} newest first (owner token)
 *   GET    /reports/health            → 200 {count, bytes, caps} (open: no content)
 */
export async function handleReport(req: ReportRequest, kv: ReportKV, env: ReportEnv): Promise<ReportResponse> {
  const url = new URL(req.path, 'http://x');
  const parts = url.pathname.split('/').filter(Boolean);
  const now = env.now();

  if (parts[0] === 'reports') {
    const index = await loadIndex(kv);
    if (parts[1] === 'health' && req.method === 'GET') {
      return json(200, { ok: true, protocol: REPORT_PROTOCOL, count: index.list.length, bytes: index.list.reduce((s, m) => s + m.bytes, 0), caps: { reports: MAX_REPORTS, bytes: MAX_TOTAL_BYTES, retentionDays: RETENTION_DAYS }, listing: !!env.token });
    }
    if (req.method !== 'GET' || parts.length > 1) return json(404, { ok: false, error: 'not_found' });
    if (!env.token) return json(403, { ok: false, error: 'listing_off' });
    if (!isOwner(req, env)) return json(401, { ok: false, error: 'auth' });
    const since = Number(url.searchParams.get('since') ?? 0) || 0;
    const list = index.list.filter((m) => m.t > since).sort((a, b) => b.t - a.t).map((m) => ({ ...m, code: formatReportId(m.id) }));
    return json(200, { ok: true, list });
  }
  if (parts[0] !== 'report') return json(404, { ok: false, error: 'not_found' });

  if (req.method === 'POST' && parts.length === 1) {
    const body = req.body ?? '';
    if (body.length > MAX_BODY) return json(413, { ok: false, error: 'too_big' });
    let raw: unknown;
    try {
      raw = JSON.parse(body);
    } catch {
      return json(400, { ok: false, error: 'bad_json' });
    }
    const p = parseReport(raw);
    if (!p.ok) return json(p.error === 'shot_too_big' ? 413 : 400, { ok: false, error: p.error });
    const index = await loadIndex(kv);
    const dev = devTag(p.r.device);
    const mine = index.list.filter((m) => m.dev === dev);
    index.day = index.day.filter((t) => t > now - DAY);
    if (mine.filter((m) => m.t > now - 10 * MIN).length >= DEVICE_BURST || mine.filter((m) => m.t > now - DAY).length >= DEVICE_DAY) return json(429, { ok: false, error: 'slow_down' });
    if (index.day.length >= GLOBAL_DAY) return json(429, { ok: false, error: 'server_busy' });
    let id = newReportId(env.rand);
    for (let i = 0; i < 4 && index.list.some((m) => m.id === id); i++) id = newReportId(env.rand);
    const stored: StoredReport = { ...p.r, id, t: now, bytes: 0, dev };
    stored.bytes = JSON.stringify(stored).length;
    await sweep(kv, now, index, stored.bytes);
    await kv.put(key(id), JSON.stringify(stored));
    index.list.push({ id, t: now, bytes: stored.bytes, sha: stored.sha, cats: stored.cats, dev, shot: stored.shot, src: stored.src });
    index.day.push(now);
    await kv.put(IDX, JSON.stringify(index));
    return json(201, { ok: true, id, code: formatReportId(id) });
  }

  const id = parts[1] ? parseReportId(decodeURIComponent(parts[1])) : null;
  if (!id || parts.length > 3) return json(404, { ok: false, error: 'not_found' });
  const raw = await kv.get(key(id));
  let r: StoredReport | null = null;
  try {
    r = raw ? (JSON.parse(raw) as StoredReport) : null;
  } catch {
    r = null;
  }
  if (!r || r.t < now - RETENTION_DAYS * DAY) return json(404, { ok: false, error: 'not_found' });

  if (req.method === 'GET') {
    if (parts[2] === 'shot') return r.shotDataUrl ? json(200, { ok: true, shot: r.shotDataUrl }) : json(404, { ok: false, error: 'no_shot' });
    if (parts.length > 2) return json(404, { ok: false, error: 'not_found' });
    if (url.searchParams.get('format') === 'text') return { status: 200, body: reportText(r), type: 'text/plain; charset=utf-8' };
    const { device: _device, shotDataUrl: _shot, ...pub } = r;
    return json(200, { ok: true, report: { ...pub, code: formatReportId(r.id) } });
  }
  if (req.method === 'DELETE' && parts.length === 2) {
    const devHeader = req.headers['x-tf-device'] ?? '';
    if (!isOwner(req, env) && !(devHeader && safeEqual(devHeader, r.device))) return json(401, { ok: false, error: 'auth' });
    await kv.del?.(key(id));
    const index = await loadIndex(kv);
    index.list = index.list.filter((m) => m.id !== id);
    await kv.put(IDX, JSON.stringify(index));
    return json(200, { ok: true, deleted: id });
  }
  return json(405, { ok: false, error: 'method' });
}

/** CORS for the browser client (the game page lives on another origin). */
export const REPORT_CORS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers': 'content-type, authorization, x-tf-device',
  'access-control-max-age': '86400',
};

/** Is this path one of ours? (both servers route on it) */
export const isReportPath = (pathname: string): boolean => pathname === '/report' || pathname.startsWith('/report/') || pathname === '/reports' || pathname.startsWith('/reports/');

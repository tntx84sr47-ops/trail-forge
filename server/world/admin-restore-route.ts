/* LIVEOPS ADMIN-NODE: the owner's world copies + restore on the self-hosted Node room server, the same contract as the
   Cloudflare worker (server/cf/worker.ts, LEAD Q9) so .github/workflows/restore-world.yml and scripts/restore-world-dry-run.mjs
   work against either server:
     GET  /admin/copies?code=<room>            → { ok, code, copies } | { ok:false, err:'no_room' }
     POST /admin/restore?code=<room>&from=<id> → RestoreResult (room-daily.ts): only while nobody is in the room
   Both need `Authorization: Bearer <ADMIN_TOKEN>`; no token configured = closed (403 bad_token, as on the worker). */
import type { RestoreResult } from './room-daily.ts';

export type AdminRestoreHub = {
  roomCopies(code: string): Promise<unknown>;
  restoreRoom(code: string, from: string): Promise<RestoreResult>;
};
export type AdminReply = { status: number; body: string };

const ROUTES = new Set(['/admin/copies', '/admin/restore']);
const json = (status: number, body: unknown): AdminReply => ({ status, body: JSON.stringify(body) });

/** Constant-time compare (same idea as the worker's sameToken). */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** null = not an admin copies/restore path (the caller goes on); otherwise the reply, once the hub answered. */
export function adminRestoreRoute(url: string, method: string, authorization: string | undefined, token: string | undefined, hub: AdminRestoreHub): Promise<AdminReply> | null {
  const u = new URL(url, 'http://local');
  if (!ROUTES.has(u.pathname)) return null;
  if (!token || !same(authorization ?? '', 'Bearer ' + token)) return Promise.resolve(json(403, { ok: false, err: 'bad_token' }));
  const code = u.searchParams.get('code') ?? '';
  if (u.pathname === '/admin/copies') {
    if (method !== 'GET') return Promise.resolve(json(405, { ok: false, err: 'method' }));
    return hub.roomCopies(code).then((r) => json(200, r));
  }
  if (method !== 'POST') return Promise.resolve(json(405, { ok: false, err: 'method' }));
  return hub.restoreRoom(code, u.searchParams.get('from') ?? '').then((r) => json(200, r));
}

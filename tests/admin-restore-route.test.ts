// LIVEOPS ADMIN-NODE: /admin/copies + /admin/restore on the Node server answer like the Cloudflare worker.
import { describe, expect, it } from 'vitest';
import { adminRestoreRoute, type AdminRestoreHub } from '../server/world/admin-restore-route.ts';
import { restoreRoom } from '../server/world/room-daily.ts';

const calls: string[] = [];
const hub: AdminRestoreHub = {
  async roomCopies(code) {
    calls.push('copies ' + code);
    return code === 'ABC123' ? { ok: true, code, copies: [{ id: 'h0', bytes: 3, at: 1 }] } : { ok: false, err: 'no_room' };
  },
  async restoreRoom(code, from) {
    calls.push(`restore ${code} ${from}`);
    return { ok: true, from: 'h0', keptAs: 'simprev:' + code + ':1' };
  },
};
const T = 'secret-token-123';
const auth = 'Bearer ' + T;

describe('adminRestoreRoute', () => {
  it('ignores other paths', () => {
    expect(adminRestoreRoute('/health', 'GET', auth, T, hub)).toBeNull();
    expect(adminRestoreRoute('/admin/vitals', 'GET', auth, T, hub)).toBeNull();
    expect(adminRestoreRoute('/admin/copiesX?code=A', 'GET', auth, T, hub)).toBeNull();
  });

  it('is closed without a configured token and with a wrong / missing one (403 bad_token, like the worker)', async () => {
    calls.length = 0;
    for (const [a, t] of [[auth, undefined], [auth, ''], [undefined, T], ['Bearer nope', T], [T, T], ['Bearer ' + T + 'x', T]] as const) {
      const r = await adminRestoreRoute('/admin/copies?code=ABC123', 'GET', a, t, hub)!;
      expect(r.status).toBe(403);
      expect(JSON.parse(r.body)).toEqual({ ok: false, err: 'bad_token' });
    }
    const r = await adminRestoreRoute('/admin/restore?code=ABC123&from=h0', 'POST', 'Bearer nope', T, hub)!;
    expect(r.status).toBe(403);
    expect(calls).toEqual([]);
  });

  it('lists copies with the right token', async () => {
    const r = await adminRestoreRoute('/admin/copies?code=ABC123', 'GET', auth, T, hub)!;
    expect(r.status).toBe(200);
    expect(JSON.parse(r.body)).toMatchObject({ ok: true, code: 'ABC123', copies: [{ id: 'h0' }] });
    expect(JSON.parse((await adminRestoreRoute('/admin/copies?code=NOPE', 'GET', auth, T, hub)!).body)).toEqual({ ok: false, err: 'no_room' });
  });

  it('restores only on POST and passes code + from', async () => {
    calls.length = 0;
    expect((await adminRestoreRoute('/admin/restore?code=ABC123&from=h0', 'GET', auth, T, hub)!).status).toBe(405);
    expect((await adminRestoreRoute('/admin/copies?code=ABC123', 'POST', auth, T, hub)!).status).toBe(405);
    expect(calls).toEqual([]);
    const r = await adminRestoreRoute('/admin/restore?code=ABC123&from=day', 'POST', auth, T, hub)!;
    expect(r.status).toBe(200);
    expect(JSON.parse(r.body).keptAs).toBe('simprev:ABC123:1');
    expect(calls).toEqual(['restore ABC123 day']);
  });

  it('a restore refusal from room-daily comes back as the workflow expects (ok:false + err, status 200)', async () => {
    const m = new Map<string, string>();
    const store = { get: async (k: string) => m.get(k), put: async (k: string, v: string) => void m.set(k, v), del: async (k: string) => void m.delete(k) };
    const realHub: AdminRestoreHub = {
      roomCopies: async () => ({ ok: true }),
      restoreRoom: (code, from) => restoreRoom(store, () => 5, code, from, { exists: true, busy: true, closeLive: () => {}, loadsCleanly: () => true }),
    };
    const r = await adminRestoreRoute('/admin/restore?code=ABC123&from=h0', 'POST', auth, T, realHub)!;
    expect(r.status).toBe(200);
    expect(JSON.parse(r.body)).toEqual({ ok: false, err: 'room_busy' });
    const bad = await adminRestoreRoute('/admin/restore?code=ABC123&from=h9', 'POST', auth, T, realHub)!;
    expect(JSON.parse(bad.body)).toEqual({ ok: false, err: 'bad_copy' });
  });
});

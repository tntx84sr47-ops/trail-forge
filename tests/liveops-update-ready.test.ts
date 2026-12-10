import { describe, expect, it, vi } from 'vitest';
import { CHECK_EVERY_MS, pageTag, updateWaiting, watchUpdateReady, UPDATE_KEY } from '../client/src/net/update-ready';
import ru from '../client/src/i18n/ru.json';
import en from '../client/src/i18n/en.json';

const H = (m: Record<string, string>) => ({ get: (k: string) => m[k.toLowerCase()] ?? null });
const fakeDoc = () => { const fns: (() => void)[] = []; return { hidden: false, addEventListener: (_: string, f: () => void) => fns.push(f), fire: () => fns.forEach((f) => f()) }; };

describe('LIVEOPS S-45da20b: update-ready line', () => {
  it('tag = ETag, else Last-Modified, else null', () => {
    expect(pageTag(H({ etag: 'W/"a"', 'last-modified': 'x' }))).toBe('W/"a"');
    expect(pageTag(H({ 'last-modified': 'x' }))).toBe('x');
    expect(pageTag(H({}))).toBeNull();
  });
  it('waiting only when both tags are known and differ', () => {
    expect(updateWaiting('"a"', '"b"')).toBe(true);
    expect(updateWaiting('"a"', '"a"')).toBe(false);
    expect(updateWaiting(null, '"b"')).toBe(false);
    expect(updateWaiting('"a"', null)).toBe(false);
  });
  it('baseline at boot, one toast per new build, at most every 30 min, silent offline', async () => {
    vi.useFakeTimers();
    let t = 0;
    let tag = '"a"';
    let fail = false;
    const toast = vi.fn();
    const doc = fakeDoc();
    const check = watchUpdateReady({ fetchHead: async () => { if (fail) throw new Error('offline'); return { ok: true, headers: H({ etag: tag }) }; }, toast, now: () => t, doc: doc as never });
    await vi.waitFor(() => expect(toast).not.toHaveBeenCalled());
    tag = '"b"';
    t += 60_000;
    doc.fire(); await Promise.resolve(); await Promise.resolve();
    expect(toast).not.toHaveBeenCalled(); // too soon
    t += CHECK_EVERY_MS;
    doc.fire();
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith(UPDATE_KEY));
    await check(true);
    expect(toast).toHaveBeenCalledTimes(1); // same build: once
    tag = '"c"';
    fail = true;
    await check(true);
    expect(toast).toHaveBeenCalledTimes(1); // offline: nothing
    fail = false;
    await check(true);
    expect(toast).toHaveBeenCalledTimes(2); // a newer build again
    vi.useRealTimers();
  });
  it('the line in RU and EN', () => {
    expect((ru as Record<string, string>)[UPDATE_KEY]).toContain('обновление');
    expect((en as Record<string, string>)[UPDATE_KEY]).toContain('update');
  });
});

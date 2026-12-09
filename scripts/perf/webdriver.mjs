// LEAD WD-7 — a minimal W3C WebDriver client (fetch only, no dependency). The same protocol drives local safaridriver (the MacBook),
// a real-device cloud hub (iPhone) or any chromedriver/geckodriver, so one runner serves every target.
export class WebDriver {
  constructor(hub, caps, headers = {}) {
    this.hub = hub.replace(/\/$/, '');
    this.caps = caps;
    this.headers = { 'content-type': 'application/json', ...headers };
    this.sid = null;
  }
  async call(method, path, body) {
    const res = await fetch(this.hub + path, { method, headers: this.headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    let j;
    try { j = JSON.parse(text); } catch { j = { value: text }; }
    if (!res.ok || (j.value && typeof j.value === 'object' && j.value.error)) throw new Error(`WebDriver ${method} ${path}: ${res.status} ${j.value?.message ?? text.slice(0, 200)}`);
    return j.value;
  }
  async start() {
    const v = await this.call('POST', '/session', { capabilities: { alwaysMatch: this.caps } });
    this.sid = v.sessionId;
    return this.sid;
  }
  go(url) { return this.call('POST', `/session/${this.sid}/url`, { url }); }
  exec(script, args = []) { return this.call('POST', `/session/${this.sid}/execute/sync`, { script, args }); }
  async stop() { if (this.sid) { try { await this.call('DELETE', `/session/${this.sid}`); } catch { /* already gone */ } this.sid = null; } }
}

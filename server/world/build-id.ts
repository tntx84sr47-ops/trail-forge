/* LIVEOPS BUILD-ID (RELEASE-CHECKLIST line 10, FIN-4 item 3): the build id SAVE-SAFE-1 (room-premigrate.ts) compares,
   taken from the server's own env instead of `process.env`. The Cloudflare worker has no `process` (no nodejs_compat), so
   `serverBuildId()` there always fell back to `sv<SAVE_VERSION>`: the "copy before a new build opens the world" fired only on
   a save-format bump, never on an ordinary deploy. deploy-server.yml now passes `--var TF_BUILD_SHA:<sha>` and the worker
   hands it to the hub (HubOpts.build). Same shape as serverBuildId(): the first 12 characters. */
const OK = /^[0-9A-Za-z._-]{1,80}$/;

/** `undefined` when the value is missing or not a plain id: the hub then keeps its old fallback (serverBuildId()). */
export function buildIdFromSha(sha: string | undefined | null): string | undefined {
  const s = (sha ?? '').trim();
  return OK.test(s) ? s.slice(0, 12) : undefined;
}

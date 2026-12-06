/* The Cloudflare worker never runs room physics (RoomSimOpts.phys / mobPhys are off there), so wrangler aliases the
   3 MB Jolt WASM module to this stub (wrangler.toml [alias]) and the worker bundle stays ~0.9 MB instead of ~5 MB.
   Node rooms (server/world/node-server.ts) load the real module. */
export default function joltUnavailable(): Promise<never> {
  return Promise.reject(new Error('jolt-physics is not bundled in the Cloudflare worker'));
}

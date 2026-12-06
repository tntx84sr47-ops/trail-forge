# Trail Frontier room protocol (wire v2)

Status: **describes the code as of 2026-12-06** (`server/world/hub.ts` `PROTOCOL = 2`). Lane: COMBAT (C-A3).
Purpose: let a second client written in any engine (the Godot pilot, WORLD W-B2; a bot; a test tool) join a room.
Read with: `server/world/hub.ts` (messages), `server/world/room-sim.ts` (snapshots and frames), `server/world/wire.ts`
(diff encoding), `shared/types.ts` `GameCommand` (commands). Reference client: `tools/wire/ref-client.mjs`.
The phone's own network client is `client/src/net/tf-client.ts` (`client/src/wire.ts` is unrelated: it wires feature
modules into the render loop).

The server is **authoritative**: it runs the shared rules (`shared/create-game.ts`) for the whole room. A client only
sends commands and draws what the server tells it. Nothing a client sends changes the world except through `cmd`.

## 1. Transport

- WebSocket, text frames, one JSON object per frame. Node server: `ws://host:3861/tf-ws` (`PORT`, `npm run server:tf2`);
  Cloudflare: the same path on the Worker host (`server/cf/`). `GET /health` returns `{ ok, protocol, commit, ... }`.
- Every message is an object with a string `t` (type). Unknown `t` is ignored. Max 8 KiB per client message,
  60 client messages per second (oversized or over-rate messages are silently dropped).
- The server may close with code `4000 "replaced"` when the same player connects again from another socket.

## 2. Handshake

The client sends `hello` first; anything else before it gets `{t:'error', k:'hello_first'}`.

```json
→ {"t":"hello","v":2,"name":"Dad","profile":"adult","char":"hero","tier":"lite","token":"<saved token or omitted>","guest":false,"app":"<appearance code, optional>"}
← {"t":"welcome","token":"9f…","playerId":"a1b2c3d4","protocol":2}
```

| field | values | notes |
|---|---|---|
| `v` | `2` | must equal `PROTOCOL`, else `{t:'error',k:'protocol',need:2}` |
| `name` | string | cleaned server side (length / filter) |
| `profile` | `adult` \| `child` | children can never enter Hardcore rooms |
| `char` | `hero` \| `jacqueline` | |
| `tier` | `full` \| `lite` | C-A2 device tier; anything but `full` counts as `lite`. A PvP room admits only `full` |
| `token` | string | from an earlier `welcome`; keeps the same `playerId` (and room seat) across reconnects |
| `guest` | bool | guest players |
| `app` | string | appearance code (`shared/appearance`), optional |

Keep `token` and `playerId`. If the player was already in a room, the server re-enters it right after `welcome`
(the room / snap sequence of §3 follows without a `joinRoom`).

## 3. Rooms

```json
→ {"t":"createRoom","name":"Family","mode":"family","pin":"1234","map":"moontrail","temp":true,"worldV":2}
→ {"t":"joinRoom","code":"ABC234"}            // code is case-insensitive
→ {"t":"leaveRoom"}
```

On a successful create or join the server sends, in this order:

1. `{t:'room', room:{code, name, mode, host, members:[{id, name, profile, char, app, guest, online, lastSeen, pose}] , ...}}`
   (also re-sent to everyone whenever the roster changes);
2. `{t:'chatHistory', list:[...]}`;
3. `{t:'snap', tick, state}` — the full world as this viewer sees it (§4);
4. to the others: `{t:'presence', id, online:true}`.

Errors (`{t:'error', k}`): `no_room`, `room_full` (4 members), `kicked`, `hardcore_adults_only`, `join_failed`
(e.g. a LITE device into a PvP room), `join_slow` (create/join attempts less than 1.5 s apart), `pin_format`,
`pin_needed` (Hardcore needs a PIN). Host-only actions (`deleteRoom` with `confirm` = the code typed back, `setPin`,
`setFilter`, `kick`, `reports`) answer `host_only` / `pin_wrong` / `confirm_needed`.

`mode` is `family` or `hardcore`; Family worlds are never deleted automatically, only by their host. `temp: true`
rooms (tests, guests) are deleted after 24 h empty.

## 4. World state: snapshot + frames

- `snap` carries `state`: the JSON world as this player sees it (players, slices, animals, npcs, caravans, drops,
  combat, builds, …; shape = `GameState` from `shared/types.ts` after the per-viewer filter in `RoomSim.viewFor`).
  v1 rooms keep animals / npcs / caravans within 50 m exact (others refresh every few frames); v2 rooms
  (`worldV: 2`) use WORLD's interest policy (`shared/world/interest`).
- `frame` (4 Hz, only when something changed) is a diff against **the previous state this client received**:

```json
← {"t":"frame","from":1234,"to":1234,"set":[["animals/3/x",12.4],["combat/mobs/0/hp",7]],"del":["drops/5"]}
```

  Apply in order: first every `del` path (delete that key), then every `set` (write the value at the path, creating
  nothing above it; the parent always exists). A path is the key list joined by `/`; array indices are decimal keys;
  the empty path `""` means "replace the whole state". `from`/`to` are the server tick (informational).
  If a frame is lost (should not happen on one WebSocket), re-join to get a fresh `snap`.
- Numbers are rounded on the wire: 2 decimals everywhere, 0.1 for `x/y/z/yaw` of animals, npcs and caravans;
  the combat section (`combatWire`) keeps only what clients draw (positions 0.1, bars whole points; no RNG, timers,
  aim, tactic memory). **Interpolate** positions between frames; do not expect exact values.

Minimal apply (JavaScript, same as `server/world/wire.ts` `applyWire`):

```js
function applyFrame(state, f) {
  const walk = (p) => { const k = p.split('/'); let n = state; for (let i = 0; i < k.length - 1; i++) n = n[k[i]]; return [n, k[k.length - 1]]; };
  for (const p of f.del) { const [n, k] = walk(p); delete n[k]; }   // arrays: the server sends the shorter array via `set` too
  for (const [p, v] of f.set) { if (p === '') { state = v; continue; } const [n, k] = walk(p); n[k] = v; }
  return state;
}
```

## 5. Poses (fast player positions)

`{t:'poses', list:[{i, x, y, z, yaw, anim, mounted}]}` at 10 Hz for every room member (2 decimals). Use these for
other players' avatars (smoother than frames); `i` is the `playerId`.

## 6. Commands

```json
→ {"t":"cmd","seq":7,"c":{"type":"jump"}}
← {"t":"ack","seq":7}                    // or
← {"t":"reject","seq":7,"reason":"denied"}
```

`c` is one `GameCommand` from `shared/types.ts` (`move`, `look`, `jump`, `crouch`, `action`, …;
the same objects the phone client sends to `createGame().command`). The server runs it for the sender's character.
Save / load / new-game commands are refused (`denied`); a command the rules refuse answers `rejected`.
`seq` is optional; without it no `ack` is sent. The effect arrives with the next `frame` / `poses` / `ev`.

## 7. Events, chat, presence

- `{t:'ev', list:[GameEvent…]}` — rule events (toasts, sounds, hits, boss lines, quest steps). World events go to the
  whole room; per-player events (`pid` set) only to that player. RU/EN text is resolved on the client from `key`.
- Chat: `→ {t:'chat', ch:'all'|'family'|'whisper', to?, text}` → `← {t:'chat', msg:{n, at, ch, from, to?, text, masked?}}`
  (filtered unless the host turned the filter off; too fast → `chat_slow`).
  Kids' quick phrases: `→ {t:'say', key}` → `← {t:'said', id, key}`.
- `{t:'presence', id, online, left?}` when someone connects, drops or leaves.
- `→ {t:'ping'}` → `← {t:'pong', at}` (server ms clock).
- Others: `claimCompanion`, `setAppearance {app}`, `report`, `reports`, `kicked`, `roomDeleted`, `companionClaimed`
  — see `server/world/hub.ts` `handle()`.

## 8. Rates and limits

| stream | rate | source |
|---|---|---|
| simulation | every pump (~50 ms) | `Hub.pump` → `RoomSim.advance` |
| `frame` | 4 Hz (`FRAME_MS = 250`) | per viewer, only if non-empty |
| `poses` | 10 Hz (`POSE_MS = 100`) | per room |
| save | 10 s | room world + meta to the store |
| members | 4 per room | `MAX_MEMBERS` |

## 9. Versioning

- `PROTOCOL` (now 2) changes only when an old client would misread the stream. A mismatched `hello` is refused with
  `{t:'error',k:'protocol',need:N}`; show "please update".
- Adding fields to `state`, new message types and new event kinds is **not** a protocol change: clients must ignore
  unknown keys and unknown `t`.
- `/health` reports `protocol` so a client can check before connecting.

## 10. Reference client

`tools/wire/ref-client.mjs` — plain Node (only `ws`), no game code imported: hello → create or join a room → keep the
snapshot up to date from frames → send one `jump` and wait for its `ack` → print a summary.

```bash
npm run server:tf2                                   # terminal 1 (port 3861)
node tools/wire/ref-client.mjs                       # creates a temp room, prints its code
node tools/wire/ref-client.mjs --code ABC234         # a second client joins the same room
```

`tests/c-a3-ref-client.test.ts` starts the real `Hub` behind a real WebSocket server on a random port and runs two
reference clients into one room.

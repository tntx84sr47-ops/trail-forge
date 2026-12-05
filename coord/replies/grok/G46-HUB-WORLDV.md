# G46 candidate for Lead (L14): hub honors createRoom.worldV

## Why

Client G35 already sends `createRoom {worldV: 2}` from the adult "Big world v2" choice and stores `NET_WORLD_KEY.worldV` from `roomView.worldV`. COMBAT RoomSim already accepts `opts.worldV`. **Hub still drops the field**, so every online room stays v1.

## Exact hooks (`server/world/hub.ts`, docs/requests.md T-36 W7)

1. Import `roomWorldV`, `snapshotWorldV` from `../../shared/migrate/world-version.ts`.
2. `Room` interface: `worldV?: 1 | 2`.
3. `createRoom`: add `worldV: roomWorldV(m.worldV)` to the room record.
4. `sim()`: `new RoomSim({ …, worldV: r.worldV ?? snapshotWorldV(saved) })` so a restarted v2 room does not load as v1.
5. `roomView()`: `worldV: r.worldV ?? 1`.

Old rooms without the field stay v1. Meta JSON already persists whole `rooms`, so `worldV` survives restart once set.

## Verify after Lead applies

```
npx playwright test tests/e2e/g46-v2-room-real-hub.spec.ts
```

Expect: default create → worldV 1; Big world v2 create → host+guest worldV 2; both stay on their version after Continue.

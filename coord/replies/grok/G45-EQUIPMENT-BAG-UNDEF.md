# G45 candidate for Lead: guest frame loop dies on `state.equipment.bag`

## Root cause (proven)

`tests/e2e/g45-s1-remote-rig.spec.ts` on main with local `server/dist/tf2.mjs`:

1. Two-client join works (code, mutual members, appearance codes, poses both ways, restart keeps 2 members).
2. Host always sees the guest remote rig. Guest often never does.
3. **Not SwiftShader fps.** Guest empty rAF ~60 fps; host game loop ~3–5 fps. Guest `frame()` dies.
4. Uncaught exception on the guest as soon as OnlineSim is active:
   `TypeError: Cannot read properties of undefined (reading 'bag')`
   Stack (tick path): `tickScoped` → `playerTick` → `OnlineSim.tick` → `frame`
   at `state.equipment.bag === 'ranger_bag'` in `shared/create-game.ts` (~line 1428).
5. A second site throws from the HUD weight bar: `playerLoad` in `shared/weight.ts:63` (`state.equipment.bag`), called from `client/src/ui/panels/items-weight.ts`.

When `equipment` is missing on a freshly linked joiner slice, the first OnlineSim `playerTick` kills `requestAnimationFrame(frame)`. Poses keep arriving over the socket, so `poseOf` stays non-null, but `remotePlayers.sync` never runs again → no visible remote rig. That is the s1-start "B never gets remote rig" failure.

## Patches

### Lead (hot file) — required
`shared/create-game.ts`: `state.equipment.bag` → `state.equipment?.bag` (see `G45-EQUIPMENT-BAG-UNDEF.diff`).

Verified locally with only this change: both "remotePlayers snapshot sees …" PASS, diagnosis "two-client join AND remote rigs both visible", then reverted (hot file).

### Grok (shipped) — HUD path
Shipped in Grok commit.
`shared/weight.ts`: same optional chain in `playerLoad` (shared file, 1 line, said in the commit). Stops the weight bar from throwing on the joiner while `equipment` is still undefined.

Optional belt: when applying a player slice, `state.equipment ??= { head:null, chest:null, legs:null, hands:null, feet:null, bag:null }`.

## Verify after Lead applies create-game

```
npx playwright test tests/e2e/g45-s1-remote-rig.spec.ts
npx playwright test tests/e2e/s1-start.spec.ts
```

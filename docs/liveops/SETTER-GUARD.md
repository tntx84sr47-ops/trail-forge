# SETTER-GUARD — a test must put module switches back (LIVEOPS, 2026-12-13)

Vitest isolates test **files**, not tests. A test that flips a module-level switch — `setEarthworksFeature(true)`,
`setSpawnProvider(fn)`, `animalLod.on = false` — and does not put it back leaks the switch into the tests that run after it
in the same file. The nightly run shuffles test order (`--sequence.shuffle`), so such a leak shows up as a random red on
some nights only (the two order bugs fixed in #1453).

`npm run check:setters` (`scripts/check-setter-reset.mjs`, TypeScript compiler API, ~1 s; also a step of `npm run check:fast`
and the vitest file `tests/liveops-setter-reset-guard.test.ts`, so CI and the nightly run it):

1. **Global setters**: every exported `function set[A-Z]…` in `shared/`, `server/`, `client/src/` whose body assigns a top-level
   `let` of its file, bumps one with `++/--`, or writes a field of a top-level object (`cfg.on = v`). A setter that writes
   only through its parameter (`setTier(state, …)`) changes the game state, not the module, and is not one. Today: 25.
2. **In every `tests/**/*.test.ts`** a call of such a setter, or an assignment / `delete` on a field of an imported binding
   (`RoomSim.compactCombat = …`), **inside a test body** is
   - fine when the file resets the same switch in `beforeEach`/`afterEach` (any `describe`), when it sits in a `try` whose
     `finally` resets it, or right before such a `try`; top level, `describe` bodies and `beforeAll` set it for the whole
     file and are fine too; `arr.length = 0` is a clear, not a change;
   - **manual** when the same test sets it again as a plain statement of its body later (a hand-written restore): safe while
     green, leaks after a failed assertion. Reported; the 5 files that do this today are in `KNOWN_MANUAL` of the test, and a
     new one fails (use a hook);
   - a **leak** otherwise — the guard fails with `file:line switch`.

## How to fix a report
```ts
afterEach(() => setEarthworksFeature(false)); // or beforeEach, next to the imports
// or, inside the one test:
setX(true);
try { /* … */ } finally { setX(false); }
```

## What it does not see
- a switch set at **import time** by another module (the #1453 spawn-provider case: `create-game.ts` installs the world-2
  provider when imported) — only a `beforeEach` in the test protects from that;
- module state changed through a function not named `set…` (e.g. `registerX()`, `Map.set` on an exported map), and
  `vi.stubGlobal` / `localStorage` (vitest's `unstubGlobals` covers the first);
- module-level `let` clocks/counters in the test file itself (the #1453 `lead-save-safe-1` case).

Proof: `tests/liveops-setter-reset-guard.test.ts` plants a module and test files with each pattern (leak, hook, finally,
set-before-try, beforeAll, manual, a restore hidden in an `if`, a field write, `it.each`); removing the restore line 92 of
`world-w15-earthworks-rules.test.ts` makes the repo scan report a leak at line 71.

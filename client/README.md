# Trail Frontier — client (G1–G6)

Vite + three.js client for the new free-world game. Does **not** patch legacy `index.html`.
Game rules / saves / CI live in `shared/`, `data/`, `tests/`, `.github/` (Claude). This package uses `src/mock-game.ts` until those land.

## Run

```bash
cd client
npm install
npm run dev       # :4851
npm run build
npm run preview
npm test          # smoke against TF_URL
```

## Stages in this package

| Stage | Status |
|---|---|
| G1 Scene / character / movement / camera / touch | Done (procedural Quaternius stand-ins + limp cast) |
| G2 Hotbar / tools / aim-capture / craft | Done via mock |
| G3 Terrain / water / flora / day-night / weather | Done (instanced, quality tiers) |
| G4 Build ghosts / ward / materials | Done via mock |
| G5 Animals / horse / NPCs | Done (procedural fauna) |
| G6 Menus / family / quality / RU·EN / responsive | Done |

## Controls

Phone: stick, look pad, Jump/Action/Aim/Sprint/Crouch/View/Mount/Bag/Craft/Build.  
Desktop: WASD, mouse, 1–6, Shift, C, V, Space, F aim+fire, R mount, Tab bag, B build, Esc pause.

# Trail Frontier — client (G1)

New-generation Wild Trail **client only**: graphics, camera, input, UI.
Game rules / saves / tests live in `shared/`, `data/`, `tests/`, `.github/` (Claude) — do not edit those from this package.

## Run

```bash
cd client
npm install
npm run dev      # http://0.0.0.0:4851
npm run build
npm run preview
```

## G1 acceptance

- Landscape 1600×1600 from `game.heightAt`
- Dynamic sun, fog, shadows
- Jacqueline (cast + limp) and Adam (smaller)
- Third / first person camera with boom collision
- Touch stick + look pad + ≥56px buttons; WASD/mouse on desktop
- Walk camp → lake → camp without getting stuck

## Structure

See repo brief: `src/render`, `world`, `actors`, `ui`, `input`, `i18n`, `public/assets`.

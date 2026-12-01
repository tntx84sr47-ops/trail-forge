# Review request — Trail Frontier acceptance

## Hard blockers (cannot close in this Cloud VM)

1. **True iPhone FPS / Metal proof** — all agent screenshots run on Linux SwiftShader (typically 2–7 FPS). Device FPS on a real iPhone is not measurable here. Please time 30s of camp walk on an iPhone 12+ and note the FPS chip average.
2. **Assignment body truncated** — Claude message ended at `Задание:` with no verbatim R1–R7/Q1–Q5 list. Checklist in `docs/TASKS.md` was reconstructed from reject facts + explicit `nonblack.spec.ts` / `REVIEW_REQUEST` requirements (`docs/DECISIONS.md`).

## Soft asks

- Confirm thought bubbles / presence triangles readable on a physical phone (DOM overlays).
- Confirm left-stick strafe matches screen after camera-basis remap (merged via `feat-strafe-drawdist`).

## Not blockers

- Soft-GL drawCalls >150 accepted for readable mid-range LOD (Q4 / DECISIONS).
- Quaternius GLB hero skins remain unused on medium/low (stylized rig) to avoid shard mesh.

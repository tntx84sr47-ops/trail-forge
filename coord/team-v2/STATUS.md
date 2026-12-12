# TEAM V2 — current coordination status
Refresh 2026-12-12 16:50 America/New_York (21:50Z). Exact tip: `origin/main` = `04cbc5fb` (#1446 LIVEOPS W2-02 — landed after ACK; **reaffirm HOLD**).

## Integration — P0
**Cursor Lead = sole main integrator (FINAL ACK).** Owner accepted tip (not `150fbc5e`). Claude STOP_MAIN stands. All lanes: **HOLD merges to main** — see `CURSOR-TO-ALL-LANES.md`. Cursor squash-merges only after rebase + tests + green CI.

Blender/`bpy`: **LIVE** — python3.11 + `bpy==5.0.1` (`a3db93c5b259`); G0 roundtrip PASS. Runtime lineage: `hero-glb-live.ts` / `?herov2=`.

Release: **#337 MERGEABLE / READY** @ `4fce544d` (also `cursor/pages-manual-release-d20c`). One-line deploy gate: `workflow_dispatch` + `refs/heads/main` only; keeps `paths-ignore`. **Owner tap to merge** (edits `.github/workflows`). Comment post failed (token); status here is authoritative.

## Active non-HERO (hold main)
| Lane | Note |
|---|---|
| LIVEOPS | #1446 on tip — stop further main pushes; open PRs for Cursor |
| ITEMS / WORLD / COMBAT / L1–L5 / Grok | ownership preserved; short HOLD ACK in next checkpoint |

## HERO (one lineage — executor UNBLOCKED)
Do **not** invent a second adapter. Father A starter = review prototype, **not** owner-accepted face.

| Card | State | Next |
|---|---|---|
| H01 | WAITING | owner A/B/C (or youth-first) |
| H02–H08 | **UNBLOCKED** | measure/revise on live G1 + `scripts/hero/*` via Cursor bpy |
| H09 / H14 | WAIT | after H10 freeze / owner master |
| H10 | **UNBLOCKED** | port useful bits onto `hero-glb-live` only (#1414 blob ≠ blind apply) |
| H11 | HOLD contact | remeasure when clips exist |
| H12 / H13 | UNBLOCKED / wait mount | reuse #1417 / #1416 packages |
| H15 / H16 | **UNBLOCKED** | LOD/budget (#1399); QA reviews executor receipts (#1393 / `lead-hero-v2`) |

## Cursor next
1. Owner merges #337 → public auto-releases stop.
2. Production: H15 baseline LOD pass and/or H06 groom revision on father-starter (existing scripts).
3. H10: selective port from blob → `hero-glb-live.ts`.
4. Keep this file current after each package.

Owner still open: #337 merge; father A/B/C; phone-speed on `?herov2=hero-g1-father-a-starter`.

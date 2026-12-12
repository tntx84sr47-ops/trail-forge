# TEAM V2 — current coordination status
Refresh 2026-12-12 16:45 America/New_York (21:45Z). Exact tip: `origin/main` = `671f161388938a5301a7bdb8df324763f3dbfbd6` (#1445).

## Integration — P0
**Cursor Lead = sole main integrator (FINAL ACK).** Owner accepted current tip (not `150fbc5e`). Claude STOP_MAIN stands. All other lanes: **HOLD further merges to main**; keep work on owned branches / draft PRs. Cursor squash-merges only after rebase + lane tests + green CI.

Verified on tip: `check:fast` OK; `lead-hero-v2` 6/6; CI Tests/Pages/Cloudflare success. HERO assets/runtime unchanged vs handoff. bpy Blender **not yet** installed (in progress).

Release: **#337 OPEN** — Pages still auto-deploys on every code push to main. Cursor rebasing/preparing; **owner tap required** before merge (edits `.github/workflows`). Until then: prefer coord/doc-only pushes or accept public Pages churn.

## Active non-HERO (hold main)
| Lane | Note |
|---|---|
| ITEMS | #1445 tip; hold further main merges |
| LIVEOPS | hold; rebase any held branch on `671f1613` then open PR for Cursor |
| WORLD / COMBAT / L1–L5 / Grok | ownership preserved; short ACK of hold only |

## HERO (one lineage)
Runtime stay: `client/src/actors/hero-glb-live.ts` (opt-in `?herov2=`). Do **not** invent a second adapter. Adult father A starter = review prototype, **not** owner-accepted face.

| Card | State | Next |
|---|---|---|
| H01 | WAITING | owner A/B/C (or youth-first) decision |
| H02–H08 | WAITING / BLOCKED→resume when bpy executor live | fitted master only |
| H09 / H14 | WAIT | after master + motion hooks |
| H10 | WAITING | port useful bits onto `hero-glb-live`; no blind blob apply |
| H11 | HOLD | viewer distortion/contact |
| H12 / H13 | READY (existing PRs) | wait rig/motion hook; no parallel system |
| H15 / H16 | READY to resume | measure adult export baseline now (#1399 / #1393) |

## Cursor next (this session)
1. Prepare #337 (rebase + READY TO MERGE comment).
2. Install Python 3.11 + `bpy==5.0.1` via `scripts/hero/setup-blender.sh`.
3. Keep STATUS.md current after each production package.

Owner decisions still open: #337 merge; father A/B/C; phone-speed on `?herov2=hero-g1-father-a-starter`.
Suggestions: one lead, one master, one real result per cycle — no parallel HERO runtimes.

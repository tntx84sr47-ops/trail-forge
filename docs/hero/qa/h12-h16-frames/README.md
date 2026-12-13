# H16 / H12 evidence (father-a starter)

Lead-maintained contact evidence for one-character H12/H16. **Not** an independent PASS.

## Gates
- framing: PASS
- contact_wrap: HOLD (independent review asked)
- device: UNKNOWN
- error toast: FIXED (`setPointerCapture` InvalidStateError)

## Locks
See `H16-PRODUCTION-LOCKS.json` and unit tests `tests/h16-*.test.ts`.

Do not retune past:
- carry adduct ±139
- riderLift 1.90
- BACK_FRAC 0.025
- rein clamp 0.40

## Key receipts
- `contact-rollup.json` — live metrics
- `BATCH-SESSION-20261213.json` — this long batch
- `ERROR-TOAST-FIX-20261213.json` — toast root cause
- `LIVE-TOAST-PASS-20261213.json` — live computerUse toast PASS reaffirm
- `H16-INDEPENDENT-REVIEW-ASK.md` — ask for independent judge
- `mount-hold-end-shots-receipt.json` — LoopOnce hold-end shots
- `TIP-RESIDUAL-PLATEAU-ACK.json` — gather/craft tip plateau
- `CARRY-NEST-PLATEAU-ACK.json` — carry LA82/SPINE12 nest under ±139
- `MOUNT-ARM-POSE-PLATEAU-ACK.json` — mount HAND/LOWERARM/UPPERARM free pose
- `MOUNT-FOOT-POSE-PLATEAU-ACK.json` — FOOT_X/Y free tuck; seatProbe unchanged
- `LEGACY-TACK-GEOMETRY-PLATEAU-ACK.json` — stop further saddle box chase
- `REIN-SHORT-ARC-SEGS-20261213.json` — rein tube **segs 3** / 6 meshes (8 was bead-like)
- `mount-rein-close-segs3.png` — withers rein-close evidence
- `CONTACT-HOLD-FOR-INDEPENDENT-REVIEW.json` — formal contact HOLD packet (tip `196f76e7b`)
- `TIP-CONTACT-HOLD-ROLLUP-196f76e7b.json` — tip-synced gates + metrics + no-chase locks
- `GATES-INDEX-20261213.json` — gate → evidence index for independent review
- `EVIDENCE-MANIFEST-CONTACT-HOLD.json` — single-entry packet list for independent judge
- `LOCKS-DRIFT-CHECK-20261213.json` — source vs H16-PRODUCTION-LOCKS frozen values
- `CHECK-FAST-OK-20261213.json` — check:fast / root-three guard OK

## Measure scripts
```bash
# Vite must be on :4851
node scripts/hero/h12-h16-gather-close.mjs
node scripts/hero/h12-h16-craft-station.mjs
node scripts/hero/h12-h16-carry-contact.mjs
node scripts/hero/h12-h16-mount-onhorse.mjs
node scripts/hero/h12-h16-mount-holdend-shots.mjs
```

## W01
Florentia GIS stays on `cursor/w01-hist-geo-gis-d20c` only. R40 HOLD. No GPS on main.

## Chrome strip for evidence (2026-12-13)

`tf-cutscene` alone does **not** hide HUD. Hold-end / review shots must force-hide `#ui-root` (see `scripts/hero/h12-h16-mount-holdend-shots.mjs`). Quest scenes are cleared so `q1-scene` / Skip-all never reopens mid-shot.

UI-clean multi-angle set: `mount-holdend-*-uiclean.png` + `mount-live-lift190-{side,reins}.png`.

## Legacy tack for seat review

H16 measure URLs use `?tack=0` so the procedural legacy saddle/blanket stay visible for clearSaddle judgment. Default runtime still uses horse-tack art binding.

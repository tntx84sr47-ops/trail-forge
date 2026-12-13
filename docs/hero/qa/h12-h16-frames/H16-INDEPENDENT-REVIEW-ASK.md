# H16 independent review ask

## Refresh 2026-12-13T11:43:20.757641Z — tip `5fa499465`

Please judge **visual contact** from UI-clean / `?tack=0` hold-end frames at tip `5fa499465`:

- `mount-holdend-*-uiclean.png` + `mount-holdend-*-tack0.png`
- Metrics (do not override visual): clearSaddleM **0.198**, withers **0.282**, reinMeshes **12**
- Locks frozen: riderLift 1.90 · THIGH_X62/Y66 · CALF_X-40 · ±139 adduct · REIN clamp/radius/color
- Free shipped: HAND_X **-10**, HAND_Y ±20, FOOT tuck, CALF_Y 30, REIN_TUBE_SAG 0.16, legacy-tack geometry plateau ACK
- Gates: framing **PASS** · contact **HOLD** · toast **FIXED** · device **UNKNOWN**
- Craft/gather/carry remasure held (0.075 / 0.076 / 0.112·0.238)

Public Pages **not** requested.

## Refresh 2026-12-13T11:51:54.224939Z — tip `5fa499465`

Carry nest LA **82** / SPINE **12** → torso **0.106** (under ±139). Mount HAND_X -10 / LOWERARM -42 / FOOT_Y 18. clearSaddle **0.198** / withers **0.284**.

Gates unchanged: framing PASS · contact HOLD · toast FIXED · device UNKNOWN · legacy-tack geometry plateau ACK.

Evidence: `mount-holdend-*-uiclean` / `*-tack0` · `carry-*-956x440`. H16 tests **15/15**. No Pages.

## Refresh 2026-12-13T12:03:59.434109Z — tip `836913e30`

Rein short-arc fix: segs **3** / meshes **6** (8 segs were bead-like at REIN_RADIUS 0.07 over ~0.28m). Evidence refreshed `mount-holdend-*-uiclean` / `*-tack0`.

Metrics held: clearSaddle **0.198** · withers **0.284** · carry **0.106/0.245** · gather **0.076** · craft **0.075**.

Gates: framing PASS · contact HOLD · toast FIXED · device UNKNOWN. Plateaus ACKed. No Pages.

## Refresh 2026-12-13T12:13:20.517526Z — tip `1de125c47`

Rein-close evidence: `mount-rein-close-segs3.png` / `mount-rein-front-segs3.png` (SEGS 3, meshes 6). Hold-end multiangle current. Foot/arm/nest/tack/tip plateaus ACKed.

Judge **visual contact wrap** under frozen THIGH/CALF locks. Framing PASS · toast FIXED · rein short-arc PASS. No Pages.

## Refresh 2026-12-13T12:25:40.681451Z — tip `19a701b7d`

Rein `toneMapped: false` for leather consistency under tonemap (color lock untouched). SEGS 3 / meshes 6. Hold-end evidence refreshed.

Gates: framing PASS · contact HOLD · toast FIXED · opaque PASS · rein short-arc PASS · check:fast OK.

Metrics held: clearSaddle **0.198** · withers **0.284** · carry **0.106/0.245** · gather **0.076** · craft **0.075**.

Formal packet: `CONTACT-HOLD-FOR-INDEPENDENT-REVIEW.json`. No Pages.

## Refresh 2026-12-13T12:37:49Z — tip `d3bac3aff`

Tip rollup + gates index ready for independent contact judge:

- Formal: `CONTACT-HOLD-FOR-INDEPENDENT-REVIEW.json` · `TIP-CONTACT-HOLD-ROLLUP-196f76e7b.json` · `GATES-INDEX-20261213.json`
- Evidence: `h16-tip-holdend-side/reins` · `h16-tip-seat-tack0` · `h16-rein-close-segs3` · `h16-tip-carry-side`
- Metrics held: clearSaddle **0.198** · withers **0.284** · carry **0.103/0.247** · gather **0.076** · craft **0.075**
- Rein: SEGS **3** / meshes **6** · `toneMapped: false` · short-arc PASS
- Locks frozen (do not retune): riderLift 1.90 · ±139 · THIGH_X62/Y66 · CALF_X-40 · REIN clamp/radius/color/withers · BACK/SHOULDER/LEGS
- Plateaus ACKed: carry nest · mount arm · mount foot · tip residual · legacy tack geometry
- Gates: framing **PASS** · contact **HOLD** · toast **FIXED** · opaque **PASS** · rein short-arc **PASS** · H16 **16/16** · check:fast OK
- W01 R40 HOLD on hist-geo only (residual ba–bd+). I02 off main. **No Pages.**

Judge **visual thigh/barrel wrap** only; do not chase free-pose scalars past plateaus.


## Refresh 2026-12-13T12:40:30Z — tip `6bc7be5e7`

Locks drift check **NO_DRIFT** (15/15 frozen scalars match sources). H16 vitest **16/16**, check:fast OK.

Gates unchanged: framing PASS · contact **HOLD** · toast FIXED · opaque PASS · rein short-arc PASS.

Metrics held: clearSaddle **0.198** · withers **0.284** · carry **0.103/0.247** · gather **0.076** · craft **0.075**.

Index: `GATES-INDEX-20261213.json` · `LOCKS-DRIFT-CHECK-20261213.json`. W01 R40 HOLD (hist-geo). I02 off main. **No Pages.**

## Refresh 2026-12-13T12:52:00Z — tip `5fa499465`

Live computerUse reaffirm under CONTACT_HOLD:

- Toast **FIXED** — `LIVE-TOAST-PASS-20261213.json` · `live-toast-pass-tack0-hud.png` · `live-gameplay-after-clicks-no-toast.png`
- Seat visual **PASS** — clear air under hips · `live-mounted-seat-side.png` · `live-mounted-seat-rear.png` · `live-seat-tack0-side-seek-end.png`
- Locks **NO_DRIFT** 15/15 · opaque PASS · rein short-arc PASS · H16 **16/16**
- Metrics held: clearSaddle **0.198** · withers **0.284** · carry **0.103/0.247** · gather **0.076** · craft **0.075**
- W01 residual **f–z** + **aa–az** + **ba–zz** + **ca–df** on hist-geo. I02 off main. **No Pages.**

Still judge **visual thigh/barrel wrap** only; contact remains **HOLD**.

## Refresh 2026-12-13T15:48:40Z — tip `ddf101c36`

Post-#1479–#1483 tip sync (ITEMS owner brief + LIVEOPS NPC-TRIS — **not** mount pose).

- Toast **FIXED** · seat visual **PASS** · locks **NO_DRIFT** 15/15 · H16 **16/16** · check:fast OK
- Metrics held: clearSaddle **0.198** · withers **0.284** · carry **0.103/0.247** · gather **0.076** · craft **0.075**
- W01 residual **f–z** + **aa–az** + **ba–zz** + **ca–wx** on hist-geo. I02 off main. **No Pages.**

Still judge **visual thigh/barrel wrap** only; contact remains **HOLD**.

## Refresh 2026-12-13T17:12:09Z — tip `a0dd4cbfb`

Post-#1484–#1487 sync (LIVEOPS HERO-TRIS / undergrowth budget — **not** mount pose).

- Toast **FIXED** · seat visual **PASS** · locks **NO_DRIFT** 15/15 · H16 **16/16**
- W01 residual **aaa–bfn** on hist-geo. I02 off main. **No Pages.**
- Contact remains **HOLD** — judge visual thigh/barrel wrap only.


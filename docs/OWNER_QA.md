# Owner phone QA — core loop + `?perf=1` (≈ 5 minutes)

Live game: open **Trail Frontier** at `/game/` on the phone (GitHub Pages or Cursor publish). Confirm the **pause menu shows a short build SHA** matching the latest green deploy commit.

## Core loop (3–4 min)

1. **Non-black world** — after Play, grass/sky/trees are readable (not a black canvas).
2. **Move / look** — left stick walks; swipe the right half of the screen to turn the camera.
3. **HUD** — Action / Jump / Crouch / Team only in the combat cluster; Aim/Fire appear with a ranged tool. No overlapping labels on 844×390.
4. **Gather** — axe + Action on a tree; progress ring on the tree (hold text is i18n, not on the thought cloud).
5. **Thought cloud** — «Can craft» / «Goal» with have/need (`icon have/need`); affordable goals show ✓ and the goal advances.
6. **Presence** — ▲ green when Jacqueline is online, gray when offline/sleeping.
7. **Language** — tap EN; no Cyrillic on HUD/menus.

## `?perf=1` on iPhone (1 min)

Open `/game/?perf=1` (same SHA build).

1. Bottom-left overlay shows **fps · draw calls · triangles · mem · quality**.
2. Play ~10 s: auto-quality may step high→medium→low if FPS is low.
3. World stays readable after any quality change.

Reply with anything that feels wrong (attach a TFREPORT if pause → report is available).

## `?fps=1` on iPhone (1 min)

Open `/game/?fps=1` (you can combine it: `/game/?fps=1&perf=1`).

1. A big counter on the left shows the current **FPS** plus **avg / min over the last 10 s** and **avg / min since start**; the border is green ≥ 50, amber ≥ 30, red below.
2. Walk around the camp for ~30 s (and once through the village), then send the three numbers: `10 s avg`, `10 s min`, `total min`. Note the quality shown in the menu (auto-quality may have lowered it).
3. The number on the owner's phone is **not measured yet** (this VM has no GPU or iPhone; SwiftShader gives ≈ 3 FPS and says nothing about a phone).


# GX2 — Mobile UX system inventory

**Branch:** `cursor/gx2-mobile-ux-d20c`  
**Base:** GX1 tip `7c84cb55`  
**Goal:** one layout system for every real window — safe areas, scroll, footer, close, typography, touch, modal input ownership — not more per-selector densify.

## PanelId → shell (Lead `#panel`)

| PanelId | Shell | Primary open path | Close |
|---------|-------|-------------------|-------|
| inventory | bag | Bag orb / I | `pn-x` / tap-out / Esc |
| craft | bag | Craft / C | `pn-x` / tap-out |
| blueprints | bag | Build kit | `pn-x` |
| build | bag | Hammer | `pn-x` / Esc |
| cart | bag | Menu → cart | `pn-x` |
| market | bag | Village / menu | `pn-x` |
| exchange | bag | Exch chip / invite | `pn-x` |
| science | bag | Menu | `pn-x` |
| hero | bag | First-run / menu | `pn-x` |
| skills | bag | Menu | `pn-x` |
| journal | map | Menu / quest | `pn-x` |
| album | map | Menu | `pn-x` |
| craftmap | map | Craft map | `pn-x` |
| travel | map | Travel | `pn-x` |
| village | map | Village | `pn-x` |
| chat | social | Chat dock | `pn-x` |
| together | social | Party | `pn-x` |
| dialog | social | NPC | `dlg-x` / foot |
| minigames | social | Menu | `pn-x` |
| pause | system | Esc / Menu | Resume |
| menu | system | Pause → menu | Back |
| report | system | Error toast / menu | `pn-x` |
| whatsnew | system | Menu | `pn-x` |
| parental | system | Menu | `pn-x` |
| photo | system | Menu | `pn-x` |
| controls | system | Menu | `pn-x` |
| away | system | Away report | `pn-x` |

Canonical chrome: `.panel[data-gen="1"]` → `.pn-head` + `.pn-scroll` + `.pn-foot` + `.pn-x`.  
Dialog chrome: `.dialog-sheet` → `.dlg-head` / `.dlg-scroll` / `.dlg-foot` / `.dlg-x`.

## Overlay / chip surfaces (not PanelId)

These float over play and have their own CSS islands in `panels.css` (84× `@media (max-width:420px)` blocks — the densify debt):

| Surface | File / class | Phone risk |
|---------|--------------|------------|
| Pack haul chip/sheet | `.tf-pack-chip`, pack-ui | stack collide |
| Family store | `.tf-family-chip` | stack collide |
| Trader / exch / steal | `.tf-trader-chip` `.tf-exch-chip` `.tf-steal-chip` | stack collide |
| Book / exchange book | `.tf-book-chip` `.tf-book-*` | close target |
| Horse AA / bag | horse-aa-bar, horse-bag-sheet | mount HUD |
| Crate / W1 | `.w1-crate*` | full-bleed sheet |
| Quest site / board | `.tf-site-*` `.tf-board-*` | chip + sheet |
| Q1 scene / pin | `.q1-scene` `.q1-pin` | story overlap |
| Near dock / chat dock | near-dock, chat-dock | left/right chrome |
| Gear sheet | `.tf-gear-sheet` | bag overlay |
| Landmark / kit tip | `.tf-kitbar*` | build |

## Shared tokens (GX2 start)

Introduced in `client/src/style.css`:

- `--tf-touch` / `--tf-touch-phone` — minimum tap targets  
- `--tf-sheet-pad` / `--tf-sheet-gap` — head/foot rhythm  
- `--tf-safe-bottom` / `--tf-safe-top` — safe-area helpers  

Wire existing `.pn-x`, `.dlg-x`, `.pn-foot button` to these tokens first; migrate chip stacks next.

## Evidence matrix (target)

Viewports: **956×440**, **874×402**, **844×390**, plus portrait. Locales: **EN/RU**. Profiles: adult / child / left-hand.

Per window: open via real UI (not only `__tf.command`), scroll to footer, close, reopen, no world fire behind modal, keyboard/orientation when applicable.

## Status

| Slice | Status |
|-------|--------|
| Inventory of PanelId + overlays | DONE (this doc) |
| CSS tokens + wire core chrome | DONE |
| Chip stack consolidation (book/pack/trader/exch/steal + site/board/parcel/family) | DONE |
| Docks/center (crate, chat, near, horse AA/bag, spawn, kit, toast, mount) | DONE |
| Craft ✕ viewport clip on short landscape (opacity-only enter) | DONE |
| CDP panel matrix 956×440 / 844×390 / 390×844 (8 panels ×3) | PASS 24/24 — `scripts/gx2-panel-matrix.mjs` |
| Full-bleed sheets on `--tf-sheet-top/bottom` (site/board/book/pack/crate + phone family/trader/exch/steal/parcel/gear) | DONE |
| RU locale panel matrix 956×440 | PASS 8/8 — `scripts/gx2-panel-matrix-ru.mjs` |
| Q1 pin/scene/reading + pack-pin bottoms tokenized | DONE |
| Package status | READY for Lead review (feature branch) |

## Suggestions

1. Stop adding new `@media (max-width:420px)` one-offs; extend tokens or shared sheet classes.  
2. Chip bottoms should be a single CSS stack (`--tf-chip-r1`…`rN`), not hard-coded `+148/+204/+260`.  
3. Keep GX1 on its branch until merge; GX2 ships independently here.

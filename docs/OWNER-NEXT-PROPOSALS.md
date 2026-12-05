# Owner next — serious proposals (UI / audio / gear / horse / graphics)

Written 2026-12-05 after owner queue (icons/menus, sound 1/100, clothes/hands, horse living systems, AA/Rust graphics ceiling).

## 1. UI / icons / chat / popups (today: cluttered prototype)

**Problem:** Inventory, gear sheet, horse bar, quest pin, toasts, coins, hero plate and orbs fight for the same phone real estate. Icons mix emoji + painted chips. Menus feel like stacked windows, not one game language.

**Target (ArcheAge / Rust / modern survival):**
- One **chrome language**: wood/metal frames, single icon atlas (64²), no emoji in combat HUD.
- **Modes, not windows:** Play / Bag / Map / Social — only one heavy sheet at a time; everything else collapses to a rail.
- Chat = bottom-left thin log (Rust) with tab World/Party; never a modal.
- Toasts = one stack, max 2 visible, icon+one line (already partially there).

**Shipped in G158:** gear strip leaves play HUD (Bag-only); panel-open hides horse-AA / near-dock / hero plate / FPS / minimap / hotbar; Rust-style `#tf-chat-dock` (3 lines); FPS only with `?perf=1`.

**Concrete next slices:** (1) kill emoji from hotbar/orbs → atlas (G159); (2) collapse PanelIds into Bag / Map / Social shells (G160); (3) chat dock World/Party tabs.

## 2. Audio / music (today: ~1/100 of a shipped game)

**Problem:** Procedural pads + sparse one-shots; no diegetic world bed, no mount rhythm, no combat telegraph sting that players learn.

**Target:**
- **Layers:** ambience bed (biome) → spot loops (campfire, village, shore) → stingers (KO, boss telegraph, lantern) → UI clicks.
- Mount: hoof cadence locked to gallop/trot gait; Dash whoosh.
- Music: 2–3 adaptive stems (safe / danger / night) with crossfades — G6 WorldMusic already exists; needs content + louder presence under SFX ducking.

**Concrete next slices:** (1) master bus duck SFX under dialogue; (2) hoof loop tied to `quadGait`; (3) replace silent craft beats with per-style hits (forge/sew/cook).

## 3. Clothes + held tools (today: often a brown stick)

**Shipped in G157:** axe / pick / sickle / lasso / dart_rifle / net_gun / sling shaped meshes in hand (not a box stick).

**Still needed:** worn hat/vest/boots swap body meshes from `GEAR` (appearance already has hooks); grade tint on metal; off-hand lantern.

## 4. Horse as a living mount

**Shipped in G157:** HP + saddlebag (8 slots / 40 kg) with overweight slow; Dash forces gallop gait.

**Still needed:** jump while mounted (arc + stamina); bag UI sheet; horse hunger/stamina; damage in Hardcore only; pack vs saddlebag rules.

## 5. Graphics ceiling → ArcheAge / Rust feel

**Shipped in G157:** higher fauna/build draw budgets; high DPR 2.5; longer grass fade / treeNear; more rain streaks.

**Still needed:**
- **ultra** tier above high (shadow cascades, SSAO optional, denser GLB fauna).
- PBR kit for cloth/leather/metal; LODs for villages; wetness on groundDetail 2.
- Soft-GL path must stay playable — never raise low/saver with high.

## Free iPhone (no $99 Apple Developer needed to play your own build)

Already in the client: `manifest.webmanifest` + `pwa.ts` (Add to Home Screen on Safari). Open the live Pages link in Safari → Share → На экран «Домой». That is a free installable web app. Capacitor/TestFlight only if you want App Store later.

## Suggested order

1. Icon atlas + no emoji HUD (G159 started: gear strip placeholders → painted gi)  
2. Gear-on-body mesh swap (visual trust)  
3. Horse bag UI + mounted jump  
4. Audio presence: beds louder + Dash whoosh (hoof cadence already phase-driven when mounted)  
5. ultra quality tier  



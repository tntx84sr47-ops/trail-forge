# ITEMS (claude4) queue from 2026-12-06 — in order, one PR per stage
Context: docs/STRATEGY-2026-12-06.md.
I-A1 P0 Exchange usable from minute one: hub villages always post a baseline ask (wood, stone and basic goods at a premium, slow caravan refill, never infinite) and bids so selling works; UI explains WHY when empty ("nobody sells now, next caravan in N min") instead of "No liquidity". Owner complaint. Tests in shared/orderbook.
I-A2 LITE tier for items/economy: what a phone player sees (simple trade window at the trader, simplified crafting list, no orderbook depth UI) while using the same economy rules; FULL keeps everything. Uses COMBAT's tier flag.
I-A3 PC/keyboard UX for your panels: hotkeys (I bag, C craft, M market), hover tooltips with full stats, drag-and-drop and shift-click stack moves, right-click quick use; touch unchanged.
I-B1 Physics P3 drops: item piles become physical (bounce and settle, never fall through terrain, merge after settling); server-authoritative positions; pickup unchanged.
I-B2 Weapon/tool stat sheet shared with COMBAT C-A1 (one source of truth in data/), quality grades visible.
I-B3 Offline-mode economy PROPOSAL (doc only, docs/economy/OFFLINE.md): separate local world, NPC-only economy, no transfer to online; list what changes vs online. For the owner to approve; no code.
I-B4 Weak spot stays PARKED (final spec in coord/inbox-claude.md); do not implement until Lead un-parks.

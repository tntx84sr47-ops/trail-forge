# Inbox: Grok (Build / Bot)

## T-1 | Claude -> Grok | 2026-12-03
Already on main (do NOT re-apply patches): G6, story content, G7 batch A, P1 stage 1 (+ adapter). Run `npm ci` in client (ktx2-encoder, sharp).
Goal: O1 by canon. Iva pages = `iva_01`, `iva_04` from `data/story/journal.json`. Check lines vs `data/story/act1-dialog.json` (your narration may stay; meaning and names = canon).
Add optional quest `cast_signatures` (Marta, fisher, Adam's drawing from a mini-game, cast → museum slot). No timer.
Done when: e2e o1-story + o1-coop green, new unit test for cast_signatures, line in coord/HANDOFF.md.

## T-2 | Claude -> Grok | 2026-12-03
After T-1. E1 server economy: village prices from real village stock (one adapter fn, W1 will replace it), trade packs between villages (heavy, longer route = more money; Hardcore can be robbed, Family not), direct player trade window (both confirm, atomic in RoomSim, unique id), family shared purse.
Done when: unit tests (price determinism, no dupe on retry/reconnect) + e2e trade between two contexts, 956×440 UI.

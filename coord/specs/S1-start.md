# S1 — Start of the game: player, character, world/server

Owner of the spec: Claude (lead). Players: Viktor (adult), Jacqueline (9), Adam (2, Little Explorer), sometimes guests. iPhone landscape 956×440 first.

## 0. Critical bug to fix first
Server deletes a room 24 h after the last player leaves (`EMPTY_ROOM_TTL_MS`, server/world/hub.ts). A family world must **never** be deleted automatically: progress, houses, museum, story live there.
→ Family worlds are persistent (Durable Object storage), only guest/test rooms expire. Owner can delete a world by hand (2-step confirm).

## 1. Flow (first launch → playing)
1. **Title screen** (title_background.jpg + logo): Continue · New world · Join family · Settings. Continue opens the last world directly (one tap).
2. **Who is playing on this phone?** Profile cards: Dad / Jacqueline / Adam / Guest / + New. A profile = name, avatar look, control profile (4 kinds from O1), language. Several profiles per phone (shared iPad).
3. **Character creator** (new profile): live 3D preview turning slowly, big buttons, no typing needed.
   - Body: adult / child (Jacqueline-size) / toddler (Adam → Little Explorer profile, no combat).
   - Skin tone 8, face 6, eyes colour 6, hair style 10 + colour 10, beard 4 (adult), freckles on/off.
   - Outfit: hat 6, top 8, pants 6, shoes 4, backpack 4, accent colour 10. Starter set only; more pieces unlock in game (quests, trade, museum) → cosmetic rewards for Q1.
   - Random button, Undo, Save. Name: free text, visible to everyone (owner decision 2026-12-03).
   - Jacqueline's cast: optional accessory on the arm until the cast_signatures quest removes it (canon).
4. **World**: New world → name, mode Family (default) / Hardcore (PIN), map Moontrail or Florida, Start. World is created on the server and the phone becomes its owner. Offline play keeps working (local world), and can be uploaded to the server once.
5. **Join family**: 6-letter code, QR code, or share link. Joining picks a profile on this phone first.
6. **First spawn**: prologue cutscene (G6 `prologue`, skippable) → family appears together at the camp → O1 starts.

## 2. In the world
- Wardrobe/mirror in the camp: change look any time (no cost). Unlocked pieces per profile.
- Name plates show profile name + small icon (adult/child/toddler).
- Remote players render with their real look (appearance sync in protocol; compact: ~20 bytes of indices, not textures).
- World menu (owner only): invite, members list, kick, mode Family/Hardcore (PIN), backup/export, delete world.

## 3. Chat and safety (owner decision 2026-12-03: names visible to all, normal free chat for everyone)
- Normal text chat for all profiles: free typing (16 px input, iOS keyboard), history in the room, quick phrases/emoji stay as shortcuts. Channels: All (room) and Family; whisper by tapping a name.
- Standard chat tools: mute a player, block (hide their messages for this profile), report-to-owner log, owner can kick. Basic word filter on by default (owner can turn it off in PIN settings). Rate limit 1 message/s, 200 chars.
- Hardcore and world deletion behind a 4-digit PIN set by the adult profile.

## 4. Data
- Appearance: `{body, skin, face, eyes, hairStyle, hairColor, beard, freckles, hat, top, pants, shoes, backpack, accent, cast}` — small ints, versioned, validated in shared/.
- Profile store on device (localStorage + export code); world store on server keyed by world id; family = world members.
- Save migration: existing saves get a default look and a "Dad" profile.

## 5. Split
- T-12 Grok/Cursor: flow, UI, profiles, world create/join/continue, persistence fix (0), PIN, appearance in protocol + save migration, e2e.
- T-13 ChatGPT: character art — parts for the creator on the existing hero/child rigs (hair, faces, beards, outfits, backpacks, cast), skin/hair palettes, title logo, creator background, wardrobe prop; preview poses. Diff vs main: client/src/actors/appearance/*, data/appearance.json.
- T-14 Claude: texts (ru/en) for title, creator, world screens, first-spawn lines; review.

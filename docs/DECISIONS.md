# Trail Frontier — decisions log

Defaults chosen when the brief was ambiguous. No owner questions.

| Date (America/New_York) | Decision | Why |
|---|---|---|
| 2026-03-01 | Dual remotes: Origin + GitHub `tntx84sr47-ops/trail-forge`; force-push privacy rewrite only on feature branch | Owner named GitHub repo; Origin may lag |
| 2026-03-01 | Stylized painted textures (procedural PNG/JPG) replace all photo likeness; keep `*-face.png` / shirt / jeans / pants paths so loader stays stable | Privacy purge + Jacqueline cast still readable |
| 2026-03-01 | Jacqueline = playable hero; Adam = companion toddler; colors match brief (light hair/ponytail, freckles, grey-blue eyes, dark-grey tee + pink pattern, left cast blue wrap) | P0.1 cast notes |
| 2026-03-01 | Pages: keep legacy tower HTML at site root; Vite client `base: './'` published under `/game/` | P0.2 |
| 2026-03-01 | Family mode: dart/net/lasso/stun only; fatigue instead of death | Owner rules |
| 2026-03-01 | Until Quaternius GLB lands, improve procedural meshes (no cube people / pole trees) but mark P1 open until CC0 GLB + shots + perf.json | Mock ≠ done for P1 |
| 2026-03-01 | PR preview via `peaceiris/actions-gh-pages` destination `preview/<pr>` when secrets allow; otherwise document workflow file as evidence | P0.2 |
| 2026-03-01 | Root monorepo scripts: `npm test` → Vitest shared; client stays Vite under `client/` | P3 layout |
| 2026-03-01 | `shared/` owns `createGame`; root `data/*.json` catalogs; Mulberry32 RNG for seeded spawns; saves via portable base64 in `serializeState` | P3 partial |
| 2026-03-01 | Vitals in shared: hunger/warmth/fatigue tick (family mode routes lethal melee/hostile to fatigue) | P3/P4 bridge |

| 2026-03-01 | Root `npm run build` stages client into `dist/game/`; Pages workflow file unchanged (GitHub OAuth lacks `workflow` scope). PR preview YAML kept as `docs/proposed-pr-preview.yml` until a token with workflow scope can add it. | P0.2 blocker workaround |

| 2026-03-01 | Draw-call budget ≤150 not yet met on soft-GL headless (~250 after LOD caps). Continue merging character meshes / GPU frustum. | P1 perf |
| 2026-12-01 | Thirst + labor points + trade pack commands in shared; offline labor regen via lastWallMs on save import | P4 |
| 2026-12-01 | SSAOPass + UnrealBloomPass only when quality=high and not software GL | P1.5 |
| 2026-12-01 | CC0 audio = original procedural WAV (wind/birds/rain/ui), not third-party samples | P6 |
| 2026-12-01 | Aggressive view LOD (3 animals / 1 horse / 2 NPCs / 8 builds / 6 resources) to hit ≤150 drawCalls on soft-GL | P1 budget |
| 2026-12-01 | Owner: left stick L/R wrong — remap stick through live camera basis in main.ts; shared wish + WASD unchanged | phone strafe |
| 2026-12-01 | Raise fauna/resource/build draw radii + opaque crowns + lighter fog; soft-GL may exceed 150 drawCalls for readability | phone map pop-in |
| 2026-12-01 | Claude assignment body truncated after «Задание:». R1–R7/Q1–Q5 reconstructed from acceptance reject facts + explicit R1 nonblack.spec.ts / REVIEW_REQUEST requirements | acceptance |
| 2026-12-01 | Thought bubbles = DOM overlays with chat-phrase text above Adam/NPC; presence = CSS/SVG triangles over allies | R3/R4 |
| 2026-12-01 | Expose `state.activeSlot` alias of `hotbarIndex` on GameState for Claude probe | R5 |
| 2026-12-01 | `__tf` probes: `state.activeSlot`, `state.hotbar`, `state.hotbarIndex`, `sceneInfo()` (drawCalls/triangles/…) used by e2e | Q3 |
| 2026-12-01 | Terrain splat weights = custom `splat` attribute (not vertexColors); crowns = MeshBasicMaterial short canopy for soft-GL readability | R2 |
| 2026-12-01 | Hero GLB only while player.id==='hero'; Jacqueline uses stylized cast rig (fixes T-pose overlap) | P1.1 |
| 2026-12-01 | weather type includes `fog` (fixed Pages CI tsc failure) | P0.2/P5 |
| 2026-12-01 | Adventurer/Casual GLBs have skeleton but empty animations[] — procedural bone posing for idle/walk/run/jump/swim/swing/aim/ride | P1.1 |
| 2026-12-01 | Dart/net are ballistic projectiles (gravity+wind) with aimPath preview; not hitscan | P2 |
| 2026-12-01 | Florida flora: PalmTree_1=royal, PalmTree_3=sabal, CommonTree=live oak/mangrove canopy, Bush_2=understory | P1.2/P5 |
| 2026-12-01 | Workbench tiers as buildables workbench/workbench_2/workbench_3; cart hitch via hitchCart; ward_cabinet | P4 |
| 2026-12-01 | K5 child mode is a separate saved flag (not tied to parental.profile): auto-on when playing as Jacqueline, toggle in the menu. HUD keeps only HP/stamina (always visible, not auto-hidden at full); XP/thirst/labor/level/minimap/FPS/lang hidden. Auto-run = fixed 5.2 m/s without stamina drain whenever the stick is pushed. Tap-to-walk only in the look zone (right 60%), any tap with <14 px drift, no time limit (SwiftShader frames take >1 s) | K5 |
| 2026-12-01 | K6 catch-up is applied inside importSave from labor.lastWallMs (wall clock of last tick), threshold 3 min; farms ripen by the same 3-game-day cap as villages; the window auto-opens when the player first returns to gameplay (panel null) | K6 |
| 2026-12-01 | K7: 1 skill point per level after the first, per family member (hero, Jacqueline) from the shared level; rank cap 5; free respec. Clan bonuses: trader prices (best rank, +5%/rank), joint build (sum of builder ranks, +10%/rank, cap 75%), faster crops (best farmer rank, −10%/rank); own: builder gather +8%/rank, tracker sprint stamina −10%/rank. 'Shared stash' = +4 bag slots when two members have trained | K7 |
| 2026-12-01 | M3: per-player fields live at the top level of `GameState` for the active member and in `state.slices` for the others; a command for member X swaps X's slice in for the call (so all single-player rules apply unchanged). Remote bodies are stepped by a reduced `stepRemoteBody` (move, jump, stamina/hp/labor regen), world systems (animals, villages, weather) tick once. `command(cmd)` without `playerId` is the legacy single-player path. World commands (newGame, importSave, setFamily, parental, setChildMode, damage, attack) are host-only; hardcore worlds refuse children. Offline members: commands rejected, position frozen, `damagePlayer` ignored. Family worlds and children keep ≥1 HP. `lastWallMs` stripped from state hash/diff (wall clock is per-process) | M3 |
| 2026-12-02 | M2 stage 1 (presence/poses/phrases/Jacqueline claim over `/tf-ws`): each client keeps its own local sim; remote players are visual only (green ▲ online, grey ▲ + lying sleeper at last pose offline). Pose is sent every 100 ms from `setInterval` (not the render loop: SwiftShader ≈3 FPS starves rAF). Remote hero look is the default (look is not in protocol v1). `window.__tfIdle=true` is a test-only flag that idles the render loop to measure network latency. The shared M3 authoritative API exists but is not wired to the client until the server (stage 2) ships | M1/M2 |
| 2026-12-02 | Q2: in Family/child mode structure HP never falls below 25 % from decay (no destruction by weathering); support radius 2.3 m horizontal / 2.8 m vertical from foundations, village/native builds are roots; demolish refunds 50 % and cascades collapse | Q2 |
| 2026-12-02 | Q3: gathering costs labor points (below 0.4 LP the hit yields half and a toast); caravan bonus +10 % only when a horse is hitched to the cart on sale; trader wish ×1.5 for the first 10 items per day | Q3 |
| 2026-12-02 | Q4: season = 6 game days, Florida starts wet, other maps always dry; photo-only animals (manatee, tortoise) are never captured by a dart, a hit only adds an album card | Q4 |
| 2026-12-02 | Q5: all audio is procedural Web Audio (no asset files, no licence risk, 0 MB first load); audio depends only on mute, not graphics quality; `ensure()` sets unlocked before awaiting `resume()` because headless/suspended contexts may never resolve | Q5 |
| 2026-12-02 | R5: atmosphere (height fog, golden-hour palette blend, horizon glow, fire glow, shadow radius 4.5) is one switch `atmosphereOn()` = quality ≠ low and no battery saver; patches `THREE.ShaderChunk.fog_*` globally with a `tfHeightFog` uniform (0 = stock look). Fire glow objects have no-op raycast (camp group is raycast by camera/occlusion code without a camera for sprites) | R5 |
| 2026-12-02 | R4: no `gi()` existed, so icons are an original SVG set (`client/public/icons`, scripts/gen-icons.py); text-in-i18n keeps emoji-free strings, HUD turns tokens into `<svg>` via `iconizeText` | R4 |
| 2026-12-02 | M4: the old `tick` body became one scoped function (`all` / `world` / `player`) instead of two copies, so single-player keeps the exact original update order (and hashes). World scope = weather/time, projectiles, break reminder, pet, cart, animals, villages, NPC AI, farms, decay, resource respawn, companions. Player scope = vitals, labor, walking/swimming/air, mount, craft queue, timed gathering, anim. Host-only (top-level, not in slices): aim preview, ghost build, nearest NPC/village/resource prompt, offline labor catch-up. Known limit: animals, NPCs and the pet react to the host body only (guests are not aggro targets yet) | M4 |
| 2026-12-02 | R9 sky: one dome ShaderMaterial blends two panoramas by time of day and the storm panorama by weather (lazy texture load, procedural gradient stays as fallback and under the horizon); clouds are alpha sprites. Effect ribbons: one instanced premultiplied-alpha billboard mesh (atlas of 11 strips, 6×128 px frames), hard cap 40 live sprites. Building pictures are shown beside the icon in cards and replace the icon in tiles. UI kit: CSS reads absolute `--u2-*` URLs set from `art.ts` (public assets cannot be referenced from bundled CSS); 9-slice offsets chosen per picture after trimming transparent margins; bar fills keep the existing inline `width %` | R9 |
| 2026-12-02 | M5: the online replica is linked into `game.state` by reference and patched in place (no copying, HUD unchanged); `tick` while online = stream flush + `playerTick` for local prediction of my body only; joining reloads the page once into the server's seed/map (cheaper and safer than rebuilding the world in place); guests' build placement is refused client-side until the server has per-player ghosts | M5 |


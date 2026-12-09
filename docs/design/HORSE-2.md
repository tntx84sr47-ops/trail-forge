# HORSE-2 — horses and their equipment, rebuilt (owner 2026-12-07)

> Owner: "по коням — постарайся максимально перерисовать всю систему и снаряжение, которое есть в BDO и Red Dead Redemption".
> Lead: LEAD-2. Stage 1 = this design + `data/horse-gear.json` + `shared/horse-gear.ts` (pure model, tests). No existing file
> changes in stage 1; later stages hook into `horse-aa.ts` (Grok) and `horse-tack.ts` (ITEMS) with one marked line each,
> agreed with those lanes first.

## 1. What we take from each game

| Area | Black Desert (BDO) | Red Dead Redemption 2 (RDR2) | Trail Frontier |
|---|---|---|---|
| Gear slots | saddle, stirrups, barding (armour), horseshoes, champron (head) | saddle, stirrups, saddlebags, blanket, horn, bedroll, lantern, bridle, mane/tail style | **8 slots**: saddle, stirrups, horseshoes, bridle, blanket, saddlebags, barding, head (champron / plume) |
| Gear effect | flat stats per piece (speed, accel, turning, brake, HP/stamina) | saddle = stamina drain / regen, speed; others mostly looks + storage | each piece adds to 6 stats (below); looks matter as much as numbers |
| Horse quality | tiers T1–T8 from breeding, random stats per horse | breeds with fixed stat bands, handling class (race / war / work / standard) | **breeds × class** (work / trail / race / war), each horse ±5 % personal roll, no gambling |
| Growth | horse level 1–30, skills learned randomly, skill change by NPC | bonding 1–4 by riding, brushing, feeding, patting; each level unlocks moves | **bond 1–4** (RDR2) unlocks **skills** (BDO): level up by riding with care, never random-only |
| Skills | sprint, instant accel, drift, rear, sudden stop, double jump (high tiers) | rear, skid stop, piaffe/dressage, drift turn, faster acceleration at bond 4 | bond 1: call from far, follow; 2: sprint+, skid stop; 3: drift turn, rear on command; 4: instant accel, piaffe (dressage) |
| Care | feeding, stable heal | brushing (cleanliness), feeding (cores), patting/calming, injury & revive | brush, feed, water, pat; dirty coat lowers stamina regen; never dies in Family/Classic |
| Logistics | stable in every town, horse-call whistle, cargo wagon | whistle range by bond, stable storage, saddle stores gear | whistle by bond, stables in villages keep gear and extra horses, cart (already in) |
| Wear | gear durability, repair | none on tack | tack wears, is graded (Standard…Legendary) and is ALWAYS repairable — owner rule |

## 2. Stats (one model for the horse + all gear)

| stat | meaning | where it acts |
|---|---|---|
| `speed` | top ride speed multiplier | `horseRideMul` (horse-aa.ts) |
| `accel` | how fast the horse reaches top speed | ride acceleration |
| `turn` | turning rate (tight turns, drift) | steering |
| `stamina` | max stamina and regen for sprint / dash | horse-aa dash |
| `carry` | saddlebag kg and slots | horse-tack / saddlebag |
| `courage` | does not spook at wolves, storms, fire (RDR2 bravery) | spook check |

A horse's stats = breed × class × personal roll × bond + Σ(gear piece × grade effect × condition). Every bonus is
bounded (no piece over +15 % in one stat, total over a bare horse ≤ +45 %), so a family horse never outruns a story beat.

## 3. Gear (8 slots, 3 sets to start, all craftable, graded, repairable)

| slot | Work set (village) | Trail set (ranger) | Parade set (festival / quest) |
|---|---|---|---|
| saddle | work saddle: carry+, stamina+ | trail saddle: stamina++, speed+ | parade saddle: courage+, looks |
| stirrups | wooden: turn+ | iron: accel+, turn+ | brass: accel+ |
| horseshoes | iron shoes: speed+ on roads | studded: turn+ on mud / snow | silver: speed+, looks |
| bridle | rope halter: turn+ | leather bridle: turn++ | braided bridle: turn+, courage+ |
| blanket | wool: stamina regen+ in cold | waxed: rain does not slow | embroidered: looks |
| saddlebags | canvas: carry++ | leather: carry+, rain-proof | — |
| barding | quilted (Hardcore: armour; Family: protects from scratches = less spooking) | leather plates | ceremonial cloth |
| head | plume | leather champron | festival crest |

Existing items map in, nothing is lost: `saddle` → trail saddle, `pack_saddle` → canvas saddlebags,
`horse_blanket` → wool blanket, `horseshoe` → iron shoes (materials stay usable as materials).

## 4. Family rules (owner rules hold)

- Horses never die in Family / Classic; low HP means the horse limps home to the stable.
- Barding is protection, never a weapon; no horse combat in Family.
- The child can ride, brush, feed and pat; tack is put on by anyone; nobody can sell another player's horse.
- Offline players' horses are invulnerable (like their characters).

## 5. Stages

1. **Model** (this PR): stats, 8 slots, gear catalogue, bond levels → skills, bounded maths, tests. No gameplay change.
2. **Hook** (with Grok / ITEMS): `horseRideMul` × gear speed, dash × stamina, saddlebag × carry; existing tack becomes slots.
3. **Window**: a Stable / Horse window — horse in the middle (RDR2 style), 8 slots around it, stats bars with the gear diff,
   care buttons (brush / feed / water / pat), bond progress with the next skill. 956×440 first.
4. **Bond & skills** (4a bond DONE; 4b moves DONE 2026-12-09, `shared/horse-skills.ts`: brake, drift, rear, piaffe as mount-bar moves, shared 2.5 s rest, no cost; whistle range by bond still open): bond XP from riding with care; skills (skid stop, drift, rear, instant accel, piaffe) on the
   mount bar; whistle range by bond.
5. **Art** (ChatGPT): 3 sets × 8 slots on the horse model, manes / tails, coat dirt that brushing cleans.
6. **Breeds & stables**: 4 classes × 3 breeds, personal ±5 % roll, village stables keep extra horses and their gear.

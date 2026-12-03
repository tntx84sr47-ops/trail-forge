# A3 — Moontrail: procedural sound design

No existing recipe is modified. New PCM only; no external recordings. All frequency/formant values below are synthesis targets, not claims of measured wildlife distributions. For species without an available acoustic source, the profile is expressly an engineering approximation. This does not meet the full request for empirical formants for every natural call.

## Sources and physical references
- Palacios et al., Iberian wolf howls, Journal of Mammalogy 88 (2007): https://academic.oup.com/jmammal/article-abstract/88/3/606/1065987 (270–720 Hz mean F0, 1.1–12.8 s).
- Structural classification of wild boar vocalizations: https://doi.org/10.1111/eth.12472 (call categories; numerical profile here is an estimate).
- Reber et al., formants in American alligators: https://doi.org/10.1038/s41598-017-01948-1 (supports source/filter and resonance-spacing model; absolute formants here estimated).
- Reby et al., wapiti bugles: https://pubmed.ncbi.nlm.nih.gov/27103677/ (two sources ~145 and ~1426 Hz).
- Bubble model: Minnaert, f≈3.26/R(m), freshwater approximation; https://pro.univ-lille.fr/fileadmin/user_upload/pages_pros/michael_baudoin/SM3.pdf .
- All other animals, room IRs, contacts and supernatural cues: physically inspired design, not field recordings. No borrowed melody.

## Per-ID parameters and measured ranges
F0 column is the model primary source range, not a guarantee of a biologically measured call; centroid column shows measured PCM at seed 17 (4 variants). Nonperiodic sounds have no meaningful F0. Envelope methods are described below.

| ID | Method/material | Nominal seconds | F0 Hz / formants Hz | Centroid Hz (measured) | Envelope | Evidence |
|---|---|---:|---|---:|---|---|
| `mist_wisp_breath` | wind / air | 0.95 | – / – | 2726–2969 | Layered noise with gradual attack/release | Engineering estimate; original fictional material design |
| `mist_wisp_dissolve` | steam_glass / glass | 1.08 | – / – | 3746–3989 | Air rise + resonant glass tail | Engineering estimate; original fictional material design |
| `shadow_leaper_cloth` | grains / cloth | 0.45 | – / – | 3958–4240 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `shadow_leaper_land` | impact / wood | 0.32 | – / – | 541–605 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `light_eater_extinguish` | steam_glass / cloth | 0.58 | – / – | 3801–3919 | Air rise + resonant glass tail | Engineering estimate; original fictional material design |
| `light_eater_suction` | water / mud | 0.7 | – / – | 306–373 | Impact, bubbles, decaying droplets | Engineering estimate; original fictional material design |
| `murk_slug_slurp` | water / mud | 0.55 | – / – | 273–318 | Impact, bubbles, decaying droplets | Engineering estimate; original fictional material design |
| `murk_guardian_step` | impact / stone | 0.6 | – / – | 515–588 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `murk_guardian_wood_crack` | grains / wood | 0.8 | – / – | 2374–3214 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `murk_guardian_groan` | voice / air | 0.95 | 48.8–100.0 / 240, 520, 980 | 82–92 | Pulses, glottal jitter/shimmer, attack 25ms, release up to 120ms | Engineering estimate; original fictional material design |
| `murk_swarm_buzz` | swarm / air | 2.2 | – / – | 642–673 | AM detuned voices; 200ms attack/release | Engineering mosquito-like wingbeat range 400–700 Hz (not a measurement of fictional swarm) |
| `touched_wolf_growl` | voice / air | 0.6 | 64.0–146.4 / 380, 780, 1500 | 116–133 | Pulses, glottal jitter/shimmer, attack 25ms, release up to 120ms | Engineering estimate; original fictional material design |
| `touched_wolf_howl` | voice / air | 2.6 | 216.0–634.4 / 680, 1250, 2300 | 492–564 | Pulses, glottal jitter/shimmer, attack 25ms, release up to 120ms | Wolf howl study (Palacios et al.; pitch range 270–720 Hz); formants estimated |
| `touched_wolf_bark` | voice / air | 0.32 | 132.0–305.0 / 650, 1200, 2300 | 288–333 | Pulses, glottal jitter/shimmer, attack 25ms, release up to 120ms | Engineering estimate; original fictional material design |
| `touched_wolf_breath` | wind / air | 0.55 | – / – | 2942–3035 | Layered noise with gradual attack/release | Engineering estimate; original fictional material design |
| `touched_boar_grunt` | voice / air | 0.55 | 48.0–122.0 / 450, 980, 1800 | 102–116 | Pulses, glottal jitter/shimmer, attack 25ms, release up to 120ms | Garcia et al., wild boar call classification; exact pitch/formants estimated |
| `touched_boar_squeal` | voice / air | 0.95 | 352.0–878.4 / 850, 1700, 2800 | 679–807 | Pulses, glottal jitter/shimmer, attack 25ms, release up to 120ms | Engineering estimate; original fictional material design |
| `touched_boar_snort` | wind / cloth | 0.48 | – / – | 4332–4446 | Layered noise with gradual attack/release | Engineering estimate; original fictional material design |
| `touched_raven_caw` | voice / air | 0.62 | 136.0–305.0 / 680, 1450, 2300 | 300–343 | Pulses, glottal jitter/shimmer, attack 25ms, release up to 120ms | Engineering estimate; original fictional material design |
| `touched_raccoon_chitter` | voice / air | 0.65 | 232.0–610.0 / 1100, 2350, 3300 | 495–601 | Pulses, glottal jitter/shimmer, attack 25ms, release up to 120ms | Engineering estimate; original fictional material design |
| `touched_pike_rush` | water / water | 0.6 | – / – | 2369–2534 | Impact, bubbles, decaying droplets | Engineering estimate; original fictional material design |
| `touched_pike_splash` | water / water | 0.8 | – / – | 2356–2554 | Impact, bubbles, decaying droplets | Engineering estimate; original fictional material design |
| `touched_gator_hiss` | wind / cloth | 0.8 | – / – | 4367–4471 | Layered noise with gradual attack/release | Engineering estimate; original fictional material design |
| `touched_gator_bellow` | voice / air | 1.8 | 33.6–79.3 / 240, 500, 940 | 64–72 | Pulses, glottal jitter/shimmer, attack 25ms, release up to 120ms | Reber et al., alligator formants; exact formants estimated |
| `touched_eel_discharge` | grains / glass | 0.38 | – / – | 5238–5411 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `touched_eel_swim` | water / water | 0.48 | – / – | 1950–2287 | Impact, bubbles, decaying droplets | Engineering estimate; original fictional material design |
| `cave_bat_click` | clicks / air | 0.5 | – / – | 2267–3069 | Short chirps + transient noise | Engineering estimate; original fictional material design |
| `cave_bat_wing` | grains / cloth | 0.55 | – / – | 3855–4253 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `ore_beetle_chirrup` | clicks / metal | 0.7 | – / – | 1128–1792 | Short chirps + transient noise | Engineering estimate; original fictional material design |
| `ore_beetle_shell` | impact / stone | 0.3 | – / – | 475–581 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `murk_mole_dig` | grains / soil | 0.8 | – / – | 3509–4051 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `murk_mole_fall` | grains / stone | 0.65 | – / – | 2097–2686 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `harvestman_spider_feet` | grains / wood | 0.5 | – / – | 2418–2909 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `harvestman_spider_silk` | grains / cloth | 0.6 | – / – | 3934–4083 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `artel_scout_step` | impact / cloth | 0.32 | – / – | 2020–2523 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `artel_scout_gear` | grains / cloth | 0.42 | – / – | 4055–4298 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `artel_thug_step` | impact / wood | 0.32 | – / – | 477–584 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `artel_thug_gear` | grains / cloth | 0.42 | – / – | 3733–4155 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `artel_archer_step` | impact / wood | 0.32 | – / – | 564–643 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `artel_archer_gear` | grains / cloth | 0.42 | – / – | 3850–4091 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `artel_arsonist_step` | impact / wood | 0.32 | – / – | 503–615 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `artel_arsonist_gear` | grains / cloth | 0.42 | – / – | 3888–4208 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `artel_drover_step` | impact / cloth | 0.32 | – / – | 1871–2301 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `artel_drover_gear` | grains / cloth | 0.42 | – / – | 4001–4169 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_il_telegraph` | telegraph / water | 1.2 | – / – | 1316–1487 | Rising noise and short material contact | Engineering estimate; original fictional material design |
| `boss_il_attack` | water / water | 0.75 | – / – | 2357–2626 | Impact, bubbles, decaying droplets | Engineering estimate; original fictional material design |
| `boss_il_contact` | water / water | 0.65 | – / – | 2213–2379 | Impact, bubbles, decaying droplets | Engineering estimate; original fictional material design |
| `boss_il_stagger` | grains / water | 0.6 | – / – | 4544–4867 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_il_phase_change` | steam_glass / water | 1.5 | – / – | 4082–4240 | Air rise + resonant glass tail | Engineering estimate; original fictional material design |
| `boss_il_calmed` | water / water | 1.05 | – / – | 2509–2812 | Impact, bubbles, decaying droplets | Engineering estimate; original fictional material design |
| `boss_il_victory` | music / wood | 2.7 | – / – | 140–140 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_il_music_1` | music / wood | 4.8 | – / – | 133–133 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_il_music_2` | music / wood | 4.8 | – / – | 202–218 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_il_music_3` | music / wood | 4.8 | – / – | 123–143 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_tinnik_telegraph` | telegraph / mud | 1.2 | – / – | 1360–1790 | Rising noise and short material contact | Engineering estimate; original fictional material design |
| `boss_tinnik_attack` | water / mud | 0.763 | – / – | 330–374 | Impact, bubbles, decaying droplets | Engineering estimate; original fictional material design |
| `boss_tinnik_contact` | water / mud | 0.65 | – / – | 290–379 | Impact, bubbles, decaying droplets | Engineering estimate; original fictional material design |
| `boss_tinnik_stagger` | water / mud | 0.6 | – / – | 286–329 | Impact, bubbles, decaying droplets | Engineering estimate; original fictional material design |
| `boss_tinnik_phase_change` | steam_glass / mud | 1.5 | – / – | 4130–4271 | Air rise + resonant glass tail | Engineering estimate; original fictional material design |
| `boss_tinnik_calmed` | water / mud | 1.05 | – / – | 319–390 | Impact, bubbles, decaying droplets | Engineering estimate; original fictional material design |
| `boss_tinnik_victory` | music / wood | 2.7 | – / – | 141–141 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_tinnik_music_1` | music / wood | 4.8 | – / – | 135–135 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_tinnik_music_2` | music / wood | 4.8 | – / – | 235–243 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_tinnik_music_3` | music / wood | 4.8 | – / – | 121–137 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_breakwood_telegraph` | telegraph / wood | 1.2 | – / – | 1449–1629 | Rising noise and short material contact | Engineering estimate; original fictional material design |
| `boss_breakwood_attack` | impact / wood | 0.776 | – / – | 519–576 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `boss_breakwood_contact` | impact / wood | 0.65 | – / – | 522–595 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `boss_breakwood_stagger` | grains / wood | 0.6 | – / – | 2627–3303 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_breakwood_phase_change` | steam_glass / wood | 1.5 | – / – | 4018–4255 | Air rise + resonant glass tail | Engineering estimate; original fictional material design |
| `boss_breakwood_calmed` | grains / wood | 1.05 | – / – | 2547–3466 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_breakwood_victory` | music / wood | 2.7 | – / – | 138–139 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_breakwood_music_1` | music / wood | 4.8 | – / – | 129–130 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_breakwood_music_2` | music / wood | 4.8 | – / – | 234–241 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_breakwood_music_3` | music / wood | 4.8 | – / – | 131–140 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_thorn_queen_telegraph` | telegraph / cloth | 1.2 | – / – | 1460–1692 | Rising noise and short material contact | Engineering estimate; original fictional material design |
| `boss_thorn_queen_attack` | grains / cloth | 0.789 | – / – | 3874–4216 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_thorn_queen_contact` | impact / cloth | 0.65 | – / – | 1932–2058 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `boss_thorn_queen_stagger` | grains / cloth | 0.6 | – / – | 4021–4163 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_thorn_queen_phase_change` | steam_glass / cloth | 1.5 | – / – | 4126–4234 | Air rise + resonant glass tail | Engineering estimate; original fictional material design |
| `boss_thorn_queen_calmed` | wind / cloth | 1.05 | – / – | 4343–4511 | Layered noise with gradual attack/release | Engineering estimate; original fictional material design |
| `boss_thorn_queen_victory` | music / wood | 2.7 | – / – | 142–143 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_thorn_queen_music_1` | music / wood | 4.8 | – / – | 138–138 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_thorn_queen_music_2` | music / wood | 4.8 | – / – | 207–222 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_thorn_queen_music_3` | music / wood | 4.8 | – / – | 126–146 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_murk_guardian_telegraph` | telegraph / stone | 1.2 | – / – | 1342–1498 | Rising noise and short material contact | Engineering estimate; original fictional material design |
| `boss_murk_guardian_attack` | impact / stone | 0.802 | – / – | 521–573 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `boss_murk_guardian_contact` | impact / stone | 0.65 | – / – | 476–597 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `boss_murk_guardian_stagger` | grains / stone | 0.6 | – / – | 2389–2692 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_murk_guardian_phase_change` | steam_glass / stone | 1.5 | – / – | 4122–4180 | Air rise + resonant glass tail | Engineering estimate; original fictional material design |
| `boss_murk_guardian_calmed` | grains / stone | 1.05 | – / – | 1900–3239 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_murk_guardian_victory` | music / wood | 2.7 | – / – | 133–134 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_murk_guardian_music_1` | music / wood | 4.8 | – / – | 127–128 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_murk_guardian_music_2` | music / wood | 4.8 | – / – | 216–225 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_murk_guardian_music_3` | music / wood | 4.8 | – / – | 124–139 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_artel_golem_telegraph` | telegraph / metal | 1.2 | – / – | 1385–1569 | Rising noise and short material contact | Engineering estimate; original fictional material design |
| `boss_artel_golem_attack` | impact / metal | 0.815 | – / – | 573–689 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `boss_artel_golem_contact` | impact / metal | 0.65 | – / – | 591–666 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `boss_artel_golem_stagger` | grains / metal | 0.6 | – / – | 1312–2167 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_artel_golem_phase_change` | steam_glass / metal | 1.5 | – / – | 4005–4261 | Air rise + resonant glass tail | Engineering estimate; original fictional material design |
| `boss_artel_golem_calmed` | grains / metal | 1.05 | – / – | 1848–2608 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_artel_golem_victory` | music / wood | 2.7 | – / – | 139–140 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_artel_golem_drill` | grains / metal | 1.2 | – / – | 1597–2369 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_artel_golem_music_1` | music / wood | 4.8 | – / – | 132–132 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_artel_golem_music_2` | music / wood | 4.8 | – / – | 221–233 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_artel_golem_music_3` | music / wood | 4.8 | – / – | 129–140 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_python_king_telegraph` | telegraph / water | 1.2 | – / – | 1392–1684 | Rising noise and short material contact | Engineering estimate; original fictional material design |
| `boss_python_king_attack` | water / water | 0.828 | – / – | 2350–2845 | Impact, bubbles, decaying droplets | Engineering estimate; original fictional material design |
| `boss_python_king_contact` | water / water | 0.65 | – / – | 2280–2431 | Impact, bubbles, decaying droplets | Engineering estimate; original fictional material design |
| `boss_python_king_stagger` | grains / water | 0.6 | – / – | 4433–4791 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_python_king_phase_change` | steam_glass / water | 1.5 | – / – | 4057–4281 | Air rise + resonant glass tail | Engineering estimate; original fictional material design |
| `boss_python_king_calmed` | water / water | 1.05 | – / – | 2542–3016 | Impact, bubbles, decaying droplets | Engineering estimate; original fictional material design |
| `boss_python_king_victory` | music / wood | 2.7 | – / – | 144–144 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_python_king_hiss` | wind / cloth | 1.1 | – / – | 4429–4626 | Layered noise with gradual attack/release | Engineering estimate; original fictional material design |
| `boss_python_king_music_1` | music / wood | 4.8 | – / – | 138–138 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_python_king_music_2` | music / wood | 4.8 | – / – | 228–250 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_python_king_music_3` | music / wood | 4.8 | – / – | 124–143 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_hermit_crab_telegraph` | telegraph / metal | 1.2 | – / – | 1434–1586 | Rising noise and short material contact | Engineering estimate; original fictional material design |
| `boss_hermit_crab_attack` | impact / metal | 0.841 | – / – | 555–681 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `boss_hermit_crab_contact` | impact / metal | 0.65 | – / – | 544–693 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `boss_hermit_crab_stagger` | grains / metal | 0.6 | – / – | 1734–2523 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_hermit_crab_phase_change` | steam_glass / metal | 1.5 | – / – | 4142–4236 | Air rise + resonant glass tail | Engineering estimate; original fictional material design |
| `boss_hermit_crab_calmed` | grains / metal | 1.05 | – / – | 1548–1908 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_hermit_crab_victory` | music / wood | 2.7 | – / – | 143–143 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_hermit_crab_music_1` | music / wood | 4.8 | – / – | 137–137 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_hermit_crab_music_2` | music / wood | 4.8 | – / – | 185–194 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_hermit_crab_music_3` | music / wood | 4.8 | – / – | 127–139 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_captain_soot_telegraph` | telegraph / metal | 1.2 | – / – | 1407–1578 | Rising noise and short material contact | Engineering estimate; original fictional material design |
| `boss_captain_soot_attack` | impact / metal | 0.854 | – / – | 570–703 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `boss_captain_soot_contact` | impact / metal | 0.65 | – / – | 537–667 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `boss_captain_soot_stagger` | grains / metal | 0.6 | – / – | 1765–2288 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_captain_soot_phase_change` | steam_glass / metal | 1.5 | – / – | 4044–4368 | Air rise + resonant glass tail | Engineering estimate; original fictional material design |
| `boss_captain_soot_calmed` | grains / metal | 1.05 | – / – | 1557–2255 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_captain_soot_victory` | music / wood | 2.7 | – / – | 139–139 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_captain_soot_laugh` | voice / air | 0.8 | 84.0–201.3 / 450, 1100, 2200 | 161–185 | Pulses, glottal jitter/shimmer, attack 25ms, release up to 120ms | Engineering estimate; original fictional material design |
| `boss_captain_soot_music_1` | music / wood | 4.8 | – / – | 133–133 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_captain_soot_music_2` | music / wood | 4.8 | – / – | 224–238 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_captain_soot_music_3` | music / wood | 4.8 | – / – | 127–143 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_soot_murk_telegraph` | telegraph / metal | 1.2 | – / – | 1594–1706 | Rising noise and short material contact | Engineering estimate; original fictional material design |
| `boss_soot_murk_attack` | impact / metal | 0.867 | – / – | 552–697 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `boss_soot_murk_contact` | impact / metal | 0.65 | – / – | 564–673 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `boss_soot_murk_stagger` | grains / metal | 0.6 | – / – | 1574–2058 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_soot_murk_phase_change` | steam_glass / metal | 1.5 | – / – | 4114–4224 | Air rise + resonant glass tail | Engineering estimate; original fictional material design |
| `boss_soot_murk_calmed` | grains / metal | 1.05 | – / – | 1506–2426 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_soot_murk_victory` | music / wood | 2.7 | – / – | 142–142 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_soot_murk_laugh` | voice / air | 0.8 | 84.0–201.3 / 450, 1100, 2200 | 162–182 | Pulses, glottal jitter/shimmer, attack 25ms, release up to 120ms | Engineering estimate; original fictional material design |
| `boss_soot_murk_music_1` | music / wood | 4.8 | – / – | 129–130 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_soot_murk_music_2` | music / wood | 4.8 | – / – | 197–217 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_soot_murk_music_3` | music / wood | 4.8 | – / – | 123–138 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_dark_deer_telegraph` | telegraph / wood | 1.2 | – / – | 1481–1552 | Rising noise and short material contact | Engineering estimate; original fictional material design |
| `boss_dark_deer_attack` | impact / wood | 0.88 | – / – | 555–579 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `boss_dark_deer_contact` | impact / wood | 0.65 | – / – | 498–600 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `boss_dark_deer_stagger` | grains / wood | 0.6 | – / – | 2441–3348 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_dark_deer_phase_change` | steam_glass / wood | 1.5 | – / – | 3938–4246 | Air rise + resonant glass tail | Engineering estimate; original fictional material design |
| `boss_dark_deer_calmed` | grains / wood | 1.05 | – / – | 2230–3920 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_dark_deer_victory` | music / wood | 2.7 | – / – | 136–136 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_dark_deer_call` | voice / air | 2.1 | 110.4–274.5 + secondary 1426 / 450, 950, 1800 | 330–413 | Pulses, glottal jitter/shimmer, attack 25ms, release up to 120ms | Reby et al., wapiti biphonation ~145/1426 Hz; formants estimated |
| `boss_dark_deer_music_1` | music / wood | 4.8 | – / – | 130–130 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_dark_deer_music_2` | music / wood | 4.8 | – / – | 192–210 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_dark_deer_music_3` | music / wood | 4.8 | – / – | 128–143 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_squall_telegraph` | telegraph / air | 1.2 | – / – | 1527–1539 | Rising noise and short material contact | Engineering estimate; original fictional material design |
| `boss_squall_attack` | wind / air | 0.893 | – / – | 2913–2999 | Layered noise with gradual attack/release | Engineering estimate; original fictional material design |
| `boss_squall_contact` | impact / air | 0.65 | – / – | 602–685 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `boss_squall_stagger` | grains / air | 0.6 | – / – | 4368–4892 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_squall_phase_change` | steam_glass / air | 1.5 | – / – | 4051–4188 | Air rise + resonant glass tail | Engineering estimate; original fictional material design |
| `boss_squall_calmed` | wind / air | 1.05 | – / – | 2776–2962 | Layered noise with gradual attack/release | Engineering estimate; original fictional material design |
| `boss_squall_victory` | music / wood | 2.7 | – / – | 139–140 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_squall_call` | voice / air | 1.4 | 304.0–829.6 / 1100, 1900, 3000 | 685–790 | Pulses, glottal jitter/shimmer, attack 25ms, release up to 120ms | Engineering estimate; original fictional material design |
| `boss_squall_music_1` | music / wood | 4.8 | – / – | 131–131 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_squall_music_2` | music / wood | 4.8 | – / – | 240–247 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_squall_music_3` | music / wood | 4.8 | – / – | 134–138 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_white_elk_telegraph` | telegraph / soil | 1.2 | – / – | 1464–1612 | Rising noise and short material contact | Engineering estimate; original fictional material design |
| `boss_white_elk_attack` | impact / soil | 0.906 | – / – | 716–843 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `boss_white_elk_contact` | impact / soil | 0.65 | – / – | 759–796 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `boss_white_elk_stagger` | grains / soil | 0.6 | – / – | 3628–3907 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_white_elk_phase_change` | steam_glass / soil | 1.5 | – / – | 4105–4365 | Air rise + resonant glass tail | Engineering estimate; original fictional material design |
| `boss_white_elk_calmed` | grains / soil | 1.05 | – / – | 3324–4044 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `boss_white_elk_victory` | music / wood | 2.7 | – / – | 132–133 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_white_elk_call` | voice / air | 2.1 | 110.4–274.5 + secondary 1426 / 450, 950, 1800 | 333–408 | Pulses, glottal jitter/shimmer, attack 25ms, release up to 120ms | Reby et al., wapiti biphonation ~145/1426 Hz; formants estimated |
| `boss_white_elk_music_1` | music / wood | 4.8 | – / – | 127–128 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_white_elk_music_2` | music / wood | 4.8 | – / – | 216–228 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `boss_white_elk_music_3` | music / wood | 4.8 | – / – | 129–141 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `attack_telegraph` | telegraph / air | 1.2 | – / – | 1439–1711 | Rising noise and short material contact | Engineering estimate; original fictional material design |
| `space_cave` | ir / air | 1.8 | – / – | 3805–4739 | Early reflections + exponentially decaying tail | Engineering estimate; original fictional material design |
| `space_mine_tunnel` | ir / air | 1.2 | – / – | 3895–5275 | Early reflections + exponentially decaying tail | Engineering estimate; original fictional material design |
| `space_flooded_shrine` | ir / air | 2.2 | – / – | 3989–5392 | Early reflections + exponentially decaying tail | Engineering estimate; original fictional material design |
| `space_mangrove` | ir / air | 0.55 | – / – | 5668–6201 | Early reflections + exponentially decaying tail | Engineering estimate; original fictional material design |
| `space_galleon_hold` | ir / air | 0.8 | – / – | 5252–6155 | Early reflections + exponentially decaying tail | Engineering estimate; original fictional material design |
| `space_gorge` | ir / air | 1.7 | – / – | 4014–4744 | Early reflections + exponentially decaying tail | Engineering estimate; original fictional material design |
| `quest_accept` | grains / paper | 0.45 | – / – | 5150–5438 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `quest_step` | impact / wood | 0.32 | – / – | 515–615 | Modal decay + fast noise transient | Engineering estimate; original fictional material design |
| `quest_complete` | music / wood | 2.2 | – / – | 143–145 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |
| `journal_page` | grains / paper | 0.72 | – / – | 5108–5358 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `journal_ink` | grains / paper | 0.42 | – / – | 5124–5585 | Short irregular grains + decaying noise | Engineering estimate; original fictional material design |
| `lantern_ignite` | steam_glass / glass | 2.8 | – / – | 3961–4177 | Air rise + resonant glass tail | Engineering estimate; original fictional material design |
| `family_joy` | music / wood | 2.7 | – / – | 142–143 | Bowed delay line, body resonators, breath, modal percussion | Engineering estimate; original fictional material design |

## Playback / acceptance
- A3 worker transfers Float32Array, no live synchronous synthesis. Cache capped at 2.8 MB PCM (half in battery saver). A3 reuses existing VoicePool and master limiter; no second AudioContext. Voices: bosses priority 5, telegraph 4, mobs 2, quest UI 3, music 0.
- IR at actual AudioContext sampleRate; two convolver wet sends crossfade. B1 supplies occlusion classification and Doppler ratio; no invented collision/AI logic.
- Native audio sample peak target −15.5 dBFS; isolated preview measurement 4× polyphase oversampled peak −13.0734 dBFS max; approximate 400 ms padded integrated loudness max −25.6952 LUFS. This is not hardware output/ITU-certified true peak. No published numeric LUFS target found in base AUDIO.md; −24 LUFS and −12 dBFS are conservative local validation bounds.
- Node test (seed 17) all 780 variants: zero failures in engineering bands. Sample rate 48 kHz for IR. Independent F0 estimator operates on 900 Hz low-passed voice (primary source only).
- Modelled strings, wind instruments and membrane percussion are physically inspired approximations, not real recordings. Artistic realism and species recognition remain subjective acceptance items.
- Boss phase stems are 4.8 s short repeating motifs, not full orchestral compositions. Exact attack mapping and timing require B1 and the missing story file.
- See docs/g5/a3-metrics.csv and a3-preview-metrics.csv for raw measurements.

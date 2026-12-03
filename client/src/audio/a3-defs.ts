export type A3Category='Mobs'|'Bosses'|'Telegraph'|'Spaces'|'Quest UI'|'Boss music';
export type A3Kind='voice'|'wind'|'grains'|'impact'|'water'|'swarm'|'clicks'|'steam_glass'|'telegraph'|'ir'|'music';
export interface A3Spec {category:A3Category;kind:A3Kind;seconds:number;base:number;end:number;formants:readonly number[];material:string;gain:number;priority:number;radius:number;restricted:boolean;source:string;centroid:readonly [number,number];f0:readonly [number,number]|null;pulses?:number;second_source?:number;theme?:number;layer?:number;echo?:number;}
export const A3_SPECS = {
 "mist_wisp_breath": {
  "category": "Mobs",
  "kind": "wind",
  "seconds": 0.95,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "air",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "mist_wisp_dissolve": {
  "category": "Mobs",
  "kind": "steam_glass",
  "seconds": 1.08,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "glass",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "shadow_leaper_cloth": {
  "category": "Mobs",
  "kind": "grains",
  "seconds": 0.45,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "shadow_leaper_land": {
  "category": "Mobs",
  "kind": "impact",
  "seconds": 0.32,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "light_eater_extinguish": {
  "category": "Mobs",
  "kind": "steam_glass",
  "seconds": 0.58,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "light_eater_suction": {
  "category": "Mobs",
  "kind": "water",
  "seconds": 0.7,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "mud",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "murk_slug_slurp": {
  "category": "Mobs",
  "kind": "water",
  "seconds": 0.55,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "mud",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "murk_guardian_step": {
  "category": "Mobs",
  "kind": "impact",
  "seconds": 0.6,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "stone",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "murk_guardian_wood_crack": {
  "category": "Mobs",
  "kind": "grains",
  "seconds": 0.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "murk_guardian_groan": {
  "category": "Mobs",
  "kind": "voice",
  "seconds": 0.95,
  "base": 61,
  "end": 82,
  "formants": [
   240,
   520,
   980
  ],
  "material": "air",
  "gain": 0.22,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   30,
   6500
  ],
  "f0": [
   48.8,
   100.0
  ]
 },
 "murk_swarm_buzz": {
  "category": "Mobs",
  "kind": "swarm",
  "seconds": 2.2,
  "base": 400,
  "end": 700,
  "formants": [],
  "material": "air",
  "gain": 0.22,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "mosquito",
  "centroid": [
   30,
   6500
  ],
  "f0": null
 },
 "touched_wolf_growl": {
  "category": "Mobs",
  "kind": "voice",
  "seconds": 0.6,
  "base": 80,
  "end": 120,
  "formants": [
   380,
   780,
   1500
  ],
  "material": "air",
  "gain": 0.25,
  "priority": 2,
  "radius": 16,
  "restricted": true,
  "source": "design",
  "centroid": [
   30,
   6500
  ],
  "f0": [
   64.0,
   146.4
  ]
 },
 "touched_wolf_howl": {
  "category": "Mobs",
  "kind": "voice",
  "seconds": 2.6,
  "base": 270,
  "end": 520,
  "formants": [
   680,
   1250,
   2300
  ],
  "material": "air",
  "gain": 0.25,
  "priority": 2,
  "radius": 16,
  "restricted": true,
  "source": "wolf",
  "centroid": [
   30,
   6500
  ],
  "f0": [
   216.0,
   634.4
  ]
 },
 "touched_wolf_bark": {
  "category": "Mobs",
  "kind": "voice",
  "seconds": 0.32,
  "base": 165,
  "end": 250,
  "formants": [
   650,
   1200,
   2300
  ],
  "material": "air",
  "gain": 0.25,
  "priority": 2,
  "radius": 16,
  "restricted": true,
  "source": "design",
  "centroid": [
   30,
   6500
  ],
  "f0": [
   132.0,
   305.0
  ]
 },
 "touched_wolf_breath": {
  "category": "Mobs",
  "kind": "wind",
  "seconds": 0.55,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "air",
  "gain": 0.2,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "touched_boar_grunt": {
  "category": "Mobs",
  "kind": "voice",
  "seconds": 0.55,
  "base": 60,
  "end": 100,
  "formants": [
   450,
   980,
   1800
  ],
  "material": "air",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "boar",
  "pulses": 3,
  "centroid": [
   30,
   6500
  ],
  "f0": [
   48.0,
   122.0
  ]
 },
 "touched_boar_squeal": {
  "category": "Mobs",
  "kind": "voice",
  "seconds": 0.95,
  "base": 440,
  "end": 720,
  "formants": [
   850,
   1700,
   2800
  ],
  "material": "air",
  "gain": 0.22,
  "priority": 2,
  "radius": 16,
  "restricted": true,
  "source": "design",
  "centroid": [
   30,
   6500
  ],
  "f0": [
   352.0,
   878.4
  ]
 },
 "touched_boar_snort": {
  "category": "Mobs",
  "kind": "wind",
  "seconds": 0.48,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "touched_raven_caw": {
  "category": "Mobs",
  "kind": "voice",
  "seconds": 0.62,
  "base": 170,
  "end": 250,
  "formants": [
   680,
   1450,
   2300
  ],
  "material": "air",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "pulses": 3,
  "centroid": [
   30,
   6500
  ],
  "f0": [
   136.0,
   305.0
  ]
 },
 "touched_raccoon_chitter": {
  "category": "Mobs",
  "kind": "voice",
  "seconds": 0.65,
  "base": 290,
  "end": 500,
  "formants": [
   1100,
   2350,
   3300
  ],
  "material": "air",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "pulses": 6,
  "centroid": [
   30,
   6500
  ],
  "f0": [
   232.0,
   610.0
  ]
 },
 "touched_pike_rush": {
  "category": "Mobs",
  "kind": "water",
  "seconds": 0.6,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "water",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "touched_pike_splash": {
  "category": "Mobs",
  "kind": "water",
  "seconds": 0.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "water",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "touched_gator_hiss": {
  "category": "Mobs",
  "kind": "wind",
  "seconds": 0.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.23,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "touched_gator_bellow": {
  "category": "Mobs",
  "kind": "voice",
  "seconds": 1.8,
  "base": 42,
  "end": 65,
  "formants": [
   240,
   500,
   940
  ],
  "material": "air",
  "gain": 0.22,
  "priority": 2,
  "radius": 16,
  "restricted": true,
  "source": "gator",
  "centroid": [
   30,
   6500
  ],
  "f0": [
   33.6,
   79.3
  ]
 },
 "touched_eel_discharge": {
  "category": "Mobs",
  "kind": "grains",
  "seconds": 0.38,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "glass",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "touched_eel_swim": {
  "category": "Mobs",
  "kind": "water",
  "seconds": 0.48,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "water",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "cave_bat_click": {
  "category": "Mobs",
  "kind": "clicks",
  "seconds": 0.5,
  "base": 2600,
  "end": 4400,
  "formants": [],
  "material": "air",
  "gain": 0.2,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   30,
   6500
  ],
  "f0": null
 },
 "cave_bat_wing": {
  "category": "Mobs",
  "kind": "grains",
  "seconds": 0.55,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "ore_beetle_chirrup": {
  "category": "Mobs",
  "kind": "clicks",
  "seconds": 0.7,
  "base": 1300,
  "end": 2400,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   30,
   6500
  ],
  "f0": null
 },
 "ore_beetle_shell": {
  "category": "Mobs",
  "kind": "impact",
  "seconds": 0.3,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "stone",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "murk_mole_dig": {
  "category": "Mobs",
  "kind": "grains",
  "seconds": 0.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "soil",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "murk_mole_fall": {
  "category": "Mobs",
  "kind": "grains",
  "seconds": 0.65,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "stone",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "harvestman_spider_feet": {
  "category": "Mobs",
  "kind": "grains",
  "seconds": 0.5,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "harvestman_spider_silk": {
  "category": "Mobs",
  "kind": "grains",
  "seconds": 0.6,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "artel_scout_step": {
  "category": "Mobs",
  "kind": "impact",
  "seconds": 0.32,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "artel_scout_gear": {
  "category": "Mobs",
  "kind": "grains",
  "seconds": 0.42,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "artel_thug_step": {
  "category": "Mobs",
  "kind": "impact",
  "seconds": 0.32,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "artel_thug_gear": {
  "category": "Mobs",
  "kind": "grains",
  "seconds": 0.42,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "artel_archer_step": {
  "category": "Mobs",
  "kind": "impact",
  "seconds": 0.32,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "artel_archer_gear": {
  "category": "Mobs",
  "kind": "grains",
  "seconds": 0.42,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "artel_arsonist_step": {
  "category": "Mobs",
  "kind": "impact",
  "seconds": 0.32,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "artel_arsonist_gear": {
  "category": "Mobs",
  "kind": "grains",
  "seconds": 0.42,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "artel_drover_step": {
  "category": "Mobs",
  "kind": "impact",
  "seconds": 0.32,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "artel_drover_gear": {
  "category": "Mobs",
  "kind": "grains",
  "seconds": 0.42,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 2,
  "radius": 16,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_il_telegraph": {
  "category": "Bosses",
  "kind": "telegraph",
  "seconds": 1.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "water",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_il_attack": {
  "category": "Bosses",
  "kind": "water",
  "seconds": 0.75,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "water",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_il_contact": {
  "category": "Bosses",
  "kind": "water",
  "seconds": 0.65,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "water",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_il_stagger": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 0.6,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "water",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_il_phase_change": {
  "category": "Bosses",
  "kind": "steam_glass",
  "seconds": 1.5,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "water",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_il_calmed": {
  "category": "Bosses",
  "kind": "water",
  "seconds": 1.05,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "water",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_il_victory": {
  "category": "Bosses",
  "kind": "music",
  "seconds": 2.7,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "theme": 0,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_il_music_1": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 0,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_il_music_2": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 0,
  "layer": 1,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_il_music_3": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 0,
  "layer": 2,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_tinnik_telegraph": {
  "category": "Bosses",
  "kind": "telegraph",
  "seconds": 1.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "mud",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_tinnik_attack": {
  "category": "Bosses",
  "kind": "water",
  "seconds": 0.763,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "mud",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_tinnik_contact": {
  "category": "Bosses",
  "kind": "water",
  "seconds": 0.65,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "mud",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_tinnik_stagger": {
  "category": "Bosses",
  "kind": "water",
  "seconds": 0.6,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "mud",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_tinnik_phase_change": {
  "category": "Bosses",
  "kind": "steam_glass",
  "seconds": 1.5,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "mud",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_tinnik_calmed": {
  "category": "Bosses",
  "kind": "water",
  "seconds": 1.05,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "mud",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_tinnik_victory": {
  "category": "Bosses",
  "kind": "music",
  "seconds": 2.7,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "theme": 1,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_tinnik_music_1": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 1,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_tinnik_music_2": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 1,
  "layer": 1,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_tinnik_music_3": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 1,
  "layer": 2,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_breakwood_telegraph": {
  "category": "Bosses",
  "kind": "telegraph",
  "seconds": 1.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_breakwood_attack": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.776,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_breakwood_contact": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.65,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_breakwood_stagger": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 0.6,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_breakwood_phase_change": {
  "category": "Bosses",
  "kind": "steam_glass",
  "seconds": 1.5,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_breakwood_calmed": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 1.05,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_breakwood_victory": {
  "category": "Bosses",
  "kind": "music",
  "seconds": 2.7,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "theme": 2,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_breakwood_music_1": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 2,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_breakwood_music_2": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 2,
  "layer": 1,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_breakwood_music_3": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 2,
  "layer": 2,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_thorn_queen_telegraph": {
  "category": "Bosses",
  "kind": "telegraph",
  "seconds": 1.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_thorn_queen_attack": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 0.789,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_thorn_queen_contact": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.65,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_thorn_queen_stagger": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 0.6,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_thorn_queen_phase_change": {
  "category": "Bosses",
  "kind": "steam_glass",
  "seconds": 1.5,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_thorn_queen_calmed": {
  "category": "Bosses",
  "kind": "wind",
  "seconds": 1.05,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_thorn_queen_victory": {
  "category": "Bosses",
  "kind": "music",
  "seconds": 2.7,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "theme": 3,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_thorn_queen_music_1": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 3,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_thorn_queen_music_2": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 3,
  "layer": 1,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_thorn_queen_music_3": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 3,
  "layer": 2,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_murk_guardian_telegraph": {
  "category": "Bosses",
  "kind": "telegraph",
  "seconds": 1.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "stone",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_murk_guardian_attack": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.802,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "stone",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_murk_guardian_contact": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.65,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "stone",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_murk_guardian_stagger": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 0.6,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "stone",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_murk_guardian_phase_change": {
  "category": "Bosses",
  "kind": "steam_glass",
  "seconds": 1.5,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "stone",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_murk_guardian_calmed": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 1.05,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "stone",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_murk_guardian_victory": {
  "category": "Bosses",
  "kind": "music",
  "seconds": 2.7,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "theme": 4,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_murk_guardian_music_1": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 4,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_murk_guardian_music_2": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 4,
  "layer": 1,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_murk_guardian_music_3": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 4,
  "layer": 2,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_artel_golem_telegraph": {
  "category": "Bosses",
  "kind": "telegraph",
  "seconds": 1.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_artel_golem_attack": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.815,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_artel_golem_contact": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.65,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_artel_golem_stagger": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 0.6,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_artel_golem_phase_change": {
  "category": "Bosses",
  "kind": "steam_glass",
  "seconds": 1.5,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_artel_golem_calmed": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 1.05,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_artel_golem_victory": {
  "category": "Bosses",
  "kind": "music",
  "seconds": 2.7,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "theme": 5,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_artel_golem_drill": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 1.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 32,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_artel_golem_music_1": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 5,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_artel_golem_music_2": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 5,
  "layer": 1,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_artel_golem_music_3": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 5,
  "layer": 2,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_python_king_telegraph": {
  "category": "Bosses",
  "kind": "telegraph",
  "seconds": 1.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "water",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_python_king_attack": {
  "category": "Bosses",
  "kind": "water",
  "seconds": 0.828,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "water",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_python_king_contact": {
  "category": "Bosses",
  "kind": "water",
  "seconds": 0.65,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "water",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_python_king_stagger": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 0.6,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "water",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_python_king_phase_change": {
  "category": "Bosses",
  "kind": "steam_glass",
  "seconds": 1.5,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "water",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_python_king_calmed": {
  "category": "Bosses",
  "kind": "water",
  "seconds": 1.05,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "water",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_python_king_victory": {
  "category": "Bosses",
  "kind": "music",
  "seconds": 2.7,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "theme": 6,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_python_king_hiss": {
  "category": "Bosses",
  "kind": "wind",
  "seconds": 1.1,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.24,
  "priority": 5,
  "radius": 28,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_python_king_music_1": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 6,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_python_king_music_2": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 6,
  "layer": 1,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_python_king_music_3": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 6,
  "layer": 2,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_hermit_crab_telegraph": {
  "category": "Bosses",
  "kind": "telegraph",
  "seconds": 1.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_hermit_crab_attack": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.841,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_hermit_crab_contact": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.65,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_hermit_crab_stagger": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 0.6,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_hermit_crab_phase_change": {
  "category": "Bosses",
  "kind": "steam_glass",
  "seconds": 1.5,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_hermit_crab_calmed": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 1.05,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_hermit_crab_victory": {
  "category": "Bosses",
  "kind": "music",
  "seconds": 2.7,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "theme": 7,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_hermit_crab_music_1": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 7,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_hermit_crab_music_2": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 7,
  "layer": 1,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_hermit_crab_music_3": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 7,
  "layer": 2,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_captain_soot_telegraph": {
  "category": "Bosses",
  "kind": "telegraph",
  "seconds": 1.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_captain_soot_attack": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.854,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_captain_soot_contact": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.65,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_captain_soot_stagger": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 0.6,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_captain_soot_phase_change": {
  "category": "Bosses",
  "kind": "steam_glass",
  "seconds": 1.5,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_captain_soot_calmed": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 1.05,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_captain_soot_victory": {
  "category": "Bosses",
  "kind": "music",
  "seconds": 2.7,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "theme": 8,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_captain_soot_laugh": {
  "category": "Bosses",
  "kind": "voice",
  "seconds": 0.8,
  "base": 105,
  "end": 165,
  "formants": [
   450,
   1100,
   2200
  ],
  "material": "air",
  "gain": 0.24,
  "priority": 5,
  "radius": 24,
  "restricted": false,
  "source": "design",
  "pulses": 4,
  "centroid": [
   30,
   6500
  ],
  "f0": [
   84.0,
   201.3
  ]
 },
 "boss_captain_soot_music_1": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 8,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_captain_soot_music_2": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 8,
  "layer": 1,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_captain_soot_music_3": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 8,
  "layer": 2,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_soot_murk_telegraph": {
  "category": "Bosses",
  "kind": "telegraph",
  "seconds": 1.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_soot_murk_attack": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.867,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_soot_murk_contact": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.65,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_soot_murk_stagger": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 0.6,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_soot_murk_phase_change": {
  "category": "Bosses",
  "kind": "steam_glass",
  "seconds": 1.5,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_soot_murk_calmed": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 1.05,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "metal",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_soot_murk_victory": {
  "category": "Bosses",
  "kind": "music",
  "seconds": 2.7,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "theme": 9,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_soot_murk_laugh": {
  "category": "Bosses",
  "kind": "voice",
  "seconds": 0.8,
  "base": 105,
  "end": 165,
  "formants": [
   450,
   1100,
   2200
  ],
  "material": "air",
  "gain": 0.24,
  "priority": 5,
  "radius": 24,
  "restricted": false,
  "source": "design",
  "pulses": 4,
  "centroid": [
   30,
   6500
  ],
  "f0": [
   84.0,
   201.3
  ]
 },
 "boss_soot_murk_music_1": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 9,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_soot_murk_music_2": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 9,
  "layer": 1,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_soot_murk_music_3": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 9,
  "layer": 2,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_dark_deer_telegraph": {
  "category": "Bosses",
  "kind": "telegraph",
  "seconds": 1.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_dark_deer_attack": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.88,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_dark_deer_contact": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.65,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_dark_deer_stagger": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 0.6,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_dark_deer_phase_change": {
  "category": "Bosses",
  "kind": "steam_glass",
  "seconds": 1.5,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_dark_deer_calmed": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 1.05,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_dark_deer_victory": {
  "category": "Bosses",
  "kind": "music",
  "seconds": 2.7,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "theme": 10,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_dark_deer_call": {
  "category": "Bosses",
  "kind": "voice",
  "seconds": 2.1,
  "base": 138,
  "end": 225,
  "formants": [
   450,
   950,
   1800
  ],
  "material": "air",
  "gain": 0.25,
  "priority": 5,
  "radius": 42,
  "restricted": true,
  "source": "elk",
  "second_source": 1426,
  "centroid": [
   30,
   6500
  ],
  "f0": [
   110.4,
   274.5
  ]
 },
 "boss_dark_deer_music_1": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 10,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_dark_deer_music_2": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 10,
  "layer": 1,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_dark_deer_music_3": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 10,
  "layer": 2,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_squall_telegraph": {
  "category": "Bosses",
  "kind": "telegraph",
  "seconds": 1.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "air",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_squall_attack": {
  "category": "Bosses",
  "kind": "wind",
  "seconds": 0.893,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "air",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_squall_contact": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.65,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "air",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_squall_stagger": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 0.6,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "air",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_squall_phase_change": {
  "category": "Bosses",
  "kind": "steam_glass",
  "seconds": 1.5,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "air",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_squall_calmed": {
  "category": "Bosses",
  "kind": "wind",
  "seconds": 1.05,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "air",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_squall_victory": {
  "category": "Bosses",
  "kind": "music",
  "seconds": 2.7,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "theme": 11,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_squall_call": {
  "category": "Bosses",
  "kind": "voice",
  "seconds": 1.4,
  "base": 380,
  "end": 680,
  "formants": [
   1100,
   1900,
   3000
  ],
  "material": "air",
  "gain": 0.22,
  "priority": 5,
  "radius": 42,
  "restricted": true,
  "source": "design",
  "centroid": [
   30,
   6500
  ],
  "f0": [
   304.0,
   829.6
  ]
 },
 "boss_squall_music_1": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 11,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_squall_music_2": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 11,
  "layer": 1,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_squall_music_3": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 11,
  "layer": 2,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_white_elk_telegraph": {
  "category": "Bosses",
  "kind": "telegraph",
  "seconds": 1.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "soil",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_white_elk_attack": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.906,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "soil",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_white_elk_contact": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.65,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "soil",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_white_elk_stagger": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 0.6,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "soil",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_white_elk_phase_change": {
  "category": "Bosses",
  "kind": "steam_glass",
  "seconds": 1.5,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "soil",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_white_elk_calmed": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 1.05,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "soil",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_white_elk_victory": {
  "category": "Bosses",
  "kind": "music",
  "seconds": 2.7,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 5,
  "radius": 38,
  "restricted": false,
  "source": "design",
  "theme": 12,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_white_elk_call": {
  "category": "Bosses",
  "kind": "voice",
  "seconds": 2.1,
  "base": 138,
  "end": 225,
  "formants": [
   450,
   950,
   1800
  ],
  "material": "air",
  "gain": 0.25,
  "priority": 5,
  "radius": 42,
  "restricted": true,
  "source": "elk",
  "second_source": 1426,
  "centroid": [
   30,
   6500
  ],
  "f0": [
   110.4,
   274.5
  ]
 },
 "boss_white_elk_music_1": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 12,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_white_elk_music_2": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 12,
  "layer": 1,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "boss_white_elk_music_3": {
  "category": "Boss music",
  "kind": "music",
  "seconds": 4.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.2,
  "priority": 0,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 12,
  "layer": 2,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 },
 "attack_telegraph": {
  "category": "Telegraph",
  "kind": "telegraph",
  "seconds": 1.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "air",
  "gain": 0.35,
  "priority": 4,
  "radius": 28,
  "restricted": false,
  "source": "design",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "space_cave": {
  "category": "Spaces",
  "kind": "ir",
  "seconds": 1.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "air",
  "gain": 0.22,
  "priority": 1,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "echo": 0.028,
  "centroid": [
   20,
   7000
  ],
  "f0": null
 },
 "space_mine_tunnel": {
  "category": "Spaces",
  "kind": "ir",
  "seconds": 1.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "air",
  "gain": 0.22,
  "priority": 1,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "echo": 0.065,
  "centroid": [
   20,
   7000
  ],
  "f0": null
 },
 "space_flooded_shrine": {
  "category": "Spaces",
  "kind": "ir",
  "seconds": 2.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "air",
  "gain": 0.22,
  "priority": 1,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "echo": 0.045,
  "centroid": [
   20,
   7000
  ],
  "f0": null
 },
 "space_mangrove": {
  "category": "Spaces",
  "kind": "ir",
  "seconds": 0.55,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "air",
  "gain": 0.22,
  "priority": 1,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "echo": 0.018,
  "centroid": [
   20,
   7000
  ],
  "f0": null
 },
 "space_galleon_hold": {
  "category": "Spaces",
  "kind": "ir",
  "seconds": 0.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "air",
  "gain": 0.22,
  "priority": 1,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "echo": 0.021,
  "centroid": [
   20,
   7000
  ],
  "f0": null
 },
 "space_gorge": {
  "category": "Spaces",
  "kind": "ir",
  "seconds": 1.7,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "air",
  "gain": 0.22,
  "priority": 1,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "echo": 0.12,
  "centroid": [
   20,
   7000
  ],
  "f0": null
 },
 "quest_accept": {
  "category": "Quest UI",
  "kind": "grains",
  "seconds": 0.45,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "paper",
  "gain": 0.35,
  "priority": 3,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 3,
  "layer": 0,
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "quest_step": {
  "category": "Quest UI",
  "kind": "impact",
  "seconds": 0.32,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.35,
  "priority": 3,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 3,
  "layer": 0,
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "quest_complete": {
  "category": "Quest UI",
  "kind": "music",
  "seconds": 2.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.35,
  "priority": 3,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 3,
  "layer": 0,
  "centroid": [
   20,
   22000
  ],
  "f0": null
 },
 "journal_page": {
  "category": "Quest UI",
  "kind": "grains",
  "seconds": 0.72,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "paper",
  "gain": 0.35,
  "priority": 3,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 3,
  "layer": 0,
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "journal_ink": {
  "category": "Quest UI",
  "kind": "grains",
  "seconds": 0.42,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "paper",
  "gain": 0.35,
  "priority": 3,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 3,
  "layer": 0,
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "lantern_ignite": {
  "category": "Quest UI",
  "kind": "steam_glass",
  "seconds": 2.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "glass",
  "gain": 0.35,
  "priority": 3,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 3,
  "layer": 0,
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "family_joy": {
  "category": "Quest UI",
  "kind": "music",
  "seconds": 2.7,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.35,
  "priority": 3,
  "radius": 0,
  "restricted": false,
  "source": "design",
  "theme": 3,
  "layer": 0,
  "centroid": [
   20,
   4500
  ],
  "f0": null
 }
 ,

 "boss_mirror_keeper_telegraph": {
  "category": "Bosses",
  "kind": "telegraph",
  "seconds": 1.3,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "glass",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_mirror_keeper_attack": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "glass",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_mirror_keeper_contact": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.42,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "glass",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_mirror_keeper_stagger": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 0.85,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "glass",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_mirror_keeper_phase_change": {
  "category": "Bosses",
  "kind": "steam_glass",
  "seconds": 1.9,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "glass",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_mirror_keeper_calmed": {
  "category": "Bosses",
  "kind": "steam_glass",
  "seconds": 2.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "glass",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_mirror_keeper_victory": {
  "category": "Bosses",
  "kind": "steam_glass",
  "seconds": 2.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "glass",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_mirror_keeper_mirror_turn": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 0.65,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "glass",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_mirror_keeper_mirror_clear": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 1.1,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "glass",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_lost_lights_turtle_telegraph": {
  "category": "Bosses",
  "kind": "telegraph",
  "seconds": 1.4,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_lost_lights_turtle_attack": {
  "category": "Bosses",
  "kind": "water",
  "seconds": 1.1,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "water",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_lost_lights_turtle_contact": {
  "category": "Bosses",
  "kind": "impact",
  "seconds": 0.65,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_lost_lights_turtle_stagger": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 0.9,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_lost_lights_turtle_phase_change": {
  "category": "Bosses",
  "kind": "wind",
  "seconds": 1.8,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "air",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_lost_lights_turtle_calmed": {
  "category": "Bosses",
  "kind": "wind",
  "seconds": 2.4,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "air",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_lost_lights_turtle_victory": {
  "category": "Bosses",
  "kind": "water",
  "seconds": 2.0,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "water",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_lost_lights_turtle_breath": {
  "category": "Bosses",
  "kind": "wind",
  "seconds": 2.6,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "air",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_lost_lights_turtle_shell_creak": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 1.5,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "wood",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_lost_lights_turtle_moss_rustle": {
  "category": "Bosses",
  "kind": "grains",
  "seconds": 0.85,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "cloth",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 },
 "boss_lost_lights_turtle_water_wash": {
  "category": "Bosses",
  "kind": "water",
  "seconds": 2.2,
  "base": 0,
  "end": 0,
  "formants": [],
  "material": "water",
  "gain": 0.4,
  "priority": 3,
  "radius": 24,
  "restricted": false,
  "source": "original procedural material model; not a recording",
  "centroid": [
   20,
   9000
  ],
  "f0": null
 }
} as const satisfies Record<string,A3Spec>;
export type A3SoundId=keyof typeof A3_SPECS;
export const A3_IDS=Object.keys(A3_SPECS) as A3SoundId[];
export const A3_VARIANTS=4;
export const A3_CATEGORIES=['Mobs','Bosses','Telegraph','Spaces','Quest UI','Boss music'] as const;
export function specFor(id:A3SoundId):A3Spec{return A3_SPECS[id];}

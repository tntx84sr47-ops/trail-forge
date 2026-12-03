#!/usr/bin/env python3
"""Generates data/bosses.json (B1 stage 2) from data/art-manifest/bosses.json + the story notes. Run from repo root."""
import json
art = {b['id']: b for b in json.load(open('data/art-manifest/bosses.json'))['bosses']}
# id: (calm, hp, walk, sight, driver, quest, note)
T = {
 'boss_il': (260, 700, 0, 30, 'story', 'ch2_net', 'Driven by shared/story.ts (boat + net stations). Listed for art/sound parity only.'),
 'boss_tinnik': (280, 760, 1.6, 30, 'combat', 'ch3_shrine', 'Mud giant of the Moon Grotto; sink circles, mud wave strip.'),
 'boss_breakwood': (300, 820, 3.2, 26, 'combat', 'ch5_breakwood', 'Charges in a line (stagger into a tree); trap from the quest helps.'),
 'boss_thorn_queen': (300, 800, 1.2, 28, 'combat', 'ch6_roots', 'Root-cave queen; light the glow-mushrooms to weaken the spores.'),
 'boss_murk_guardian': (360, 900, 1.2, 30, 'combat', None, 'Needs two light sources on it for 10 s (calm x2 while lit).'),
 'boss_artel_golem': (340, 900, 1.4, 28, 'combat', 'ch9_mines', 'Rock golem of the mines; cores become moonstone.'),
 'boss_python_king': (300, 760, 2.4, 26, 'combat', 'ch12_invasive', 'Water lunge strip; slow on land.'),
 'boss_hermit_crab': (320, 820, 1.4, 22, 'combat', 'ch13_galleon', 'Family: offer a shell (calm path); Hardcore: fight.'),
 'boss_captain_soot': (300, 700, 3.0, 30, 'combat', 'ch14_lighthouse', 'Chase on walls; 3 net catches finish it (stagger x3).'),
 'boss_soot_murk': (320, 760, 2.0, 30, 'combat', 'ch15_sink', 'Family: rescue by light, never harmed; Hardcore: fight then choice.'),
 'boss_dark_deer': (400, 1000, 2.6, 34, 'combat', 'ch16_deer', 'Finale; calm by moonlight, the Moon Deer is healed, not killed.'),
 'boss_squall': (300, 800, 3.0, 40, 'combat', None, 'Storm bird; dive strip, storm ring.'),
 'boss_white_elk': (320, 840, 2.4, 34, 'combat', None, 'Mountain guardian; calm, never slain.'),
 'boss_mirror_keeper': (240, 0, 0.6, 30, 'puzzle', None, 'Mirror puzzle boss (no attacks): turn reflected light onto it.'),
 'boss_lost_lights_turtle': (240, 0, 0.5, 30, 'puzzle', None, 'Gentle giant; return 5 lost lights (no attacks).'),
}
FAT = [16, 22, 28]; DMG = [12, 18, 24]; TELE = [2.2, 2.0, 1.8]; REC = [2.2, 1.8, 1.5]
out = []
for bid, (calm, hp, walk, sight, driver, quest, note) in T.items():
    a = art[bid]; h = a['height']
    attacks = []
    for i, at in enumerate(a['attacks']):
        r = round(max(2.0, h * 0.8), 1) if at['shape'] != 'strip' else round(max(2.0, h * 0.5), 1)
        ln = round(max(4.0, h * 1.6), 1)
        attacks.append({'id': at['id'], 'shape': at['shape'], 'radius': r, 'length': ln, 'angle': round(1.2 + 0.1*i, 2),
                        'range': round(ln * 0.8 if at['shape'] != 'circle' else r + 1.5, 1),
                        'fatigue': FAT[i], 'dmg': DMG[i], 'tele': TELE[i], 'teleHC': round(TELE[i] * 0.5, 2), 'recover': REC[i], 'fromPhase': i + 1})
    out.append({'id': bid, 'driver': driver, 'quest': quest, 'height': h, 'calm': calm, 'hp': hp, 'walk': walk, 'sight': sight,
                'arena': 32, 'phases': [0.66, 0.33], 'staggerSec': 2.5, 'staggerMul': 2, 'phaseSec': 2.0, 'attacks': attacks, 'notes': note})
json.dump({'version': 1, 'rules': 'Family: calm bar, hits add tiredness, never health. Hardcore: hp. Phase thresholds on the bar fraction; a phase change gives 2 s of calm. Net/lasso stagger = x2 damage for 2.5 s. Puzzle bosses have no attacks.', 'bosses': out}, open('data/bosses.json', 'w'), ensure_ascii=False, indent=1)
print(len(out))

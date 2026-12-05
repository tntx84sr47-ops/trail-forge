#!/usr/bin/env python3
"""Generates the flat SVG item icons in client/public/icons (original art, CC0)."""
import os
OUT = os.path.join(os.path.dirname(__file__), '..', 'client', 'public', 'icons')
O = '#2b2118'  # outline
def svg(body):
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" stroke="%s" stroke-width="3" '
            'stroke-linecap="round" stroke-linejoin="round">%s</svg>\n' % (O, body))
def handle(x1, y1, x2, y2, w=5): return f'<path d="M{x1} {y1} L{x2} {y2}" stroke="#8a5a2b" stroke-width="{w+3}"/><path d="M{x1} {y1} L{x2} {y2}" stroke="#c28a4a" stroke-width="{w-1}"/>'
I = {}
I['axe'] = handle(18,54,42,22) + '<path d="M34 12 L54 20 L48 36 L38 30 Z" fill="#b8c2cc"/><path d="M40 16 L48 30" stroke="#e6edf2" stroke-width="2"/>'
I['pick'] = handle(20,54,38,20) + '<path d="M10 24 Q32 2 56 22 Q36 14 10 24 Z" fill="#b8c2cc"/>'
I['sickle'] = handle(16,56,30,36) + '<path d="M30 36 Q14 26 24 12 Q46 6 54 24 Q40 14 34 24 Z" fill="#cfd8df"/>'
I['dart_rifle'] = '<path d="M8 50 L50 16" stroke="#6b4a2a" stroke-width="9"/><path d="M8 50 L50 16" stroke="#b98a52" stroke-width="5"/><path d="M18 42 L21 46 M30 32 L33 36 M41 23 L44 27" stroke="#4a3420" stroke-width="2.5"/><path d="M52 14 L60 7" stroke="#9aa3a8" stroke-width="2"/><path d="M58 5 L62 3 L60 9 Z" fill="#7fb3e0" stroke-width="1.5"/>'  # B1: blowpipe with a sleep dart (no firearms, CLAUDE.md)
I['net_gun'] = '<circle cx="32" cy="30" r="20" fill="#e8dcc0" fill-opacity="0.35"/><path d="M14 22 Q32 34 50 22 M12 32 Q32 44 52 32 M18 44 Q32 52 46 44 M22 12 Q28 30 22 48 M32 10 L32 50 M42 12 Q36 30 42 48" stroke="#8a6a3a" stroke-width="2"/><circle cx="14" cy="46" r="4" fill="#7a7a7a"/><circle cx="50" cy="46" r="4" fill="#7a7a7a"/><circle cx="32" cy="56" r="4" fill="#7a7a7a"/>'  # B1: hand-thrown net with stone weights
I['lasso'] = '<ellipse cx="32" cy="30" rx="18" ry="14" fill="none" stroke="#c28a4a" stroke-width="7"/><ellipse cx="32" cy="30" rx="18" ry="14" fill="none" stroke="#e0b774" stroke-width="3"/><path d="M40 42 Q50 52 38 58" stroke="#c28a4a" stroke-width="5"/><circle cx="28" cy="44" r="4" fill="#c28a4a"/>'
I['sling'] = '<path d="M16 8 L16 32 Q16 44 32 44 Q48 44 48 32 L48 8" stroke="#8a5a2b" stroke-width="7" fill="none"/><path d="M16 8 L16 32 Q16 44 32 44 Q48 44 48 32 L48 8" stroke="#c28a4a" stroke-width="3" fill="none"/><circle cx="32" cy="42" r="6" fill="#8d9aa3"/>'
I['hammer'] = handle(16,56,38,26) + '<path d="M26 12 L52 6 L56 24 L30 30 Z" fill="#8d9aa3"/><path d="M52 6 L56 24" stroke="#cfd8df" stroke-width="3"/>'
I['wood'] = '<rect x="6" y="20" width="48" height="26" rx="6" fill="#a8703a"/><ellipse cx="50" cy="33" rx="7" ry="13" fill="#d8a566"/><ellipse cx="50" cy="33" rx="3" ry="7" fill="none" stroke="#a8703a" stroke-width="2"/><path d="M12 28 L36 28 M12 38 L30 38" stroke="#7d4f25" stroke-width="2"/>'
I['stone'] = '<path d="M8 46 L14 24 L28 14 L46 18 L56 34 L50 50 L24 52 Z" fill="#9aa3a8"/><path d="M14 24 L28 30 L46 18 M28 30 L24 52 M28 30 L56 34" stroke="#6c777d" stroke-width="2"/><path d="M18 26 L28 18" stroke="#d3dadd" stroke-width="3"/>'
I['fiber'] = '<path d="M32 58 Q30 36 14 14 M32 58 Q32 32 32 8 M32 58 Q36 36 52 16" stroke="#4d9b3f" stroke-width="6" fill="none"/><path d="M32 58 Q30 36 14 14 M32 58 Q32 32 32 8 M32 58 Q36 36 52 16" stroke="#8fd16f" stroke-width="2.5" fill="none"/>'
I['meat'] = '<path d="M10 36 Q8 14 30 12 Q56 12 54 34 Q52 52 30 52 Q14 52 10 36 Z" fill="#d1545a"/><circle cx="42" cy="30" r="7" fill="#f3d6c4"/><circle cx="42" cy="30" r="3" fill="#d1545a"/><path d="M18 22 Q26 18 32 22" stroke="#f08a8f" stroke-width="3"/>'
I['hide'] = '<path d="M12 10 L26 14 L38 14 L52 10 L56 26 L48 34 L52 52 L36 48 L28 48 L12 52 L16 34 L8 26 Z" fill="#b98a58"/><path d="M26 14 L28 48 M38 14 L36 48" stroke="#8a6238" stroke-width="2" stroke-dasharray="3 4"/>'
I['scrap'] = '<circle cx="32" cy="32" r="14" fill="#8d9aa3"/><circle cx="32" cy="32" r="5" fill="#2b2118" stroke="none"/><path d="M32 8 L32 18 M32 46 L32 56 M8 32 L18 32 M46 32 L56 32 M15 15 L22 22 M42 42 L49 49 M49 15 L42 22 M22 42 L15 49" stroke="#8d9aa3" stroke-width="8"/><circle cx="32" cy="32" r="5" fill="#2b2118" stroke="none"/>'
I['seed_fiber'] = '<path d="M32 56 L32 32" stroke="#4d9b3f" stroke-width="5"/><path d="M32 40 Q14 40 12 22 Q30 20 32 38 Z" fill="#79c257"/><path d="M32 34 Q50 34 52 14 Q34 14 32 32 Z" fill="#8fd16f"/><path d="M14 56 L50 56" stroke="#7d4f25" stroke-width="5"/>'
I['bandage'] = '<rect x="6" y="22" width="52" height="20" rx="6" transform="rotate(-30 32 32)" fill="#f4e8d4"/><rect x="26" y="24" width="12" height="16" transform="rotate(-30 32 32)" fill="#e8c9a0" stroke-width="2"/><path d="M29 32 L35 32 M32 29 L32 35" stroke="#d1545a" stroke-width="3" transform="rotate(-30 32 32)"/>'
I['water_skin'] = '<path d="M24 8 L40 8 L40 16 Q54 22 52 40 Q50 58 32 58 Q14 58 12 40 Q10 22 24 16 Z" fill="#b98a58"/><rect x="24" y="4" width="16" height="8" rx="3" fill="#6b4a2a"/><path d="M32 28 Q26 36 32 42 Q38 36 32 28 Z" fill="#6fb6e8" stroke="#2b2118" stroke-width="2"/>'
I['trade_pack'] = '<path d="M8 22 L32 10 L56 22 L56 48 L32 58 L8 48 Z" fill="#c9985a"/><path d="M8 22 L32 34 L56 22 M32 34 L32 58" stroke="#8a5a2b" stroke-width="2.5"/><path d="M20 16 L44 28" stroke="#f1e2b6" stroke-width="4"/>'
I['feed'] = '<path d="M8 28 L56 28 Q54 52 32 54 Q10 52 8 28 Z" fill="#c28a4a"/><ellipse cx="32" cy="28" rx="24" ry="7" fill="#e9c37a"/><circle cx="24" cy="26" r="3" fill="#f3e2a8" stroke-width="1.5"/><circle cx="34" cy="28" r="3" fill="#f3e2a8" stroke-width="1.5"/><circle cx="42" cy="25" r="3" fill="#f3e2a8" stroke-width="1.5"/>'
I['plank'] = '<rect x="6" y="16" width="52" height="14" rx="3" fill="#d9a766"/><rect x="6" y="34" width="52" height="14" rx="3" fill="#c28a4a"/><path d="M12 22 L30 22 M16 40 L36 40" stroke="#a8703a" stroke-width="2"/><circle cx="52" cy="23" r="1.5" fill="#2b2118"/><circle cx="52" cy="41" r="1.5" fill="#2b2118"/>'
I['rope'] = '<path d="M10 46 Q10 14 34 14 Q56 14 54 34 Q52 52 30 50 Q18 48 20 36 Q22 26 32 28" stroke="#b58a52" stroke-width="9" fill="none"/><path d="M10 46 Q10 14 34 14 Q56 14 54 34 Q52 52 30 50 Q18 48 20 36 Q22 26 32 28" stroke="#e0c08a" stroke-width="4" stroke-dasharray="4 5" fill="none"/>'
I['leather'] = '<rect x="8" y="14" width="48" height="36" rx="7" fill="#9b5b32"/><path d="M14 22 L50 22 M14 42 L50 42" stroke="#d9a070" stroke-width="2.5" stroke-dasharray="4 4"/>'
I['charcoal'] = '<path d="M10 40 L18 22 L30 26 L26 44 Z" fill="#3b3b40"/><path d="M28 46 L34 18 L48 20 L50 40 Z" fill="#4a4a50"/><path d="M40 52 L46 36 L58 40 L54 54 Z" fill="#2c2c30"/><path d="M36 22 L44 24" stroke="#8a8a92" stroke-width="2.5"/>'
I['ingot'] = '<path d="M6 40 L16 22 L48 22 L58 40 Z" fill="#b8c2cc"/><path d="M6 40 L58 40 L54 50 L10 50 Z" fill="#8d9aa3"/><path d="M20 28 L44 28" stroke="#eef3f6" stroke-width="3"/>'
I['cloth'] = '<path d="M32 6 L32 14" stroke="#2b2118"/><rect x="22" y="14" width="20" height="38" rx="4" fill="#d7e3f4"/><rect x="18" y="12" width="28" height="7" rx="3" fill="#6b8fc4"/><rect x="18" y="48" width="28" height="7" rx="3" fill="#6b8fc4"/><path d="M28 24 L28 44 M36 24 L36 44" stroke="#9db6dc" stroke-width="2"/>'
I['flour'] = '<path d="M16 16 L48 16 L52 54 L12 54 Z" fill="#f2e8d3"/><path d="M16 16 Q32 4 48 16" fill="#e0d2b2"/><path d="M22 34 L42 34" stroke="#b29a6a" stroke-width="2.5"/><circle cx="32" cy="42" r="5" fill="#e0d2b2" stroke-width="2"/>'
I['bread'] = '<path d="M8 38 Q6 16 32 14 Q58 16 56 38 Q56 52 32 52 Q8 52 8 38 Z" fill="#d6934a"/><path d="M20 22 L26 36 M32 20 L38 36 M44 24 L47 36" stroke="#a96a28" stroke-width="3"/>'
I['vegetables'] = '<path d="M14 22 L44 52 Q50 56 52 50 L24 18 Q18 14 14 22 Z" fill="#e8792b"/><path d="M22 28 L27 26 M30 36 L35 34 M38 44 L42 42" stroke="#b4541a" stroke-width="2"/><path d="M16 18 Q8 8 12 4 Q18 10 19 16 Q22 6 28 6 Q26 14 21 19 Z" fill="#4caf50"/><circle cx="46" cy="20" r="10" fill="#d13f6b"/><path d="M46 10 Q48 4 54 4" stroke="#4caf50" stroke-width="3"/>'  # I9 crops
I['jerky'] = '<path d="M8 18 L48 12 Q58 20 54 32 L16 50 Q6 44 8 18 Z" fill="#8a4a3a"/><path d="M14 24 L44 18 M16 34 L48 26" stroke="#b86d58" stroke-width="2.5"/>'
I['brick'] = '<rect x="6" y="14" width="24" height="16" rx="2" fill="#c8623e"/><rect x="34" y="14" width="24" height="16" rx="2" fill="#b4532f"/><rect x="18" y="34" width="28" height="16" rx="2" fill="#d4704a"/><rect x="4" y="34" width="10" height="16" rx="2" fill="#b4532f"/>'
I['bone'] = '<path d="M16 48 Q6 48 8 40 Q4 34 12 32 Q14 30 18 34 L34 18 Q32 12 38 10 Q44 6 48 12 Q54 12 54 18 Q58 24 52 28 Q48 26 46 28 L30 44 Q32 52 24 54 Q18 56 16 48 Z" fill="#f3ebd8"/>'
I['cloth_hat'] = '<path d="M10 40 Q10 14 32 12 Q54 14 54 40 Z" fill="#4a7bc4"/><rect x="6" y="38" width="52" height="9" rx="4" fill="#325a96"/><circle cx="32" cy="10" r="5" fill="#e8eef8"/>'
I['hide_vest'] = '<path d="M16 8 L26 12 Q32 18 38 12 L48 8 L56 20 L48 26 L48 56 L16 56 L16 26 L8 20 Z" fill="#a9703f"/><path d="M32 18 L32 56" stroke="#7a4b25" stroke-width="2.5"/><path d="M26 30 L38 30 M26 40 L38 40" stroke="#e0b88a" stroke-width="2.5"/>'
I['hide_pants'] = '<path d="M14 8 L50 8 L54 56 L38 56 L32 26 L26 56 L10 56 Z" fill="#b98050"/><path d="M14 14 L50 14" stroke="#7a4b25" stroke-width="2.5"/>'
I['leather_gloves'] = '<path d="M16 56 L16 34 L12 18 Q14 14 18 18 L22 30 L22 12 Q26 8 28 12 L28 28 L30 8 Q34 6 36 10 L36 28 L40 14 Q44 12 46 16 L44 36 L52 30 Q56 30 54 36 L46 52 L44 56 Z" fill="#9b5b32"/>'
I['trail_boots'] = '<path d="M16 6 L34 6 L34 30 Q38 34 54 38 Q60 42 58 50 L58 54 L12 54 L14 30 Z" fill="#8a5a2b"/><rect x="12" y="50" width="46" height="8" rx="3" fill="#3d2a18"/><path d="M16 14 L34 14 M16 22 L34 22" stroke="#d9a070" stroke-width="2.5"/>'
I['ranger_bag'] = '<path d="M18 14 Q32 2 46 14" stroke="#6b4a2a" stroke-width="5" fill="none"/><path d="M12 22 Q12 14 22 14 L42 14 Q52 14 52 22 L56 54 Q56 58 50 58 L14 58 Q8 58 8 54 Z" fill="#6f8d4a"/><rect x="18" y="34" width="28" height="16" rx="4" fill="#5a7a3a"/><rect x="28" y="30" width="8" height="8" rx="2" fill="#e9c37a"/>'
# HUD / generic
I['fist'] = '<path d="M16 28 Q16 14 24 14 L24 8 Q28 4 32 8 L34 6 Q38 4 42 8 L46 8 Q52 10 50 18 L52 32 Q52 50 38 54 L26 54 Q14 50 16 28 Z" fill="#f0c9a0"/><path d="M24 22 L24 32 M32 20 L32 32 M40 22 L40 32" stroke="#c9976a" stroke-width="2.5"/>'
I['talk'] = '<path d="M8 12 L56 12 Q60 12 60 16 L60 40 Q60 44 56 44 L30 44 L18 56 L18 44 L8 44 Q4 44 4 40 L4 16 Q4 12 8 12 Z" fill="#fff6e0"/><circle cx="20" cy="28" r="3" fill="#2b2118" stroke="none"/><circle cx="32" cy="28" r="3" fill="#2b2118" stroke="none"/><circle cx="44" cy="28" r="3" fill="#2b2118" stroke="none"/>'
I['horse'] = '<path d="M14 54 L18 34 Q14 22 24 14 L34 8 L38 14 L46 14 L54 22 L50 28 L42 26 L38 32 Q44 44 40 54 Z" fill="#a8703a"/><path d="M34 8 L32 20 Q28 18 24 22" stroke="#4a2f17" stroke-width="5"/><circle cx="44" cy="19" r="1.8" fill="#2b2118" stroke="none"/>'
I['recipe'] = '<path d="M8 8 L40 8 L40 56 L8 56 Z" fill="#fff6e0"/><path d="M14 18 L34 18 M14 28 L34 28 M14 38 L28 38" stroke="#8a5a2b" stroke-width="2.5"/><circle cx="48" cy="44" r="10" fill="#e9c37a"/><path d="M48 38 L48 50 M42 44 L54 44" stroke="#2b2118" stroke-width="2.5"/>'
I['mount'] = I['horse']
I['spark'] = '<path d="M32 6 L38 26 L58 32 L38 38 L32 58 L26 38 L6 32 L26 26 Z" fill="#ffd55a"/>'
I['heart'] = '<path d="M32 56 Q6 36 8 20 Q10 8 22 10 Q30 12 32 20 Q34 12 42 10 Q54 8 56 20 Q58 36 32 56 Z" fill="#e05252"/>'
I['bolt'] = '<path d="M36 4 L14 36 L28 36 L24 60 L50 26 L34 26 Z" fill="#ffd55a"/>'
I['bag'] = I['ranger_bag']
I['star'] = '<path d="M32 6 L40 24 L58 26 L44 38 L48 58 L32 48 L16 58 L20 38 L6 26 L24 24 Z" fill="#ffd55a"/>'
I['tent'] = '<path d="M32 8 L58 54 L6 54 Z" fill="#e8d6a8"/><path d="M32 8 L32 54 M32 30 L48 54 M32 30 L16 54" stroke="#8a5a2b" stroke-width="2.5"/><path d="M26 54 L32 36 L38 54 Z" fill="#6b4a2a"/>'
I['campfire'] = '<path d="M32 6 Q50 24 44 38 Q40 46 32 46 Q22 46 20 36 Q18 26 32 6 Z" fill="#f58a2a"/><path d="M32 22 Q42 32 38 40 Q35 44 32 44 Q27 44 27 38 Q27 32 32 22 Z" fill="#ffd55a"/><path d="M10 56 L54 46 M10 46 L54 56" stroke="#8a5a2b" stroke-width="6"/>'
I['pin'] = '<path d="M32 60 L24 36 Q14 28 18 16 Q24 6 34 8 Q46 10 46 22 Q46 30 40 36 Z" fill="#e05252"/><circle cx="32" cy="20" r="5" fill="#fff6e0" stroke-width="2"/>'
I['map'] = '<path d="M6 14 L22 8 L42 14 L58 8 L58 50 L42 56 L22 50 L6 56 Z" fill="#e9d9a8"/><path d="M22 8 L22 50 M42 14 L42 56" stroke="#8a5a2b" stroke-width="2.5"/><path d="M28 28 L36 36 M36 28 L28 36" stroke="#e05252" stroke-width="4"/>'
I['repair_kit'] = '<rect x="6" y="26" width="52" height="28" rx="5" fill="#c28a4a"/><rect x="22" y="20" width="20" height="8" rx="3" fill="#8a5a2b"/><path d="M6 36 L58 36" stroke="#8a5a2b" stroke-width="2.5"/><rect x="28" y="33" width="8" height="8" rx="2" fill="#e6edf2"/><path d="M20 12 L30 22 M44 12 L34 22" stroke="#8d9aa3" stroke-width="5"/>'
I['saddle'] = '<path d="M8 36 Q8 22 22 22 L30 28 L42 22 Q58 22 56 38 Q54 46 44 44 L20 44 Q8 46 8 36 Z" fill="#9b5b32"/><path d="M18 44 L16 56 M46 44 L48 56" stroke="#d9a070" stroke-width="4"/><circle cx="16" cy="58" r="3" fill="#b8c2cc" stroke-width="2"/><circle cx="48" cy="58" r="3" fill="#b8c2cc" stroke-width="2"/><path d="M14 32 L46 32" stroke="#d9a070" stroke-width="2.5" stroke-dasharray="4 4"/>'
os.makedirs(OUT, exist_ok=True)
for k, body in I.items():
    open(os.path.join(OUT, k + '.svg'), 'w').write(svg(body))
print(len(I), 'icons ->', OUT)

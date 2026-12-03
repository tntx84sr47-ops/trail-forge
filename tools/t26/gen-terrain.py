#!/usr/bin/env python3
"""data/terrain-v2.json — the slice of data/world-map.json that terrain, villages and paths need (T-26)."""
import json
m = json.load(open('data/world-map.json'))
out = {
    'version': 1,
    'bounds': m['coordinateSystem']['bounds'],
    'regions': [{'id': r['id'], 'centre': r['centre'], 'polygon': r['polygon'], 'elevation': r['elevation'], 'biome': r['biome']} for r in m['regions']],
    'villages': [{'id': v['id'], 'x': v['centre'][0], 'z': v['centre'][1], 'radius': v['radius'], 'region': v['region']} for v in m['villages']],
    'nodes': m['trailGraph']['nodes'],
    'edges': [{'a': e['a'], 'b': e['b'], 'surface': e['surface']} for e in m['trailGraph']['edges']],
    'camp': m['camp'],
}
json.dump(out, open('data/terrain-v2.json', 'w'), separators=(',', ':'))
print(len(json.dumps(out)), 'bytes')

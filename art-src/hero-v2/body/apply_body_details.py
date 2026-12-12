"""Apply H02 CC0 detail targets to LEAD's full Vd array, before rig fitting.
No default recipe, source selection, pose bake, or Blender dependency.
"""
import hashlib
import json
import math
import struct
from pathlib import Path

BASE = 'd26635e9326e3cca30778fd7b9c00062b03cce09'
MANIFEST = 'e881c6eeee64fadf183917c6aecc652f004a12ec'
COUNT = 19158
BODY = 13380
CONTROLS = frozenset((
    'torso/torso-muscle-dorsi', 'torso/torso-muscle-pectoral',
    'torso/torso-scale-depth', 'torso/torso-scale-horiz', 'torso/torso-vshape',
    'armslegs/l-upperarm-shoulder-muscle', 'armslegs/r-upperarm-shoulder-muscle',
))


def git_blob(raw):
    return hashlib.sha1(f'blob {len(raw)}\0'.encode() + raw).hexdigest()


def coordinates_sha256(coords):
    if len(coords) != COUNT:
        raise ValueError('full 19158 source-order positions required')
    h = hashlib.sha256()
    for p in coords:
        if len(p) != 3 or not all(math.isfinite(x) for x in p):
            raise ValueError('invalid source coordinate')
        h.update(struct.pack('<3d', *p))
    return h.hexdigest()


def parse_target(raw, entry):
    if len(raw) != entry['bytes'] or git_blob(raw) != entry['git_blob']:
        raise ValueError('target pin mismatch: ' + entry['path'])
    rows = {}
    for line in raw.decode('utf-8').splitlines():
        fields = line.split('#', 1)[0].split()
        if not fields:
            continue
        if len(fields) != 4:
            raise ValueError('invalid target row')
        i, *d = int(fields[0]), *map(float, fields[1:])
        if i in rows or not 0 <= i < COUNT or not all(map(math.isfinite, d)):
            raise ValueError('invalid or repeated source ID')
        rows[i] = tuple(d)
    b = sum(i < BODY for i in rows)
    if (len(rows), b, len(rows)-b) != (entry['rows'], entry['bodyIds'], entry['helperIds']):
        raise ValueError('target row counts mismatch')
    return rows


def body_triangles(raw):
    if git_blob(raw) != BASE:
        raise ValueError('canonical hm08 base mismatch')
    tris, group = [], None
    for line in raw.decode('utf-8').splitlines():
        fields = line.split()
        if not fields:
            continue
        if fields[0] == 'g':
            group = ' '.join(fields[1:])
        elif fields[0] == 'f' and group == 'body':
            ids = [int(x.split('/')[0])-1 for x in fields[1:]]
            if len(ids) != 4 or not all(0 <= i < BODY for i in ids):
                raise ValueError('body topology mismatch')
            a,b,c,d = ids
            tris.extend(((a,b,c),(a,c,d)))
    if len(tris) != 26756 or {i for tri in tris for i in tri} != set(range(BODY)):
        raise ValueError('body coverage mismatch')
    return tris


def normal(coords, tri):
    a,b,c = (coords[i] for i in tri)
    u = [b[k]-a[k] for k in range(3)]
    v = [c[k]-a[k] for k in range(3)]
    return (u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0])


def apply_rows(coords, triangles, selected):
    """Pure transformation; reject questionable local triangle rotations, not an art test."""
    out = [list(p) for p in coords]
    affected = set()
    for rows, w in selected:
        for i, d in rows.items():
            affected.add(i)
            for k in range(3):
                out[i][k] += w*d[k]
    digest = coordinates_sha256(out)
    changed = {i for i in affected if any(a != b for a,b in zip(coords[i],out[i]))}
    if not changed:
        raise ValueError('no effective change')
    ratios = []
    for tri in triangles:
        if not changed.intersection(tri):
            continue
        n, m = normal(coords,tri), normal(out,tri)
        a,b = math.hypot(*n), math.hypot(*m)
        if min(a,b) <= 1e-10 or sum(x*y for x,y in zip(n,m)) <= 0:
            raise ValueError(f'triangle review required: {tri}')
        ratios.append(b/a)
    def max_move(ids):
        return max((math.dist(coords[i],out[i]) for i in ids),default=0.0)
    body = {i for i in changed if i < BODY}
    helpers = changed-body
    return out, {'outputCoordinatesSha256':digest,'changedBodyIds':len(body),
                 'changedHelperIds':len(helpers),'maxBodyShiftDm':max_move(body),
                 'maxHelperShiftDm':max_move(helpers),'inspectedTriangles':len(ratios),
                 'areaRatioRange':[min(ratios),max(ratios)] if ratios else None}


def apply_body_details(coords, base_path, recipe, intake=None):
    """recipe: approvalRef, inputCoordinatesSha256, weights {control: signed [-1,1]}.
    Digest = SHA256 of ordered little-endian float64 XYZ triples, not OBJ bytes.
    Call coordinates_sha256(Vd) on the exact pre-detail array to pin it.
    """
    before = coordinates_sha256(coords)
    if recipe.get('inputCoordinatesSha256') != before:
        raise ValueError('source coordinates digest mismatch')
    if not isinstance(recipe.get('approvalRef'),str) or not recipe['approvalRef'].strip():
        raise ValueError('explicit review reference required')
    weights = recipe.get('weights')
    if not isinstance(weights,dict) or not weights or not set(weights) <= CONTROLS:
        raise ValueError('explicit known controls required')
    root = Path(intake) if intake is not None else Path(__file__).parent/'detail-source-intake'
    raw = (root/'SOURCE-PINS.json').read_bytes()
    if git_blob(raw) != MANIFEST:
        raise ValueError('manifest pin mismatch')
    manifest = json.loads(raw)
    entries = {e['path']:e for e in manifest['files']}
    selected, used = [], []
    for control,w in sorted(weights.items()):
        if type(w) not in (int,float) or not math.isfinite(w) or not -1 <= w <= 1:
            raise ValueError('invalid weight: '+control)
        if w == 0:
            continue
        path = 'makehuman/data/targets/'+control+('-incr' if w > 0 else '-decr')+'.target'
        e = entries[path]
        rows = parse_target((root/path).read_bytes(),e)
        selected.append((rows,abs(w)))
        used.append({'path':path,'gitBlob':e['git_blob'],'weight':abs(w),'rows':len(rows)})
    if not selected:
        raise ValueError('no active controls; skip detail stage instead')
    out, receipt = apply_rows(coords,body_triangles(Path(base_path).read_bytes()),selected)
    receipt.update({'status':'source authoring only; no art or runtime acceptance',
                    'approvalRef':recipe['approvalRef'],'inputCoordinatesSha256':before,
                    'baseGitBlob':BASE,'manifestGitBlob':MANIFEST,'targets':used})
    return out,receipt

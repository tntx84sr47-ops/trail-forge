"""Stage the exact LEAD G1 source and mark original body IDs before rest bake.

Call stage(body, Vd, raw_base, out_dir) immediately after body construction in
scripts/hero/build_hero_g1.py, BEFORE arms_down_rest and any BMesh additions.
Do not call on the already merged 16801-vertex adult prototype.
"""
import hashlib
import json
import math
from pathlib import Path

BASE = 'd26635e9326e3cca30778fd7b9c00062b03cce09'


def stage_source(raw, coords):
    if hashlib.sha1(b'blob ' + str(len(raw)).encode() + b'\0' + raw).hexdigest() != BASE:
        raise ValueError('canonical hm08 base mismatch')
    if len(coords) != 19158 or any(len(v) != 3 or not all(map(math.isfinite, v)) for v in coords):
        raise ValueError('full finite 19158 source positions required')
    lines = raw.decode('utf-8').splitlines(keepends=True)
    slots = [i for i, line in enumerate(lines) if line.startswith('v ')]
    if len(slots) != len(coords):
        raise ValueError('source row count mismatch')
    for i, v in zip(slots, coords):
        old = lines[i]
        ending = '\r\n' if old.endswith('\r\n') else '\n' if old.endswith('\n') else ''
        # round-trip precision; preserve all non-position source rows exactly
        lines[i] = 'v ' + ' '.join(format(float(x), '.17g') for x in v) + ending
    return ''.join(lines).encode('utf-8')


def stage(body, Vd, raw_base, out_dir):
    """LEAD must call before topology mutations, not a post-hoc guessed mapping."""
    if body.type != 'MESH' or len(body.data.vertices) != 13380 or body.data.shape_keys is not None:
        raise ValueError('requires pristine 13380-vertex G1 body')
    if body.data.attributes.get('source_id') is not None or body.data.attributes.get('mh_source_id') is not None:
        raise ValueError('refuse to overwrite existing source correspondence')
    source = stage_source(Path(raw_base).read_bytes(), Vd)
    foot = min(v[1] for v in Vd[:13380])
    # verify exact builder convention against original vertex order, allowing float32 storage
    for i, (x, y, z) in enumerate(Vd[:13380]):
        expected = (x * .1, -z * .1, (y - foot) * .1)
        if any(abs(float(body.data.vertices[i].co[k]) - expected[k]) > 2e-6 for k in range(3)):
            raise ValueError('body/source position mismatch at ID %d' % i)
    out = Path(out_dir)
    if out.exists():
        raise ValueError('fresh output directory required')
    digest = hashlib.sha256(source).hexdigest()
    attr = body.data.attributes.new(name='source_id', type='INT', domain='POINT')
    attr.data.foreach_set('value', list(range(13380)))
    body['source_sha256'] = digest
    body['source_id_base'] = 0
    receipt = {'status':'G1 source-stage only; not sculpt or face acceptance',
               'baseGitBlob':BASE, 'sourceSha256':digest, 'sourceVertices':19158,
               'bodyIds':13380, 'sourceIdAttribute':'source_id', 'sourceIdBase':0,
               'metresPerRawUnit':.1, 'rawOriginXYZ':[0.,foot,0.],
               'deltaMatrix':[.1,0.,0.,0.,0.,-.1,0.,.1,0.],
               'axisConvention':'source-X,Yup,Zfront_to_blender-X,-Yfront,Zup',
               'warning':'Keep skin mesh distinct from clothing and eye meshes. After arms-down bake, verify affected face IDs and rest-space deltas before shape keys.'}
    out.mkdir(parents=True)
    (out/'joined-source.obj').write_bytes(source)
    (out/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8')
    return receipt

"""H07 authoring-only POINT float guides on the pristine staged starter body."""
import hashlib
import json
import math
from pathlib import Path

PINS = {
    'replay': '2b578282e8cc616a4884a297d392d73d4f90669b',
    'fingers': '764236fef74ee71360019b30610614ec0b527d9f',
    'thumbs': '7a43c3ee3b9fbd0bf32bfb3cfd70e83ebdd318e9',
}
N = 13380
NAME = 'h07_dorsal_review'


def load_pinned(path, sha):
    raw = Path(path).read_bytes()
    actual = hashlib.sha1(b'blob ' + str(len(raw)).encode() + b'\0' + raw).hexdigest()
    if actual != sha:
        raise ValueError('source pin mismatch: ' + str(path))
    return json.loads(raw)


def build_values(fingers, thumbs):
    values = [0.0] * N
    seen = set()
    for side in ('l', 'r'):
        a = fingers['sides'][side]['digits']
        if set(a) != {'index', 'middle', 'ring', 'pinky'}:
            raise ValueError('unexpected digit names')
        groups = [d['vertices'] for d in a.values()] + [thumbs['sides'][side]['vertices']]
        for rows in groups:
            if not rows:
                raise ValueError('empty digit guide')
            for row in rows:
                i, w = row['sourceId'], row['strength']
                if type(i) is not int or not 0 <= i < N or i in seen:
                    raise ValueError('invalid or duplicate source ID')
                if not math.isfinite(w) or not 0 < w <= 1:
                    raise ValueError('invalid guide strength')
                seen.add(i)
                values[i] = float(w)
    if len(seen) != 264:
        raise ValueError('unexpected guide coverage')
    return values


def verify_body(body, replay):
    if body.type != 'MESH' or len(body.data.vertices) != N or body.data.shape_keys is not None:
        raise ValueError('requires original pristine staged skin')
    if not body.get('source_sha256') or body.get('source_id_base') != 0:
        raise ValueError('H05 source staging metadata missing')
    attr = body.data.attributes.get('source_id')
    if attr is None or attr.data_type != 'INT' or attr.domain != 'POINT':
        raise ValueError('canonical POINT INT source_id required')
    ids = [item.value for item in attr.data]
    if sorted(ids) != list(range(N)):
        raise ValueError('source_id is not a bijection')
    coords = replay['positions']
    if len(coords) != 19158 or any(len(p) != 3 or not all(map(math.isfinite, p)) for p in coords):
        raise ValueError('invalid full coordinate replay')
    floor = min(p[1] for p in coords[:N])
    for v, i in zip(body.data.vertices, ids):
        x, y, z = coords[i]
        expected = (x * .1, -z * .1, (y - floor) * .1)
        if any(not math.isfinite(float(q)) or abs(float(q) - p) > 2e-6 for q, p in zip(v.co, expected)):
            raise ValueError('not the matching pre-pose starter at ID %d' % i)
    return ids


def apply(body, replay_path, fingers_path, thumbs_path):
    """After H05 stage, before arms-down bake; never use for final nail art."""
    replay = load_pinned(replay_path, PINS['replay'])
    fingers = load_pinned(fingers_path, PINS['fingers'])
    thumbs = load_pinned(thumbs_path, PINS['thumbs'])
    ids = verify_body(body, replay)
    values = build_values(fingers, thumbs)
    if body.data.attributes.get(NAME) is not None:
        raise ValueError('refuse to overwrite existing guide')
    attr = body.data.attributes.new(name=NAME, type='FLOAT', domain='POINT')
    try:
        attr.data.foreach_set('value', [values[i] for i in ids])
        if any(abs(item.value - values[i]) > 1e-6 for item, i in zip(attr.data, ids)):
            raise ValueError('guide readback mismatch')
    except Exception:
        body.data.attributes.remove(attr)
        raise
    return {'attribute': NAME, 'sourceIds': 264, 'status': 'AUTHORING_ONLY_NOT_EXPORT'}


def remove_before_export(body):
    """LEAD calls on the export copy only; do not remove the artist's guide."""
    attr = body.data.attributes.get(NAME)
    if attr is not None:
        body.data.attributes.remove(attr)

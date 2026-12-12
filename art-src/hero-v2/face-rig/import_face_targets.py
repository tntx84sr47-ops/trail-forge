"""Build candidate facial shape keys on an approved joined hm08-derived Blender mesh.
Run only after H01/H02/H03/H05 approval. No scene or source files are overwritten.
"""
import argparse
import hashlib
import json
import math
import pathlib
import sys

GROUPS = ('african', 'asian', 'caucasian')  # upstream directory labels only
BASE_BLOB = 'd26635e9326e3cca30778fd7b9c00062b03cce09'


def git_blob(data):
    return hashlib.sha1(('blob %d\0' % len(data)).encode() + data).hexdigest()


def read_target(data, count):
    result = {}
    for line in data.decode('utf-8').splitlines():
        line = line.split('#', 1)[0].strip()
        if not line:
            continue
        i, x, y, z = line.split()
        i = int(i)
        v = tuple(map(float, (x, y, z)))
        if i in result or not 0 <= i < count or not all(map(math.isfinite, v)):
            raise ValueError('invalid or duplicate target index: %s' % i)
        result[i] = v
    if not result:
        raise ValueError('empty target')
    return result


def source_body(data):
    count = 0
    group = ''
    ids = set()
    for line in data.decode('utf-8').splitlines():
        parts = line.split()
        if not parts:
            continue
        if parts[0] == 'v':
            count += 1
        elif parts[0] == 'g':
            group = ' '.join(parts[1:])
        elif parts[0] == 'f' and group == 'body':
            ids.update(int(p.split('/')[0]) - 1 for p in parts[1:])
    if not ids or min(ids) < 0 or max(ids) >= count:
        raise ValueError('invalid body source')
    return count, ids


def blend_targets(targets, weights):
    if len(targets) != 3 or len(weights) != 3 or not all(math.isfinite(w) and w >= 0 for w in weights) or abs(sum(weights)-1) > 1e-8:
        raise ValueError('explicit normalized three-source weights required')
    result = {}
    for target, weight in zip(targets, weights):
        if weight == 0:
            continue
        for i, v in target.items():
            old = result.get(i, (0., 0., 0.))
            result[i] = tuple(a + weight*b for a, b in zip(old, v))
    return {i: v for i, v in result.items() if any(v)}


def transform(v, matrix):
    return tuple(sum(matrix[k][j]*v[j] for j in range(3)) for k in range(3))


def mapped_deltas(target, source_ids, body_ids, matrix):
    missing = set(target).intersection(body_ids).difference(source_ids)
    if missing:
        raise ValueError('unmapped affected body IDs: %s' % sorted(missing)[:12])
    return [transform(target.get(i, (0., 0., 0.)), matrix) for i in source_ids]


def resolve_source_ids(obj, name, count, body, approved_source_sha256):
    """Canonical H02/H10 source-ID interchange, no inferred correspondence."""
    if name != 'source_id':
        raise ValueError('canonical source_id required; legacy alias alone is not accepted')
    attr = obj.data.attributes.get('source_id')
    if attr is None or attr.domain != 'POINT' or attr.data_type != 'INT':
        raise ValueError('POINT/INT source_id required')
    ids = [x.value for x in attr.data]
    if len(ids) != len(obj.data.vertices) or any(not 0 <= i < count for i in ids):
        raise ValueError('invalid source ID attribute')
    if len(ids) != len(body) or len(set(ids)) != len(ids) or set(ids) != body:
        raise ValueError('bijective body source ID coverage required; duplicates, helpers and retopology need separate correspondence')
    other = obj.data.attributes.get('mh_source_id')
    if other is not None and (other.domain != 'POINT' or other.data_type != 'INT' or [x.value for x in other.data] != ids):
        raise ValueError('conflicting source ID attributes')
    if (not approved_source_sha256 or len(approved_source_sha256) != 64
            or any(c not in '0123456789abcdef' for c in approved_source_sha256.lower())
            or obj.get('source_id_base') != 0
            or obj.get('source_sha256') != approved_source_sha256.lower()):
        raise ValueError('H02 source_id requires zero-based metadata and exact approved source SHA256')
    return ids


# Measured Blender rest-bake differential. No guessed per-bone weights.
REST_TOL_M = 3e-6
PROBE_M = .05


def measured_rows(ids, rest, probes, holdout, offset):
    """Recover mesh-local LBS Jacobian columns and independently verify a probe."""
    n = len(ids)
    if len(set(ids)) != n or any(len(x) != n for x in [rest,*probes,holdout]) or len(probes) != 3:
        raise ValueError('rest probe coverage mismatch')
    rows = []
    worst = 0.
    for k,i in enumerate(ids):
        p = rest[k]
        q = [v[k] for v in probes]
        actual = holdout[k]
        if any(len(v) != 3 or not all(map(math.isfinite,v)) for v in [p,*q,actual]):
            raise ValueError('nonfinite rest probe')
        m = [[(q[j][a]-p[a])/PROBE_M for j in range(3)] for a in range(3)]
        expected = tuple(p[a]+d for a,d in enumerate(transform(offset,m)))
        err = math.dist(expected,actual)
        if err > REST_TOL_M:
            raise ValueError('nonlinear or inconsistent rest probe at source ID '+str(i))
        worst = max(worst,err)
        rows.append([i,list(p),m])
    return rows,worst


def capture_rest_bake(body, stage_dir, output):
    """H10 calls AFTER arm aims, immediately BEFORE applying H_Skin.

    Samples the actual modifier on a temporary copy, not a competing rig.
    Does not alter body, arm, or the saved stage. Save the receipt and use
    its SHA256 after the normal rest bake, before shape import.
    """
    import bpy
    from mathutils import Vector
    stage_dir, output = pathlib.Path(stage_dir), pathlib.Path(output)
    source = (stage_dir/'joined-source.obj').read_bytes()
    stage = json.loads((stage_dir/'receipt.json').read_text())
    digest = hashlib.sha256(source).hexdigest()
    if (stage['sourceSha256'] != digest or stage['baseGitBlob'] != BASE_BLOB
            or stage['sourceVertices'] != 19158 or stage['bodyIds'] != 13380
            or stage['sourceIdAttribute'] != 'source_id' or stage['sourceIdBase'] != 0
            or stage['axisConvention'] != 'source-X,Yup,Zfront_to_blender-X,-Yfront,Zup'):
        raise ValueError('invalid authoritative stage')
    s,origin = stage['metresPerRawUnit'],stage['rawOriginXYZ']
    if (not math.isfinite(s) or s <= 0 or len(origin) != 3 or not all(map(math.isfinite,origin))
            or stage['deltaMatrix'] != [s,0,0,0,0,-s,0,s,0]):
        raise ValueError('invalid staged transform')
    if output.exists():
        raise ValueError('fresh rest receipt required')
    ids = resolve_source_ids(body,'source_id',19158,set(range(13380)),digest)
    mods = list(body.modifiers)
    if (body.type != 'MESH' or body.data.shape_keys is not None or body.constraints
            or body.animation_data is not None or not body.matrix_local.is_identity
            or len(mods) != 1 or mods[0].type != 'ARMATURE' or mods[0].object != body.parent
            or not mods[0].use_vertex_groups or mods[0].use_bone_envelopes
            or mods[0].vertex_group or mods[0].use_deform_preserve_volume
            or not mods[0].show_viewport or not mods[0].show_render):
        raise ValueError('requires a single ordinary linear H_Skin modifier')
    raw = [tuple(map(float,line.split()[1:])) for line in source.decode().splitlines() if line.startswith('v ')]
    if len(raw) != 19158 or any(len(v)!=3 or not all(map(math.isfinite,v)) for v in raw):
        raise ValueError('invalid staged positions')
    original = [v.co.copy() for v in body.data.vertices]
    for i,p in zip(ids,original):
        x,y,z = (raw[i][j]-origin[j] for j in range(3))
        if math.dist(p,(s*x,-s*z,s*y)) > REST_TOL_M:
            raise ValueError('pre-bake stage coordinate mismatch at '+str(i))
    probe = body.copy()
    probe.data = body.data.copy()
    mesh_copy = probe.data
    try:
        bpy.context.scene.collection.objects.link(probe)
        def sample(offset):
            for v,p in zip(probe.data.vertices,original):
                v.co = p + Vector(offset)
            probe.data.update()
            bpy.context.view_layer.update()
            evaluated = probe.evaluated_get(bpy.context.evaluated_depsgraph_get())
            mesh = evaluated.to_mesh()
            try:
                attr = mesh.attributes.get('source_id')
                if (attr is None or [v.value for v in attr.data] != ids
                        or len(mesh.vertices) != len(ids)):
                    raise ValueError('evaluated rest correspondence mismatch')
                return [tuple(v.co) for v in mesh.vertices]
            finally:
                evaluated.to_mesh_clear()
        rest = sample((0.,0.,0.))
        probes = [sample(tuple(PROBE_M if i==j else 0. for i in range(3))) for j in range(3)]
        offset = (.017,-.023,.011)
        rows,worst = measured_rows(ids,rest,probes,sample(offset),offset)
        # Compare baseline duplicate with original evaluated geometry.
        ev = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
        mesh = ev.to_mesh()
        try:
            attr = mesh.attributes.get('source_id')
            if (attr is None or [v.value for v in attr.data] != ids
                    or len(mesh.vertices) != len(ids)
                    or any(math.dist(v.co,p)>REST_TOL_M for v,p in zip(mesh.vertices,rest))):
                raise ValueError('probe copy differs from actual posed body')
        finally:
            ev.to_mesh_clear()
    finally:
        bpy.data.objects.remove(probe,do_unlink=True)
        if mesh_copy.users == 0:
            bpy.data.meshes.remove(mesh_copy)
    receipt = {'schema':'h05-rest-bake/1','sourceSha256':digest,
               'rawToPreMesh':stage['deltaMatrix'],'probeM':PROBE_M,
               'maxHoldoutErrorM':worst,'rows':rows}
    with output.open('x',encoding='utf-8') as f:
        json.dump(receipt,f,allow_nan=False,separators=(',',':'))
        f.write('\n')
    return hashlib.sha256(output.read_bytes()).hexdigest()


def validate_rest_bake(receipt, ids, positions, source_sha, raw_matrix):
    """Bind the recorded differential to this exact post-bake mesh by ID."""
    if (receipt['schema'] != 'h05-rest-bake/1' or receipt['sourceSha256'] != source_sha
            or receipt['rawToPreMesh'] != [x for row in raw_matrix for x in row]
            or receipt['probeM'] != PROBE_M
            or not 0 <= receipt['maxHoldoutErrorM'] <= REST_TOL_M):
        raise ValueError('rest receipt contract mismatch')
    rows = receipt['rows']
    table = {i:(p,m) for i,p,m in rows}
    if len(rows) != len(ids) or len(table) != len(ids) or set(table) != set(ids) or len(positions) != len(ids):
        raise ValueError('rest receipt source coverage mismatch')
    result = {}
    for i,actual in zip(ids,positions):
        p,m = table[i]
        if (len(p)!=3 or len(actual)!=3 or not all(map(math.isfinite,(*p,*actual)))
                or len(m)!=3 or any(len(row)!=3 or not all(map(math.isfinite,row)) for row in m)
                or math.dist(p,actual)>REST_TOL_M):
            raise ValueError('post-bake geometry mismatch at source ID '+str(i))
        result[i] = m
    return result


def rest_mapped_deltas(target, ids, raw_matrix, differential):
    return [transform(transform(target.get(i,(0.,0.,0.)),raw_matrix),differential[i]) for i in ids]


# Exact source-space review shapes on the single starter recipe. This is
# deliberately a static inspection mode, not a production expression bank.
REVIEW_REF = '2b578282e8cc616a4884a297d392d73d4f90669b'
REVIEW_FILES = {
    'expressive-face-review.json': '626e30a71fa728b49e831b79ac9ba9230d571e7a',
    'asymmetric-expression-review.json': '5ef45f5550994ecdaf345d50a3f1175452a5736f',
    'expression-review.json': '86ed7746303f442db8c726260dd5473ba583944f',
    'articulation-review.json': '9655d2908674a1b534914e6163b2d7b4eac33681',
    'mouth-local-correctives-review.json': '98a526a3b102569642415a662650bed4e8966aaa',
}
EXPRESSIVE_REVIEW_CHOICES = ('neutral','friendly','attentive','concern','effort')
ASYMMETRIC_REVIEW_CHOICES = ('left-brow','right-brow','left-smirk','right-smirk',
                             'left-squint','right-squint')
REVIEW_CHOICES = EXPRESSIVE_REVIEW_CHOICES + ASYMMETRIC_REVIEW_CHOICES + (
                  'mouth25-base','mouth25-lift','mouth50-base','mouth50-lift',
                  'blink-left','blink-right','blink-both')


def review_json(root, name):
    data = (root/name).read_bytes()
    if git_blob(data) != REVIEW_FILES[name]:
        raise ValueError('exact review blob mismatch: '+name)
    return json.loads(data)


def exact_review_source(source, reference, digest):
    if hashlib.sha256(source).hexdigest() != digest or git_blob(reference) != REVIEW_REF:
        raise ValueError('review source/reference pin mismatch')
    j = json.loads(reference)
    if j['base'] != BASE_BLOB or j['recipeCommit'] != 'c627aa4e1985f0dc46a69ebfc733bb2e22e24491':
        raise ValueError('wrong starter review recipe')
    coords = [tuple(map(float,line.split()[1:])) for line in source.decode().splitlines()
              if line.startswith('v ')]
    ref = j['positions']
    if len(coords) != 19158 or len(ref) != len(coords):
        raise ValueError('full source-order stage required')
    worst = 0.
    for i,(p,q) in enumerate(zip(coords,ref)):
        if len(p)!=3 or len(q)!=3 or not all(map(math.isfinite,(*p,*q))):
            raise ValueError('invalid review coordinate')
        e = math.dist(p,q)
        if e > 2e-7:
            raise ValueError('different review identity at source ID '+str(i))
        worst = max(worst,e)
    return worst


def compose_review_pose(name, root):
    """One exact static shape, with no implicit jaw motion or helper export."""
    if name not in REVIEW_CHOICES:
        raise ValueError('unknown review pose')
    result = {}
    def add(rows, scale=1.):
        seen = set()
        for i,x,y,z in rows:
            if type(i) is not int or not 0 <= i < 19158 or i in seen or not all(map(math.isfinite,(x,y,z))):
                raise ValueError('invalid/duplicate source review row')
            seen.add(i)
            old = result.get(i,(0.,0.,0.))
            result[i] = tuple(a+scale*b for a,b in zip(old,(x,y,z)))
    if name in EXPRESSIVE_REVIEW_CHOICES or name in ASYMMETRIC_REVIEW_CHOICES:
        filename = ('asymmetric-expression-review.json' if name in ASYMMETRIC_REVIEW_CHOICES
                    else 'expressive-face-review.json')
        j = review_json(root,filename)
        matches = [p for p in j['poses'] if p['name']==name]
        if len(matches) != 1:
            raise ValueError('expected exactly one pinned review pose: '+name)
        add(matches[0]['rows'])
        u = 0.
    else:
        j = review_json(root,'expression-review.json')
        records = {p['name']:p['rows'] for p in j['records']}
        u = 0.
        if name.startswith('blink'):
            if name in ('blink-left','blink-both'):
                add(records['eye-left-closure'])
            if name in ('blink-right','blink-both'):
                add(records['eye-right-closure'])
        else:
            u = .25 if name.startswith('mouth25') else .5
            lift = name.endswith('-lift')
            # Existing upper-lip shape already contains mouth-open .1.
            add(records['mouth-open'],u-(.1 if lift else 0.))
            if lift:
                j = review_json(root,'articulation-review.json')
                add(next(p['rows'] for p in j['poses'] if p['name']=='upper-lip'))
            j = review_json(root,'mouth-local-correctives-review.json')
            add(next(p['rows'] for p in j['keys'] if p['u']==u))
    return {i:d for i,d in result.items() if any(d)},u


def source_bank(root, count):
    manifest = json.loads((root/'SOURCE-PINS.json').read_text())
    if manifest['source_commit'] != 'a8bc2d54ff0ac92e78ff71431b1023eda42bf482':
        raise ValueError('unexpected source commit')
    bank = {g: {} for g in GROUPS}
    for entry in manifest['files']:
        p = entry['path']
        if '/expression/units/' not in p or not p.endswith('.target'):
            continue
        g, name = p.split('/')[-2:]
        data = (root/p).read_bytes()
        if git_blob(data) != entry['sha'] or len(data) != entry['size']:
            raise ValueError('source pin mismatch: '+p)
        bank[g][name[:-7]] = read_target(data, count)
    names = sorted(bank[GROUPS[0]])
    if len(names) != 17 or any(sorted(bank[g]) != names for g in GROUPS):
        raise ValueError('incomplete target bank')
    return bank, names


def self_test():
    assert read_target(b'# comment\n0 1 2 3\n', 1) == {0: (1., 2., 3.)}
    for data in (b'0 1 2 3\n0 1 2 3', b'2 1 2 3', b'0 nan 0 0', b''):
        try:
            read_target(data, 1)
        except ValueError:
            continue
        raise AssertionError('invalid target accepted')
    count, ids = source_body(b'v 0 0 0\nv 1 0 0\nv 0 1 0\ng body\nf 1/1 2/2 3/3\n')
    assert (count, ids) == (3, {0, 1, 2})
    d = blend_targets([{0:(1.,0.,0.)}, {0:(3.,0.,0.)}, {}], [.5,.5,0.])
    assert d == {0:(2.,0.,0.)}
    matrix = [[0.,-2.,0.],[2.,0.,0.],[0.,0.,2.]]
    assert mapped_deltas(d,[0,0,1],ids,matrix) == [(0.,4.,0.),(0.,4.,0.),(0.,0.,0.)]
    try:
        mapped_deltas(d,[1,2],ids,matrix)
    except ValueError:
        pass
    else:
        raise AssertionError('missing body ID accepted')
    try:
        blend_targets([{}, {}, {}], [.5,.5,.5])
    except ValueError:
        pass
    else:
        raise AssertionError('bad weights accepted')
    # Source-space delta mapping can deliberately duplicate vertices, but the
    # production pre-retopology Blender source must be bijective.
    from types import SimpleNamespace as NS
    class MockObject(dict):
        pass
    digest = 'a'*64
    def mock(values):
        obj = MockObject(source_id_base=0, source_sha256=digest)
        attr = NS(domain='POINT', data_type='INT',
                  data=[NS(value=i) for i in values])
        obj.data = NS(attributes={'source_id':attr}, vertices=[None]*len(values))
        return obj
    for values in ([0,1,2], [2,0,1]):
        assert resolve_source_ids(mock(values),'source_id',4,ids,digest) == values
    for values in ([0,1,2,0], [0,1,1], [0,1], [0,1,2,3]):
        try:
            resolve_source_ids(mock(values),'source_id',4,ids,digest)
        except ValueError:
            continue
        raise AssertionError('nonbijective production source IDs accepted: '+str(values))
    # Actual per-vertex differential must retain rotation, not translation.
    rest = [(1.,2.,3.),(0.,0.,0.)]
    mats = [[[0.,-1.,0.],[1.,0.,0.],[0.,0.,1.]],
            [[.9,0.,0.],[0.,1.,0.],[0.,0.,.95]]]
    def probe(d):
        return [tuple(x+y for x,y in zip(p,transform(d,m))) for p,m in zip(rest,mats)]
    offset = (.017,-.023,.011)
    probes = [probe(tuple(PROBE_M if i==j else 0. for i in range(3))) for j in range(3)]
    rows,worst = measured_rows([0,1],rest,probes,probe(offset),offset)
    assert worst < 1e-12
    raw = [[.1,0,0],[0,0,-.1],[0,.1,0]]
    rec = {'schema':'h05-rest-bake/1','sourceSha256':digest,
           'rawToPreMesh':[x for row in raw for x in row],
           'probeM':PROBE_M,'maxHoldoutErrorM':worst,'rows':rows}
    diff = validate_rest_bake(rec,[1,0],rest[::-1],digest,raw)
    actual = rest_mapped_deltas({0:(1.,0.,0.)},[1,0],raw,diff)
    assert math.dist(actual[1],(0.,.1,0.)) < 1e-12 and actual[0] == (0.,0.,0.)
    try:
        measured_rows([0,1],rest,probes,[(1.,2.,4.),(0.,0.,0.)],offset)
    except ValueError:
        pass
    else:
        raise AssertionError('invalid holdout accepted')
    try:
        validate_rest_bake(rec,[0,1],[(1.,2.,4.),rest[1]],digest,raw)
    except ValueError:
        pass
    else:
        raise AssertionError('different baked geometry accepted')
    assert len(REVIEW_CHOICES) == len(set(REVIEW_CHOICES)) == 18
    root = pathlib.Path(__file__).resolve().parent/'starter-review-fit'
    j = review_json(root,'asymmetric-expression-review.json')
    for name in ASYMMETRIC_REVIEW_CHOICES:
        d,u = compose_review_pose(name,root)
        rows = next(p['rows'] for p in j['poses'] if p['name']==name)
        assert d == {i:(x,y,z) for i,x,y,z in rows if any((x,y,z))}
        assert d and u == 0.
    assert compose_review_pose('neutral',root) == ({},0.)
    for name in ('mouth25-lift','mouth50-lift'):
        d,u = compose_review_pose(name,root)
        assert d and u == (.25 if name.startswith('mouth25') else .5)
    try:
        compose_review_pose('left-smirk-unapproved',root)
    except ValueError:
        pass
    else:
        raise AssertionError('unknown review pose accepted')
    print('PASS: target/parser, source IDs, measured rest differential, holdout, post-bake and pinned asymmetric pose controls')


def main(argv):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--self-test', action='store_true')
    p.add_argument('--source-intake', type=pathlib.Path)
    p.add_argument('--base-obj', type=pathlib.Path)
    p.add_argument('--input-blend', type=pathlib.Path)
    p.add_argument('--input-sha256')
    p.add_argument('--object')
    p.add_argument('--source-id-attribute', choices=('source_id',), default='source_id')
    p.add_argument('--approved-source-sha256', help='Exact approved H02 full morphed source OBJ SHA256')
    p.add_argument('--weights', nargs=3, type=float)
    p.add_argument('--matrix', nargs=9, type=float, help='Raw hm08 delta to mesh-local 3x3, row major; approved by H02/H10')
    p.add_argument('--rest-bake-receipt', type=pathlib.Path)
    p.add_argument('--rest-bake-sha256')
    p.add_argument('--review-pose', choices=REVIEW_CHOICES)
    p.add_argument('--review-source-obj', type=pathlib.Path)
    p.add_argument('--review-reference-json', type=pathlib.Path)
    p.add_argument('--output-blend', type=pathlib.Path)
    a = p.parse_args(argv)
    if a.self_test:
        self_test()
        return
    if any(v is None for v in (a.source_intake,a.base_obj,a.input_blend,a.input_sha256,a.object,a.approved_source_sha256,a.weights,a.matrix,a.rest_bake_receipt,a.rest_bake_sha256,a.output_blend)):
        p.error('all production arguments are required; no default identity or transform')
    if a.output_blend.suffix != '.blend' or a.output_blend.exists() or not a.output_blend.parent.is_dir():
        p.error('output must be a fresh .blend in an existing directory')
    if hashlib.sha256(a.input_blend.read_bytes()).hexdigest() != a.input_sha256.lower():
        p.error('input blend pin mismatch')
    base = a.base_obj.read_bytes()
    if git_blob(base) != BASE_BLOB:
        p.error('base mesh pin mismatch')
    count, body = source_body(base)
    if a.review_pose:
        if a.review_source_obj is None or a.review_reference_json is None:
            p.error('exact review mode requires source OBJ and pinned reference JSON')
        if any(abs(w-1/3)>1e-8 for w in a.weights):
            p.error('exact review mode uses the pinned equal-third source blend only')
        try:
            review_error = exact_review_source(a.review_source_obj.read_bytes(),
                                               a.review_reference_json.read_bytes(),
                                               a.approved_source_sha256.lower())
            review_rows, review_jaw = compose_review_pose(a.review_pose,
                        pathlib.Path(__file__).resolve().parent/'starter-review-fit')
        except ValueError as exc:
            p.error(str(exc))
        names = ['H05_REVIEW_'+a.review_pose]
    else:
        if a.review_source_obj is not None or a.review_reference_json is not None:
            p.error('review source inputs require --review-pose')
        bank, names = source_bank(a.source_intake, count)
    m = [a.matrix[i:i+3] for i in (0,3,6)]
    det = m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])-m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])+m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0])
    if not all(map(math.isfinite,a.matrix)) or not math.isfinite(det) or abs(det)<1e-12:
        p.error('invalid source-to-mesh transform')
    import bpy
    bpy.ops.wm.open_mainfile(filepath=str(a.input_blend.resolve()))
    obj = bpy.data.objects.get(a.object)
    if obj is None or obj.type != 'MESH' or obj.data.shape_keys is not None or obj.data.users != 1:
        p.error('requires uniquely owned mesh without shape keys; never overwrite existing rig')
    try:
        ids = resolve_source_ids(obj, a.source_id_attribute, count, body, a.approved_source_sha256)
    except ValueError as exc:
        p.error(str(exc))
    raw_receipt = a.rest_bake_receipt.read_bytes()
    if hashlib.sha256(raw_receipt).hexdigest() != a.rest_bake_sha256.lower():
        p.error('rest-bake receipt pin mismatch')
    try:
        differential = validate_rest_bake(json.loads(raw_receipt),ids,
                                           [tuple(v.co) for v in obj.data.vertices],
                                           a.approved_source_sha256.lower(),m)
    except ValueError as exc:
        p.error(str(exc))
    prepared = {}
    omitted_nonbody = {}
    present = set(ids)
    for name in names:
        raw = review_rows if a.review_pose else blend_targets([bank[g][name] for g in GROUPS], a.weights)
        prepared[name] = rest_mapped_deltas(raw, ids, m, differential)
        omitted_nonbody[name] = sorted(set(raw).difference(present).difference(body))
    basis = obj.shape_key_add(name='Basis', from_mix=False)
    obj.data.shape_keys.use_relative = True
    for name, delta in prepared.items():
        key = obj.shape_key_add(name=name, from_mix=False)
        key.relative_key = basis
        key.value = 0.
        for i, v in enumerate(delta):
            key.data[i].co = tuple(basis.data[i].co[j]+v[j] for j in range(3))
    if a.review_pose:
        # Deliberately leave value zero; H10 must choose one static pose and
        # review body/jaw double-skinning before coupling the oral adapter.
        obj['h05_static_review_only'] = True
        obj['h05_review_pose'] = a.review_pose
        obj['h05_review_jaw_candidate'] = review_jaw
    bpy.ops.wm.save_as_mainfile(filepath=str(a.output_blend.resolve()), compress=True)
    print(json.dumps({'status':'candidate shapes only; artist/contact/export review required', 'keys':names, 'vertices':len(ids), 'input_sha256':a.input_sha256, 'output_sha256':hashlib.sha256(a.output_blend.read_bytes()).hexdigest(), 'weights':a.weights, 'matrix':m, 'source_id_attribute':a.source_id_attribute, 'approved_source_sha256':a.approved_source_sha256, 'rest_bake_sha256':a.rest_bake_sha256,'review_pose':a.review_pose,'review_jaw_candidate':review_jaw if a.review_pose else None,'review_source_max_error_dm':review_error if a.review_pose else None,'omitted_nonbody_source_ids':omitted_nonbody}, indent=2))


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:])

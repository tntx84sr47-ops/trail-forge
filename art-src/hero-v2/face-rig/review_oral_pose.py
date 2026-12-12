"""H05 G1.25: static review of pinned oral correctives on ONE H10 rig.

No runtime drivers, animation, export, or automatic artist approval.
Use a disposable Blender review scene, after attach_fitted_oral.attach().
The head and all other bones must remain in rest for this comparison.
Body lip expression/corrective is separate; this only controls oral meshes.
"""
import json
import math
from pathlib import Path
from attach_fitted_eyes import git, parse_obj
from attach_fitted_oral import MAP

ROOT = Path(__file__).resolve().parent
PIN = 'ca9458b6182db4b8688a7cc6170e7846d17e6e1a'
NEUTRAL = {'teeth': 'bebf1f2119bb3ff53d853a6cfb63f8700e5587ab',
           'tongue': 'c0e00ac1968fc30a337636a074a747330f7b608d'}
ARCH_PIN = '83194a48ef18ebc57d40c27ca3816050338791e5'
COUNTS = {'teeth': 3868, 'tongue': 226}
TOL = 2e-5  # metres, review replay tolerance; not contact clearance


def load_candidate():
    raw = (ROOT/'starter-review-fit/oral-preskin-correctives-review.json').read_bytes()
    if git(raw) != PIN:
        raise ValueError('corrective pin mismatch')
    j = json.loads(raw)
    cm = (ROOT/'oral-rigid-components.json').read_bytes()
    if git(cm) != MAP:
        raise ValueError('dental components pin mismatch')
    cm = json.loads(cm)
    rigid = {}
    for c in cm['rigidComponents']:
        for i in c['vertexIds']:
            if i in rigid:
                raise ValueError('duplicate rigid ID')
            rigid[i] = float(c['affiliation'] == 'lower')
    if len(rigid) != 2016:
        raise ValueError('wrong rigid count')
    data = {}
    for name, count in COUNTS.items():
        src = (ROOT/'starter-review-fit'/(name+'.obj')).read_bytes()
        if git(src) != NEUTRAL[name]:
            raise ValueError('neutral oral asset pin mismatch')
        verts, _, faces = parse_obj(src)
        e = j['results'][name]
        rows = e['weightRows']
        w = dict(rows)
        ids = set(cm['gumReview']['vertexIds']) if name == 'teeth' else set(range(count))
        if len(w) != len(rows) or set(w) != ids or len(verts) != count:
            raise ValueError('invalid tissue coverage')
        if any(not math.isfinite(v) or not 0 <= v <= 1 for v in w.values()):
            raise ValueError('invalid tissue weights')
        keys = {0.: {}}
        for key in e['preSkinKeys']:
            d = {i:(x,y,z) for i,x,y,z in key['rows']}
            if len(d) != len(key['rows']) or set(d) != ids:
                raise ValueError('invalid pre-skin coverage')
            if not all(math.isfinite(v) for xyz in d.values() for v in xyz):
                raise ValueError('invalid corrective coordinate')
            keys[key['u']] = d
        if sorted(keys) != [0., .25, .5, .75, 1.]:
            raise ValueError('unexpected knots')
        weights = {**rigid, **w} if name == 'teeth' else w
        if set(weights) != set(range(count)):
            raise ValueError('incomplete weights')
        data[name] = (verts, faces, weights, keys)
    if [k['u'] for k in j['knots']] != [0., .25, .5, .75, 1.]:
        raise ValueError('unexpected jaw knots')
    return j['knots'], data


def interpolate(knots, u):
    if not math.isfinite(u) or not 0 <= u <= 1:
        raise ValueError('review weight outside pinned domain')
    lo = min(3, int(u*4))
    a, b = knots[lo:lo+2]
    t = u*4-lo
    lerp = lambda x,y: (1-t)*x+t*y
    return (a['u'], b['u'], t, lerp(a['angleDeg'], b['angleDeg']),
            [lerp(x,y) for x,y in zip(a['translationDm'],b['translationDm'])])


def tongue_arch_rows(u):
    """Exact sampled 5% arch candidate; no interpolation or extrapolation.

    The reviewed raw jaw linear transform is a rotation around +X, so the
    blended linear map (1-w)I + wR fixes every X-only delta. The stored
    posed-space X-only offsets are therefore exactly pre-skin X offsets
    for this specific static affine; this is NOT true for general deltas.
    """
    raw = (ROOT/'starter-review-fit/tongue-arch-fit-review.json').read_bytes()
    if git(raw) != ARCH_PIN:
        raise ValueError('tongue arch candidate pin mismatch')
    j = json.loads(raw)
    if (j['pins']['oral'] != PIN or j['pins']['tongue'] != NEUTRAL['tongue']
            or j['selection']['fraction'] != .05):
        raise ValueError('tongue arch candidate dependency mismatch')
    samples = {0.: {}}
    for state in j['selectedPoseRows']:
        rows = state['rows']
        d = {i:x for i,x,y,z in rows}
        if (state['fraction'] != .05 or state['u'] in samples or len(d) != len(rows)
                or any(type(i) is not int or not 0 <= i < 226
                       or not math.isfinite(x) or abs(x) > .009
                       or y != 0 or z != 0 for i,x,y,z in rows)):
            raise ValueError('invalid X-only tongue arch offset')
        samples[state['u']] = d
    if sorted(samples) != [i/16 for i in range(9)] or u not in samples:
        raise ValueError('arch candidate restricted to exact reviewed samples 0..0.5')
    return samples[u]


def body_snapshot(body, deps):
    """Read the evaluated joined skin, preserving exact source correspondence."""
    obj = body.evaluated_get(deps)
    mesh = obj.to_mesh()
    try:
        attr = mesh.attributes.get('source_id')
        if (attr is None or attr.domain != 'POINT' or attr.data_type != 'INT'
                or len(mesh.vertices) != 13380):
            raise ValueError('integrated review requires intact source skin')
        ids = [v.value for v in attr.data]
        if len(ids) != len(mesh.vertices) or set(ids) != set(range(13380)):
            raise ValueError('evaluated skin source IDs not bijective')
        return {i:tuple(v.co) for i,v in zip(ids,mesh.vertices)}
    finally:
        obj.to_mesh_clear()


def check_skin_unchanged(before, after, tolerance=TOL):
    """The exact imported static mouth shape already includes jaw opening."""
    if set(before) != set(after) or not before:
        raise ValueError('body review correspondence changed')
    worst = 0.
    worst_id = None
    for i,p in before.items():
        q = after[i]
        if len(p)!=3 or len(q)!=3 or not all(map(math.isfinite,(*p,*q))):
            raise ValueError('nonfinite evaluated skin coordinate')
        error = math.dist(p,q)
        if error > worst:
            worst, worst_id = error,i
    if worst > tolerance:
        raise ValueError('jaw double-deforms imported body: source ID %s, %.6g m'%(worst_id,worst))
    return {'vertices':len(before),'maxExtraSkinMotionM':worst,'worstSourceId':worst_id}


def apply_static(arm, body, stage, u, *, explicit_review=False, review_tongue_arch=False,
                 integrated_body_review=False):
    """Apply a single static oral pose and verify actual evaluated vertices.

    stage is authoritative H05 stage receipt. Existing attached oral objects
    must have the pinned neutral geometry and exact candidate weights.
    For imported H05 static mouth shapes, integrated_body_review=True checks\n    the selected skin shape and verifies that jaw motion adds no unintended\n    skin deformation. This mode never changes or clears body weights.\n    On failure the newly created oral keys and jaw pose are rolled back.
    Call on a fresh copy for each pose, not in the gameplay build.
    """
    if explicit_review is not True:
        raise ValueError('explicit disposable-scene review opt-in required')
    import bpy
    from mathutils import Matrix, Vector
    knots, data = load_candidate()
    ka,kb,t,angle,shift = interpolate(knots,u)
    arch = tongue_arch_rows(u) if review_tongue_arch else {}
    s = stage['metresPerRawUnit']
    origin = stage['rawOriginXYZ']
    if (not math.isfinite(s) or s <= 0 or len(origin) != 3
            or not all(math.isfinite(x) for x in origin)
            or stage['axisConvention'] != 'source-X,Yup,Zfront_to_blender-X,-Yfront,Zup'
            or stage['deltaMatrix'] != [s,0,0,0,0,-s,0,s,0]
            or body.get('source_sha256') != stage['sourceSha256']
            or body.parent != arm or not body.matrix_local.is_identity):
        raise ValueError('stage/body transform mismatch')
    jaw = arm.pose.bones.get('jaw')
    if (jaw is None or jaw.parent is None or jaw.parent.name != 'head'
            or arm.animation_data is not None
            or any(b.constraints or not b.matrix_basis.is_identity for b in arm.pose.bones)
            or arm.data.pose_position != 'POSE'):
        raise ValueError('requires unconstrained unanimated rest rig, jaw under head')
    body_before = None
    shape_keys = body.data.shape_keys
    active = [] if shape_keys is None else [k for k in list(shape_keys.key_blocks)[1:]
                                               if abs(k.value)>1e-8]
    if integrated_body_review:
        expected_names = {0.: {'neutral'}, .25: {'mouth25-base','mouth25-lift'},
                          .5: {'mouth50-base','mouth50-lift'}}
        name = body.get('h05_review_pose')
        if (body.get('h05_static_review_only') is not True
                or name not in expected_names.get(u,set())
                or body.get('h05_review_jaw_candidate') != u
                or shape_keys is None or not shape_keys.use_relative
                or shape_keys.animation_data is not None or body.animation_data is not None
                or len(shape_keys.key_blocks) != 2 or len(active) != 1
                or active[0].name != 'H05_REVIEW_'+name
                or abs(active[0].value-1.)>1e-8
                or active[0].mute or active[0].vertex_group
                or active[0].relative_key != shape_keys.reference_key):
            raise ValueError('select exactly one matching H05 imported static mouth key at 1')
        bpy.context.view_layer.update()
        body_before = body_snapshot(body,bpy.context.evaluated_depsgraph_get())
    elif active or body.get('h05_static_review_only'):
        raise ValueError('imported or active body shapes require integrated_body_review')
    # x_mesh = C*x_raw; A_mesh = C*A_raw*C^-1, including translated origin.
    C = Matrix(((s,0,0,-s*origin[0]),(0,0,-s,s*origin[2]),
                (0,s,0,-s*origin[1]),(0,0,0,1)))
    A = Matrix.Rotation(math.radians(angle),4,'X')
    A.translation = Vector(shift)
    M = C @ A @ C.inverted()
    objects = {}
    for name,(verts,faces,weights,keys) in data.items():
        obj = bpy.data.objects.get('H05_'+name)
        if (obj is None or obj.parent != arm or not obj.matrix_local.is_identity
                or obj.get('h05_review_only') is not True
                or obj.get('source_sha256') != stage['sourceSha256']
                or obj.data.shape_keys is not None or obj.animation_data is not None
                or obj.constraints or len(obj.data.vertices) != len(verts)
                or len(obj.data.polygons) != len(faces)):
            raise ValueError('unexpected oral mesh: '+name)
        mods = list(obj.modifiers)
        if (len(mods) != 1 or mods[0].type != 'ARMATURE' or mods[0].object != arm
                or mods[0].use_deform_preserve_volume or not mods[0].use_vertex_groups
                or mods[0].use_bone_envelopes or mods[0].vertex_group
                or not mods[0].show_viewport or not mods[0].show_render):
            raise ValueError('requires plain linear skinning: '+name)
        if any(list(p.vertices) != [i for i,_ in face]
               for p,face in zip(obj.data.polygons,faces)):
            raise ValueError('oral topology mismatch: '+name)
        for i,v in enumerate(obj.data.vertices):
            if (v.co - C @ Vector(verts[i])).length > TOL:
                raise ValueError('neutral fit differs from pinned recipe: '+name)
            groups = {obj.vertex_groups[g.group].name:g.weight for g in v.groups}
            w = weights[i]
            if (set(groups)-{'head','jaw'} or abs(groups.get('jaw',0)-w)>1e-6
                    or abs(groups.get('head',0)-(1-w))>1e-6):
                raise ValueError('candidate weight mismatch: '+name)
        objects[name] = obj
    before = jaw.matrix_basis.copy()
    changed = []
    expected = {}
    try:
        for name,obj in objects.items():
            verts,_,weights,keys = data[name]
            changed.append(obj)
            basis = obj.shape_key_add(name='Basis')
            key = obj.shape_key_add(name='H05_review_preskin')
            expected[name] = []
            for i,v in enumerate(basis.data):
                a = keys[ka].get(i,(0,0,0))
                b = keys[kb].get(i,(0,0,0))
                d = Vector([(1-t)*x+t*y for x,y in zip(a,b)])
                if name == 'tongue':
                    d.x += arch.get(i,0.)
                p = v.co + C.to_3x3() @ d
                key.data[i].co = p
                w = weights[i]
                expected[name].append((1-w)*p+w*(M@p))
            key.value = 1.
        # Pose matrix is armature-space, not raw Euler or raw translation.
        jaw.matrix = M @ jaw.bone.matrix_local
        bpy.context.view_layer.update()
        deps = bpy.context.evaluated_depsgraph_get()
        result = {}
        for name,obj in objects.items():
            ev = obj.evaluated_get(deps)
            mesh = ev.to_mesh()
            try:
                if len(mesh.vertices) != len(expected[name]):
                    raise ValueError('evaluated vertex count mismatch')
                worst = max((v.co-p).length for v,p in zip(mesh.vertices,expected[name]))
                if worst > TOL:
                    raise ValueError('actual LBS replay mismatch: %s %.6g m'%(name,worst))
                result[name] = {'vertices':len(mesh.vertices),'maxErrorM':worst}
            finally:
                ev.to_mesh_clear()
        body_check = None
        if body_before is not None:
            body_check = check_skin_unchanged(body_before,body_snapshot(body,deps))
        return {'status':'static review only; not aesthetic or contact approval',
                'u':u,'rawJawAngleDeg':angle,'rawJawTranslationDm':shift,
                'correctiveBlob':PIN,
                'tongueArchBlob':ARCH_PIN if review_tongue_arch else None,
                'tongueArchRows':len(arch),'integratedBodyCheck':body_check,'evaluated':result}
    except Exception:
        jaw.matrix_basis = before
        for obj in changed:
            if obj.data.shape_keys is not None:
                obj.shape_key_clear()
        bpy.context.view_layer.update()
        raise

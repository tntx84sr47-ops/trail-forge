"""H05 static eye gaze review on the same H10 rig, never runtime/export.
Run on a disposable copy after attach_fitted_eyes.attach and static body
shape import. Keep head/jaw at rest. One discrete reviewed gaze per copy.
"""
import json
import math
from pathlib import Path
from attach_fitted_eyes import git, sha, parse_obj, prepare, EYE_IDS
from import_face_targets import exact_review_source
from review_oral_pose import body_snapshot, check_skin_unchanged

ROOT = Path(__file__).resolve().parent
GAZE_PIN = 'ed99e3e5714080d452e7b2de23324adf1212530c'
FITTED_PIN = '22c32699faa206062f4f335121a397a5863d828b'
GAZES = ((-20,10),(0,0),(20,-10))
TOL = 2e-5  # metres; numerical parity, NOT anatomical contact tolerance


def rotate_raw(v,yaw,pitch):
    """Explicit raw +Y yaw AFTER +X pitch; static candidate convention."""
    a,b = math.radians(yaw),math.radians(pitch)
    x,y,z = v
    y,z = math.cos(b)*y-math.sin(b)*z,math.sin(b)*y+math.cos(b)*z
    return (math.cos(a)*x+math.sin(a)*z,y,-math.sin(a)*x+math.cos(a)*z)


def load_gaze():
    data = (ROOT/'starter-review-fit/blink-gaze-three-quarter.json').read_bytes()
    if git(data) != GAZE_PIN:
        raise ValueError('gaze evidence pin mismatch')
    j = json.loads(data)
    if j['lowEyesBlob'] != FITTED_PIN or {(x['yawDeg'],x['pitchRawXDeg']) for x in j['stats']} != set(GAZES):
        raise ValueError('gaze dependency mismatch')
    data = (ROOT/'starter-review-fit/eyes-low.obj').read_bytes()
    if git(data) != FITTED_PIN:
        raise ValueError('fitted eye pin mismatch')
    return j,parse_obj(data)


def apply_static_gaze(arm,body,stage_dir,fit_dir,neutral_path,reference_path,
                      yaw,pitch,*,explicit_review=False):
    """Pose only the attached eye bones, verify all 96 actual evaluated eye
    positions and all 13380 evaluated body vertices. Roll back on failure.
    Neither this operation nor passing it establishes eyelid contact.
    """
    if explicit_review is not True or (yaw,pitch) not in GAZES:
        raise ValueError('explicit disposable review and exact sampled gaze required')
    import bpy
    from mathutils import Matrix, Vector
    stage_dir,fit_dir = Path(stage_dir),Path(fit_dir)
    stage = json.loads((stage_dir/'receipt.json').read_text())
    fit = json.loads((fit_dir/'receipt.json').read_text())
    source = (stage_dir/'joined-source.obj').read_bytes()
    exact_review_source(source,Path(reference_path).read_bytes(),stage['sourceSha256'])
    fitted = (fit_dir/'low-poly.obj').read_bytes()
    review, (refv,refuv,reff) = load_gaze()
    actualv,actualuv,actualf = parse_obj(fitted)
    if (len(actualv)!=96 or actualuv!=refuv or actualf!=reff
            or any(math.dist(a,b)>2e-7 for a,b in zip(actualv,refv))):
        raise ValueError('eye fit differs from exact starter review')
    data = prepare(source,stage,fit,fitted,Path(neutral_path).read_bytes(),
                   (fit_dir/'brown_eye.png').read_bytes())
    if (arm.type!='ARMATURE' or body.type!='MESH' or body.parent!=arm
            or not body.matrix_local.is_identity
            or body.get('source_sha256')!=stage['sourceSha256']
            or arm.animation_data is not None or arm.data.pose_position!='POSE'
            or any(b.constraints or not b.matrix_basis.is_identity for b in arm.pose.bones)):
        raise ValueError('requires one unanimated rest armature and exact staged body')
    # Static body shape may already be set by the caller; never change it.
    if body.animation_data is not None or (body.data.shape_keys is not None
                                           and body.data.shape_keys.animation_data is not None):
        raise ValueError('requires static body review')
    s = stage['metresPerRawUnit']
    origin = stage['rawOriginXYZ']
    C = Matrix(((s,0,0,-s*origin[0]),(0,0,-s,s*origin[2]),
                (0,s,0,-s*origin[1]),(0,0,0,1)))
    R = Matrix.Rotation(math.radians(yaw),4,'Y') @ Matrix.Rotation(math.radians(pitch),4,'X')
    objects = {}
    for index,(name,entry) in enumerate(data.items()):
        bone = arm.pose.bones.get(name)
        obj = bpy.data.objects.get('H05_'+name)
        pivot = Vector(entry['pivot'])
        if (bone is None or bone.parent is None or bone.parent.name!='head'
                or (bone.bone.head_local-pivot).length>TOL
                or (pivot-C @ Vector(review['pivotsDm'][index])).length>TOL):
            raise ValueError('eye pivot differs from sampled reference: '+name)
        if (obj is None or obj.type!='MESH' or obj.parent!=arm
                or not obj.matrix_local.is_identity or obj.constraints
                or obj.animation_data is not None or obj.data.shape_keys is not None
                or obj.get('source_sha256')!=stage['sourceSha256']
                or len(obj.data.vertices)!=48 or len(obj.data.polygons)!=43):
            raise ValueError('missing exact attached eye: '+name)
        mods = list(obj.modifiers)
        if (len(mods)!=1 or mods[0].type!='ARMATURE' or mods[0].object!=arm
                or not mods[0].use_vertex_groups or mods[0].use_bone_envelopes
                or mods[0].vertex_group or not mods[0].show_viewport
                or not mods[0].show_render):
            raise ValueError('unsupported eye modifier')
        if any(list(poly.vertices)!=face for poly,face in zip(obj.data.polygons,entry['faces'])):
            raise ValueError('eye topology mismatch')
        for v,p in zip(obj.data.vertices,entry['vertices']):
            groups = {obj.vertex_groups[g.group].name:g.weight for g in v.groups}
            if (math.dist(v.co,p)>TOL or set(groups)!={name}
                    or abs(groups[name]-1.)>1e-6):
                raise ValueError('eye neutral or rigid weight mismatch')
        # Preserve the measured pivot in mesh coordinates; do not use guessed bone-local Euler.
        rawpivot = Vector(review['pivotsDm'][index])
        A = Matrix.Translation(rawpivot) @ R @ Matrix.Translation(-rawpivot)
        M = C @ A @ C.inverted()
        expected = []
        for v in obj.data.vertices:
            raw = C.inverted() @ v.co
            moved = rawpivot + Vector(rotate_raw(raw-rawpivot,yaw,pitch))
            expected.append(C @ moved)
        objects[name] = (obj,bone,M,expected,bone.matrix_basis.copy())
    bpy.context.view_layer.update()
    before = body_snapshot(body,bpy.context.evaluated_depsgraph_get())
    try:
        for obj,bone,M,_,_ in objects.values():
            bone.matrix = M @ bone.bone.matrix_local
        bpy.context.view_layer.update()
        deps = bpy.context.evaluated_depsgraph_get()
        results = {}
        for name,(obj,bone,M,expected,_) in objects.items():
            ev = obj.evaluated_get(deps)
            mesh = ev.to_mesh()
            try:
                if len(mesh.vertices)!=len(expected):
                    raise ValueError('evaluated eye vertex count mismatch')
                worst = max((v.co-p).length for v,p in zip(mesh.vertices,expected))
                if not math.isfinite(worst) or worst>TOL:
                    raise ValueError('evaluated gaze mismatch: '+name)
                results[name] = {'vertices':len(expected),'maxErrorM':worst}
            finally:
                ev.to_mesh_clear()
        skin = check_skin_unchanged(before,body_snapshot(body,deps))
        return {'status':'static gaze review only, no contact or visual approval',
                'yawRawYDeg':yaw,'pitchRawXDeg':pitch,'gazeEvidenceBlob':GAZE_PIN,
                'rotationOrder':'raw Y yaw after X pitch',
                'eyes':results,'bodyExtraMotion':skin}
    except Exception:
        for _,bone,_,_,basis in objects.values():
            bone.matrix_basis = basis
        bpy.context.view_layer.update()
        raise

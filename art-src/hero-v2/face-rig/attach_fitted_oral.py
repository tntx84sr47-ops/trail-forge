"""H05 oral attachment for the single H10/LEAD rig, not an alternate skeleton.
Run fit_oral_proxy.mjs on the authoritative staged OBJ, then author gum/tongue
weights and review jaw pivot/occlusion in Blender. No automatic soft-tissue
weights; no morph-driven refit. This module deliberately fails closed.
"""
import json
import math
from pathlib import Path
from attach_fitted_eyes import BASE, sha, git, parse_obj

MAP = 'b3e7ef10a011316c3931a5c26c6370574b8c2de2'
ASSETS = {
    'teeth': ('ca5cdd969d151d4a474bfa13764c7d6d8919a4ff',
              'teeth.png', '338b9e2c2fd123f5e88a3ff2b25ab3269c7c7cd8', 3868, 3560),
    'tongue': ('c9f843d22df386b50c6952ad773fa6719621f1f8',
               'tongue01_diffuse.png', 'a61ec5717fab516281952401d033132ba04a5ff1', 226, 224),
}

def prepare(source, stage, fit, component_map, assets, authored):
    """Pure validation and source-space conversion, independently of Blender.

    assets[name] = (fitted OBJ bytes, original OBJ bytes, texture bytes).
    authored = {sourceSha256, teethSha256, tongueSha256,
                gumJaw: {str(original_id): 0..1}, tongueJaw: {...}}.
    Artist values are explicit head/jaw blends, NOT automatic affiliation.
    """
    digest = sha(source)
    if (stage['baseGitBlob'] != BASE or stage['sourceSha256'] != digest
            or stage['sourceVertices'] != 19158 or stage['bodyIds'] != 13380
            or stage['sourceIdBase'] != 0 or stage['sourceIdAttribute'] != 'source_id'
            or fit['inputSha256'] != digest or authored['sourceSha256'] != digest
            or git(component_map) != MAP):
        raise ValueError('stage, fit, authored weights or component pin mismatch')
    if stage['axisConvention'] != 'source-X,Yup,Zfront_to_blender-X,-Yfront,Zup':
        raise ValueError('unsupported axis convention')
    s, origin = stage['metresPerRawUnit'], stage['rawOriginXYZ']
    if (type(s) not in (int,float) or not math.isfinite(s) or s <= 0
            or len(origin) != 3 or not all(map(math.isfinite,origin))
            or stage['deltaMatrix'] != [s,0,0,0,0,-s,0,s,0]):
        raise ValueError('invalid source transform')
    if len(parse_obj(source)[0]) != 19158:
        raise ValueError('wrong staged vertex count')
    cm = json.loads(component_map)
    rigid = {}
    counts = {'head':0,'jaw':0}
    for c in cm['rigidComponents']:
        bone = {'upper':'head','lower':'jaw'}[c['affiliation']]
        ids = c['vertexIds']
        if c['proposedBone'] != bone or len(ids) != 63 or len(set(ids)) != 63 or c['quadCount'] != 56:
            raise ValueError('invalid dental component')
        counts[bone] += 1
        for i in ids:
            if i in rigid: raise ValueError('duplicate dental ID')
            rigid[i] = 1.0 if bone == 'jaw' else 0.0
    gum = set(cm['gumReview']['vertexIds'])
    if counts != {'head':16,'jaw':16} or len(gum) != 1852 or gum & rigid.keys() or gum | rigid.keys() != set(range(3868)):
        raise ValueError('incomplete tooth/tissue partition')
    def weights(rows, ids):
        if set(rows) != {str(i) for i in ids}:
            raise ValueError('artist weights must cover every tissue ID exactly')
        result = {}
        for i in ids:
            w = rows[str(i)]
            if type(w) not in (int,float) or not math.isfinite(w) or not 0 <= w <= 1:
                raise ValueError('invalid authored jaw weight')
            result[i] = float(w)
        return result
    jaw = {'teeth': {**rigid, **weights(authored['gumJaw'],gum)},
           'tongue': weights(authored['tongueJaw'],range(226))}
    result = {}
    for name,(original_pin,tex_name,tex_pin,n,nf) in ASSETS.items():
        fitted, original, texture = assets[name]
        if (git(original) != original_pin or git(texture) != tex_pin
                or sha(fitted) != fit['hashes'][name+'.obj']
                or sha(texture) != fit['hashes'][tex_name]
                or sha(fitted) != authored[name+'Sha256']):
            raise ValueError('oral asset hash mismatch: '+name)
        v,uv,f = parse_obj(fitted)
        ov,ouv,of = parse_obj(original)
        if len(v) != n or len(ov) != n or len(f) != nf or f != of or uv != ouv:
            raise ValueError('oral topology / UV correspondence changed: '+name)
        if any(len(set(i for i,_ in q)) != 4 for q in f):
            raise ValueError('degenerate face: '+name)
        result[name] = {
            'vertices': [(s*(x-origin[0]),-s*(z-origin[2]),s*(y-origin[1])) for x,y,z in v],
            'faces': [[i for i,_ in q] for q in f],
            'uv': [[uv[j] for _,j in q] for q in f],
            'jaw': jaw[name],
        }
    return result

def attach(arm, body, stage_dir, fit_dir, weights_path):
    """Create two separate meshes with exact source UVs and authored weights.
    H10 supplies the reviewed jaw child of head, in rest pose. No export here.
    """
    import bpy
    root = Path(__file__).resolve().parent
    stage_dir,fit_dir = Path(stage_dir),Path(fit_dir)
    stage = json.loads((stage_dir/'receipt.json').read_text())
    fit = json.loads((fit_dir/'receipt.json').read_text())
    authored = json.loads(Path(weights_path).read_text())
    oral = root/'oral-source-intake'/'data'
    original = {'teeth':oral/'teeth'/'teeth_base'/'teeth_base.obj',
                'tongue':oral/'tongue'/'tongue01'/'tongue01.obj'}
    assets = {name:((fit_dir/(name+'.obj')).read_bytes(), original[name].read_bytes(),
                    (fit_dir/spec[1]).read_bytes()) for name,spec in ASSETS.items()}
    data = prepare((stage_dir/'joined-source.obj').read_bytes(),stage,fit,
                   (root/'oral-rigid-components.json').read_bytes(),assets,authored)
    if (arm.type != 'ARMATURE' or body.type != 'MESH' or body.parent != arm
            or body.get('source_sha256') != stage['sourceSha256']
            or body.data.attributes.get('source_id') is None
            or not body.matrix_local.is_identity):
        raise ValueError('requires staged body in armature-local coordinates')
    bone = arm.data.bones.get('jaw')
    if bone is None or bone.parent is None or bone.parent.name != 'head':
        raise ValueError('H10 must provide reviewed jaw child of head')
    if any(not b.matrix_basis.is_identity for b in arm.pose.bones):
        raise ValueError('attach in rest pose only')
    if any(bpy.data.objects.get('H05_'+name) for name in data):
        raise ValueError('oral object already exists')
    created = []
    for name,entry in data.items():
        mesh = bpy.data.meshes.new('H05_'+name)
        mesh.from_pydata(entry['vertices'],[],entry['faces'])
        mesh.update()
        if mesh.validate(verbose=True,clean_customdata=False):
            raise ValueError('Blender altered oral topology')
        layer = mesh.uv_layers.new(name='UVMap')
        for poly,expected,row in zip(mesh.polygons,entry['faces'],entry['uv']):
            if list(poly.vertices) != expected:
                raise ValueError('oral loop order changed')
            for li,uv in zip(poly.loop_indices,row): layer.data[li].uv = uv
            poly.use_smooth = True
        obj = bpy.data.objects.new('H05_'+name,mesh)
        bpy.context.scene.collection.objects.link(obj)
        obj.parent = arm
        mat = bpy.data.materials.new('H05_'+name+'_review')
        mat.use_nodes = True
        bs = mat.node_tree.nodes.get('Principled BSDF')
        bs.inputs['Roughness'].default_value = .42 if name == 'teeth' else .50
        tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(str((fit_dir/ASSETS[name][1]).resolve()),check_existing=False)
        tex.image.colorspace_settings.name = 'sRGB'
        tex.image.pack()
        mat.node_tree.links.new(tex.outputs['Color'],bs.inputs['Base Color'])
        mesh.materials.append(mat)
        head = obj.vertex_groups.new(name='head')
        jaw = obj.vertex_groups.new(name='jaw')
        for i,w in entry['jaw'].items():
            if w < 1: head.add([i],1-w,'REPLACE')
            if w > 0: jaw.add([i],w,'REPLACE')
        mod = obj.modifiers.new('H05_OralSkin','ARMATURE')
        mod.object = arm
        obj['source_sha256'] = stage['sourceSha256']
        obj['h05_review_only'] = True
        created.append(obj)
    return created

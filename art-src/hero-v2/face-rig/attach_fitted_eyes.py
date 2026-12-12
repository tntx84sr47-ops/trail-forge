"""H05 first textured eyes: existing fitted low-poly source, one existing H10 rig.
Call from the LEAD Blender builder after source staging and before export.
Do not run on the old mesh with merged placeholder eyes. H10 creates/approves
eye_l and eye_r under head; this module does not change the skeleton.
"""
import hashlib
import json
import math
from pathlib import Path

BASE='d26635e9326e3cca30778fd7b9c00062b03cce09'
LOW='e33bdde03a510733a83d47c2b09d53d39e6278a2'  # neutral fitted reference, topology only
TEX='bda1b4b0d94f4b7b34ca4f58063eab04f05cd2e7'
EYE_IDS={'eye_l': tuple(range(13606,13614)), 'eye_r': tuple(range(13614,13622))}
def sha(data):
    return hashlib.sha256(data).hexdigest()
def git(data):
    return hashlib.sha1(('blob %d\0'%len(data)).encode()+data).hexdigest()

def parse_obj(data):
    v=[]; uv=[]; f=[]
    for line in data.decode('utf-8').splitlines():
        t=line.split()
        if not t: continue
        if t[0]=='v':
            p=tuple(map(float,t[1:]))
            if len(p)!=3 or not all(map(math.isfinite,p)): raise ValueError('invalid position')
            v.append(p)
        elif t[0]=='vt':
            p=tuple(map(float,t[1:]))
            if len(p)!=2 or not all(map(math.isfinite,p)): raise ValueError('invalid UV')
            uv.append(p)
        elif t[0]=='f':
            q=tuple(tuple(int(z)-1 for z in x.split('/')) for x in t[1:])
            if len(q)!=4 or any(len(x)!=2 for x in q): raise ValueError('expected quad with UV')
            f.append(q)
    if any(i<0 or i>=len(v) or j<0 or j>=len(uv) for q in f for i,j in q):
        raise ValueError('out of range face indices')
    return v,uv,f

def prepare(source, stage, fit, fitted, neutral, texture):
    if (stage['baseGitBlob']!=BASE or stage['sourceVertices']!=19158
        or stage['sourceIdBase']!=0 or stage['sourceIdAttribute']!='source_id'
        or stage['bodyIds']!=13380 or sha(source)!=stage['sourceSha256']
        or str(fit['inputSha256']).lower()!=stage['sourceSha256']):
        raise ValueError('source receipt mismatch')
    if (sha(fitted)!=fit['assets']['low-poly']['sha256'] or git(neutral)!=LOW
        or git(texture)!=TEX):
        raise ValueError('eye asset receipt or source pin mismatch')
    if stage['axisConvention']!='source-X,Yup,Zfront_to_blender-X,-Yfront,Zup':
        raise ValueError('unsupported axis convention')
    s=stage['metresPerRawUnit']; origin=stage['rawOriginXYZ']
    if (not isinstance(s,(float,int)) or isinstance(s,bool) or not math.isfinite(s)
        or s<=0 or len(origin)!=3 or not all(map(math.isfinite,origin))):
        raise ValueError('invalid transform')
    if stage['deltaMatrix']!=[s,0.,0.,0.,0.,-s,0.,s,0.]:
        raise ValueError('transform disagreement')
    def point(v):
        x,y,z=(v[k]-origin[k] for k in range(3))
        return (s*x,-s*z,s*y)
    raw,_,_=parse_obj(source)
    v,uv,faces=parse_obj(fitted); _,refuv,reff=parse_obj(neutral)
    if len(raw)!=19158 or len(v)!=96 or len(faces)!=86 or uv!=refuv or faces!=reff:
        raise ValueError('unexpected eye topology or UV change')
    result={}
    for bone,ids in EYE_IDS.items():
        start=0 if bone=='eye_l' else 48
        end=start+48
        fs=[q for q in faces if all(start<=i<end for i,_ in q)]
        if len(fs)!=43 or set(i for q in fs for i,_ in q)!=set(range(start,end)):
            raise ValueError('cross-eye topology or incomplete component')
        rawpivot=tuple(sum(raw[i][k] for i in ids)/len(ids) for k in range(3))
        if (bone=='eye_l' and rawpivot[0]<=0) or (bone=='eye_r' and rawpivot[0]>=0):
            raise ValueError('eye side mismatch')
        result[bone]={'vertices':[point(x) for x in v[start:end]],
                      'faces':[[i-start for i,_ in q] for q in fs],
                      'uv':[[uv[j] for _,j in q] for q in fs],
                      'pivot':point(rawpivot)}
    return result

def attach(arm,body,stage_dir,fit_dir,neutral_path):
    """Return two separate textured skinned objects; no export/default changes."""
    import bpy
    from mathutils import Vector
    stage_dir=Path(stage_dir); fit_dir=Path(fit_dir)
    stage=json.loads((stage_dir/'receipt.json').read_text())
    fit=json.loads((fit_dir/'receipt.json').read_text())
    texture_path=fit_dir/'brown_eye.png'
    data=prepare((stage_dir/'joined-source.obj').read_bytes(),stage,fit,
                 (fit_dir/'low-poly.obj').read_bytes(),Path(neutral_path).read_bytes(),
                 texture_path.read_bytes())
    if (arm.type!='ARMATURE' or body.type!='MESH' or body.parent!=arm
        or body.get('source_sha256')!=stage['sourceSha256']
        or any(m.name in ('H_EyeWhite','H_Iris') for m in body.data.materials if m)):
        raise ValueError('requires separate staged body, no placeholder eye material')
    if not body.data.attributes.get('source_id'):
        raise ValueError('source correspondence lost')
    for bone,entry in data.items():
        b=arm.data.bones.get(bone)
        if b is None or b.parent is None or b.parent.name!='head':
            raise ValueError('H10 must provide eye bone under head: '+bone)
        if (b.head_local-Vector(entry['pivot'])).length>0.0005:
            raise ValueError('H10 pivot differs from source helper by >0.5mm: '+bone)
        if bpy.data.objects.get('H05_'+bone):
            raise ValueError('eye object already exists')
    # First candidate: opaque textured low LOD. Do not use blue outer-shell
    # UV island or legacy litsphere shader. Cornea/high LOD separately reviewed.
    mat=bpy.data.materials.new('H05_EyePigment')
    mat.use_nodes=True
    mat.use_backface_culling=True
    nodes=mat.node_tree.nodes
    bs=nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=.34
    tex=nodes.new('ShaderNodeTexImage')
    tex.image=bpy.data.images.load(str(texture_path.resolve()),check_existing=False)
    tex.image.colorspace_settings.name='sRGB'
    tex.image.pack()
    mat.node_tree.links.new(tex.outputs['Color'],bs.inputs['Base Color'])
    result=[]
    for bone,entry in data.items():
        mesh=bpy.data.meshes.new('H05_'+bone)
        mesh.from_pydata(entry['vertices'],[],entry['faces'])
        mesh.update()
        if mesh.validate(verbose=True,clean_customdata=False):
            raise ValueError('Blender altered fitted topology')
        layer=mesh.uv_layers.new(name='UVMap')
        for poly,row,expected in zip(mesh.polygons,entry['uv'],entry['faces']):
            if list(poly.vertices)!=expected:
                raise ValueError('eye loop order changed')
            for li,uv in zip(poly.loop_indices,row): layer.data[li].uv=uv
            poly.use_smooth=True
        obj=bpy.data.objects.new('H05_'+bone,mesh)
        bpy.context.scene.collection.objects.link(obj)
        obj.parent=arm
        mesh.materials.append(mat)
        group=obj.vertex_groups.new(name=bone)
        group.add(list(range(len(mesh.vertices))),1.,'REPLACE')
        mod=obj.modifiers.new('H05_EyeSkin','ARMATURE')
        mod.object=arm
        obj['source_sha256']=stage['sourceSha256']
        result.append(obj)
    return result

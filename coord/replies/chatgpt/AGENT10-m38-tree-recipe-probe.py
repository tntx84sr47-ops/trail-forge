#!/usr/bin/env python3
"""Review-only transformations of pinned exported glTF, not a new exporter.
Isolate existing web forest PBR and static vertex-color recipe; preserve geometry.
"""
import base64, copy, hashlib, json, math, re, struct, sys
from pathlib import Path
source, out = map(Path, sys.argv[1:])
out.mkdir(parents=True, exist_ok=False)
raw = source.read_bytes()
assert hashlib.sha256(raw).hexdigest() == '9d0a5aedb38bf23e0c646d6025c4d15e5b47b33fd3478a340fa155093c61c769'
a = json.loads(raw)
pbr, baked = copy.deepcopy(a), copy.deepcopy(a)
mesh_ids = [i for i,m in enumerate(a['meshes']) if m.get('name') in {'PineTree_1','CommonTree_2','BirchTree_1','PineTree_3'}]
assert mesh_ids == [1,2,3,4]
material_ids = {p['material'] for i in mesh_ids for p in a['meshes'][i]['primitives']}
assert len(material_ids) == 10
assert not any(p['material'] in material_ids for i,m in enumerate(a['meshes']) if i not in mesh_ids for p in m['primitives'])
for i in material_ids:
    for doc in [pbr,baked]:
        m = doc['materials'][i]
        p = m['pbrMetallicRoughness']
        assert abs(p['metallicFactor']-.4)<1e-6 and abs(p['roughnessFactor']-.415087103843689)<1e-7
        p.update(metallicFactor=0,roughnessFactor=.88)
        m['doubleSided'] = True
    baked['materials'][i]['pbrMetallicRoughness']['baseColorFactor'] = [1,1,1,1]
rows = []
for i in mesh_ids:
    nodes = [n for n in a['nodes'] if n.get('mesh')==i]
    assert nodes and all('matrix' not in n and n.get('translation')==[0,0,0] and n.get('rotation')==nodes[0]['rotation'] and n.get('scale')==nodes[0]['scale'] for n in nodes)
    # Parent template RootNode is identity; source instance transform is excluded.
    parents = [n for n in a['nodes'] if any(a['nodes'][k].get('mesh')==i for k in n.get('children',[]))]
    assert len(parents)==len(nodes) and all(n.get('translation')==[0,0,0] and n.get('rotation')==[0,0,0,1] and n.get('scale')==[1,1,1] for n in parents)
    qx,qy,qz,qw=nodes[0]['rotation']
    norm=math.sqrt(qx*qx+qy*qy+qz*qz+qw*qw)
    qx,qy,qz,qw=[v/norm for v in [qx,qy,qz,qw]]
    sx,sy,sz=nodes[0]['scale']
    for j,p in enumerate(a['meshes'][i]['primitives']):
        assert 'COLOR_0' not in p['attributes']
        acc=a['accessors'][p['attributes']['POSITION']]
        v=a['bufferViews'][acc['bufferView']]
        assert acc['componentType']==5126 and acc['type']=='VEC3' and 'sparse' not in acc
        buf=base64.b64decode(a['buffers'][v['buffer']]['uri'].split(',',1)[1],validate=True)
        stride=v.get('byteStride',12)
        off=v.get('byteOffset',0)+acc.get('byteOffset',0)
        ys=[]
        for k in range(acc['count']):
            x,y,z=struct.unpack_from('<fff',buf,off+k*stride)
            ys.append(2*(qx*qy+qw*qz)*x*sx+(1-2*(qx*qx+qz*qz))*y*sy+2*(qy*qz-qw*qx)*z*sz)
        lo,hi=min(ys),max(ys)
        mat=a['materials'][p['material']]
        r,g,b,_=mat['pbrMetallicRoughness']['baseColorFactor']
        foliage=bool(re.search('green|leaf|foliage|bush|grass',mat['name'],re.I)) or g>r*1.3
        lift=1.9 if foliage else 1.15
        vals=[]
        for y in ys:
            k=.72+.5*(y-lo)/max(.001,hi-lo) if foliage else 1
            vals.extend((r*lift*k*(.9 if foliage else 1),g*lift*k*(1.15 if foliage else 1),b*lift*k*(.8 if foliage else 1)))
        assert all(math.isfinite(v) and 0<=v<=1 for v in vals)
        binary=struct.pack('<'+'f'*len(vals),*vals)
        bi,vi,ai=len(baked['buffers']),len(baked['bufferViews']),len(baked['accessors'])
        baked['buffers'].append({'byteLength':len(binary),'uri':'data:application/octet-stream;base64,'+base64.b64encode(binary).decode('ascii')})
        baked['bufferViews'].append({'buffer':bi,'byteLength':len(binary),'target':34962})
        baked['accessors'].append({'bufferView':vi,'componentType':5126,'count':acc['count'],'type':'VEC3'})
        baked['meshes'][i]['primitives'][j]['attributes']['COLOR_0']=ai
        rows.append({'template':a['meshes'][i]['name'],'material':mat['name'],'vertices':acc['count'],'instances':len(nodes),'foliage':foliage,'min':min(vals),'max':max(vals)})
assert sum(len([n for n in a['nodes'] if n.get('mesh')==i]) for i in mesh_ids)==87
assert sum(x['instances'] for x in rows)==218 and len(rows)==10
for doc in [pbr,baked]:
    assert doc['nodes']==a['nodes'] and doc['scenes']==a['scenes'] and doc['buffers'][:len(a['buffers'])]==a['buffers'] and doc['accessors'][:len(a['accessors'])]==a['accessors'] and doc['bufferViews'][:len(a['bufferViews'])]==a['bufferViews']
    assert all(doc['materials'][i]==m for i,m in enumerate(a['materials']) if i not in material_ids)
    for i,m in enumerate(a['meshes']):
        test=copy.deepcopy(doc['meshes'][i])
        if i in mesh_ids and doc is baked:
            for p in test['primitives']:
                assert p['attributes'].pop('COLOR_0')>=len(a['accessors'])
        assert test==m
for name,doc in [('pbr',pbr),('baked',baked)]:
    (out/(name+'.gltf')).write_text(json.dumps(doc,separators=(',',':'),allow_nan=False))
receipt={'scope':'review-only static forest recipe; no wind, merge, artTreeParts, exact engine or artistic parity','instances':87,'surface_instances':218,'source_meshes':4,'new_color_accessors':10,'rows':rows,'source_sha256':hashlib.sha256(raw).hexdigest(),'outputs':{name:hashlib.sha256((out/(name+'.gltf')).read_bytes()).hexdigest() for name in ['pbr','baked']}}
(out/'tree-probe-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
print('M38_TREE_RECIPE_FIXTURE_PASS '+json.dumps(receipt))

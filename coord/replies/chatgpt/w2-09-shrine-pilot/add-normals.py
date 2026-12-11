"""Add flat normals to the exact unshared-vertex review GLB, preserving original binary data."""
import sys,json,struct,hashlib
from pathlib import Path
import numpy as np
src,dst=map(Path,sys.argv[1:3]);raw=src.read_bytes();magic,version,total=struct.unpack_from('<4sII',raw);assert (magic,version,total)==(b'glTF',2,len(raw));n,t=struct.unpack_from('<II',raw,12);assert t==0x4e4f534a
j=json.loads(raw[20:20+n]);off=20+n;bsize,t=struct.unpack_from('<II',raw,off);assert t==0x004e4942 and off+8+bsize==len(raw);old=raw[off+8:];blob=bytearray(old);assert len(j['buffers'])==1 and j['buffers'][0]['byteLength']==len(old)
def accessor(i,dtype,dims):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];assert v['buffer']==0 and 'byteStride' not in v;return np.frombuffer(old,dtype=dtype,count=a['count']*dims,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,dims)
rows=[]
for mesh in j['meshes']:
 for p in mesh['primitives']:
  assert p.get('mode',4)==4 and 'NORMAL' not in p['attributes'];v=accessor(p['attributes']['POSITION'],'<f4',3);idx=accessor(p['indices'],'<u4',1).reshape(-1,3);assert len(idx)*3==len(v) and np.array_equal(np.sort(idx.ravel()),np.arange(len(v)));tri=v[idx].astype(np.float64);norm=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]);length=np.linalg.norm(norm,axis=1);assert np.isfinite(norm).all() and np.all(length>1e-10);norm/=length[:,None];out=np.empty_like(v);out[idx.ravel()]=np.repeat(norm,3,axis=0);nv=out.astype('<f4').tobytes();assert len(blob)%4==0;view=len(j['bufferViews']);j['bufferViews'].append({'buffer':0,'byteOffset':len(blob),'byteLength':len(nv),'target':34962});blob.extend(nv);i=len(j['accessors']);j['accessors'].append({'bufferView':view,'componentType':5126,'count':len(out),'type':'VEC3'});p['attributes']['NORMAL']=i;rows.append({'mesh':mesh['name'],'triangles':len(idx),'normal_count':len(out),'unit_error':float(np.max(np.abs(np.linalg.norm(out.astype(float),axis=1)-1))),'zero_area':int(np.count_nonzero(length<=1e-10))})
assert bytes(blob[:len(old)])==old;j['buffers'][0]['byteLength']=len(blob);data=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode();data+=b' '*((-len(data))%4);out=struct.pack('<4sII',b'glTF',2,12+8+len(data)+8+len(blob))+struct.pack('<II',len(data),0x4e4f534a)+data+struct.pack('<II',len(blob),0x004e4942)+blob;dst.write_bytes(out)
print(json.dumps({'source_sha256':hashlib.sha256(raw).hexdigest(),'output_sha256':hashlib.sha256(out).hexdigest(),'bytes':len(out),'original_binary_bytes_preserved':len(old),'meshes':rows},indent=2))

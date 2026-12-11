import json,hashlib,math,struct,sys
from pathlib import Path
import numpy as np
src,folder=map(Path,sys.argv[1:]); raw=src.read_bytes();sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(raw)=='60d655ccffa1e036eeb41ed491fea3d491ed289c7442283293fe6277a9321338'
r=json.loads((folder/'receipt.json').read_text()); assert r['grid']['n']==251 and r['grid']['step']==2 and r['grid']['centre']==[168,-52]
sraw=(folder/'grid-splat.bin').read_bytes();traw=(folder/'grid-tint-f32.bin').read_bytes();assert sha(sraw)==r['grid']['splatSha256'] and sha(traw)==r['grid']['tintSha256'];s=np.frombuffer(sraw,np.uint8).reshape(251,251,3).astype(np.float64)/255;t=np.frombuffer(traw,'<f4').reshape(251,251,3).astype(np.float64);g=np.concatenate([s,t],axis=2);a=json.loads(raw);allbytes=bytearray();rows=[];seen={};on=off=0;counts={};
for block in a['blocks']:
 if block['kind']!='terrain':continue
 p=np.asarray(block['positions'],dtype=np.float64).reshape(-1,3);uv=np.asarray(block['uv'],dtype=np.float64).reshape(-1,2);assert len(p)==len(uv) and np.max(np.abs(uv-p[:,[0,2]]*np.array([1,-1])))<1e-9
 u=(p[:,0]+82)/2;v=(p[:,2]+302)/2;assert np.all((u>=0)&(u<=250)&(v>=0)&(v<=250));i=np.minimum(np.floor(u).astype(int),249);j=np.minimum(np.floor(v).astype(int),249);x=(u-i)[:,None];z=(v-j)[:,None];values=((g[j,i]*(1-x)+g[j,i+1]*x)*(1-z)+(g[j+1,i]*(1-x)+g[j+1,i+1]*x)*z).astype('<f4');exact=(u==np.floor(u))&(v==np.floor(v));on+=int(exact.sum());off+=int((~exact).sum());assert np.all(np.isfinite(values)) and np.all(values[:,:3]>=0) and np.all(values[:,:3].sum(axis=1)<=256/255+1e-6) and np.all(values[:,3:]>0);assert np.array_equal(values[exact],g[v[exact].astype(int),u[exact].astype(int)].astype('<f4'))
 for point,value in zip(p,values):
  key=(point[0],point[2]);b=value.tobytes();assert key not in seen or seen[key]==b;seen[key]=b
 data=values.tobytes();rows.append({'name':block['name'],'vertexCount':len(p),'offset':len(allbytes),'bytes':len(data),'sha256':sha(data),'positions_f32_sha256':sha(p.astype('<f4').tobytes()),'on_lattice':int(exact.sum()),'interpolated':int((~exact).sum())});allbytes+=data
assert len(rows)==25 and on==33805 and off==616 and len(allbytes)==34421*24
(folder/'native-material-inputs-f32.bin').write_bytes(allbytes)
manifest={'scope':'review-only sidecar source material input; preserve native mesh, geometry, UV, collision and original relief colors; not renderer acceptance','source_expanded_sha256':sha(raw),'source_grid_splat_sha256':sha(sraw),'source_grid_tint_sha256':sha(traw),'format':'little endian float32 [grass,dirt,rock,tintR,tintG,tintB]; 24 bytes/vertex; sand in original shader clamp(1-grass-dirt-rock,0,1); preserve actual quantized sums up to 256/255','grid_origin_xz':[-82,-302],'grid_step_m':2,'grid_size':251,'on_lattice':on,'bilinear_off_grid':off,'unique_xz':len(seen),'total_vertices':on+off,'byteLength':len(allbytes),'sha256':sha(allbytes),'blocks':rows,'visualAccepted':False,'deviceAccepted':False};(folder/'native-material-inputs-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n');print(json.dumps({k:v for k,v in manifest.items() if k!='blocks'},indent=2))

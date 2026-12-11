"""Flooded shrine, coherent visual-only ruin pilot. Reuses original front masonry geometry.
Run: python build_complex.py OUTPUT_DIR. Input source textures, site-survey and v1 generator in directory.
Baked seat for seed 42 only; no runtime hook, collision, navigation or quest edits.
"""
import sys, json, math, hashlib, runpy, tempfile
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
import trimesh
from trimesh.visual.texture import TextureVisuals
from trimesh.visual.material import PBRMaterial
p=Path(sys.argv[1]).resolve(); rng=np.random.default_rng(22517)
rows=json.loads((p/'site-survey.json').read_text()); site=next(r for r in rows if r['seed']==42)
H=np.array(site['terrain']); xmin,zmin,step=(site['grid'][k] for k in ('x','z','step'))
def ground(x,z,row=site):
 a=np.asarray(row['terrain']);ix=(np.asarray(x)-xmin)/step;iz=(np.asarray(z)-zmin)/step
 ix=np.clip(ix,0,a.shape[0]-1.000001);iz=np.clip(iz,0,a.shape[1]-1.000001);i=np.floor(ix).astype(int);j=np.floor(iz).astype(int);u=ix-i;v=iz-j
 return a[i,j]*(1-u)*(1-v)+a[i+1,j]*u*(1-v)+a[i,j+1]*(1-u)*v+a[i+1,j+1]*u*v
# Run exact previous generator to preserve the facade, including its prior geometry and UVs.
with tempfile.TemporaryDirectory() as td:
 oldargv=sys.argv;sys.argv=[str(p/'build_shrine_v1.py'),str(p/'rock_diff.webp'),td];v1=runpy.run_path(str(p/'build_shrine_v1.py'));sys.argv=oldargv
 original=np.load(Path(td)/'shrine-geometry.npz');V0,F0,U0=(original[k].copy() for k in ('vertices','faces','uv'))
 # Reuse exact 149-component facade, not a second set of overlapping doors.
base=Image.open(p/'rock_diff.webp').convert('RGB').resize((256,256),Image.Resampling.LANCZOS)
normal=Image.open(p/'rock_nor.webp').convert('RGB').resize((256,256),Image.Resampling.LANCZOS)
moss=Image.open(p/'moss.webp').convert('RGB').resize((256,256),Image.Resampling.LANCZOS)
a=np.asarray(base,float)/255.; n=np.asarray(normal,float)/255.; m=np.asarray(moss,float)/255.; l=a@np.array([.2126,.7152,.0722]); l=np.clip((l-l.mean())*1.05+.47,.12,.82)
# Same atlas tile offsets as v1; continuous low-frequency patina rather than uniformly green blocks.
rr=np.random.default_rng(80261); color=np.zeros((1024,1024,3),np.uint8); nor=color.copy(); orm=color.copy()
for k in range(16):
 dy,dx=int(rr.integers(256)),int(rr.integers(256));q=np.roll(l,(dy,dx),(0,1));qn=np.roll(n,(dy,dx),(0,1)); tint=(np.array([1.06,1.035,.96])*rr.uniform(.82,1.14) if k<12 else np.array([.96,1,.91])*rr.uniform(.72,.91))
 low=gaussian_filter(rng.random((256,256)),12);low=(low-low.min())/(low.max()-low.min()+1e-9);wet=np.clip((low-.32)*1.8,0,1)*(.16 if k<12 else .55)
 rgb=q[:,:,None]*tint; rgb=rgb*(1-wet[:,:,None]*.36)+m*wet[:,:,None]*.25
 # Tile padding is duplicated (8px), preserving mip isolation in near-field.
 def pad(t):return np.pad(t[8:-8,8:-8],((8,8),(8,8),(0,0)),mode='edge')
 sl=(slice(k//4*256,(k//4+1)*256),slice(k%4*256,(k%4+1)*256));color[sl]=np.uint8(np.clip(pad(rgb),0,1)*255);nor[sl]=np.uint8(np.clip(pad(qn),0,1)*255)
 # glTF metallicRoughness: green roughness, blue metallic. Occlusion white (no invented AO bake).
 o=np.stack([np.ones_like(q),np.clip(.91-.27*wet,.63,.96),np.zeros_like(q)],axis=-1);orm[sl]=np.uint8(pad(o)*255)
for name,im in [('stone-basecolor.jpg',color),('stone-normal.png',nor),('stone-roughness-metallic.png',orm)]:Image.fromarray(im).save(p/name,quality=91)
V=list(V0.tolist());F=list(F0.tolist());UV=list(U0.tolist()); labels=[]; records=[]
# Closed faceted stone, UV projection relative to stable object origin (no per-triangle re-centering).
def rock(poly,zmid,depth,label,wet=False,rotation=0,origin=(0,0,0),bevel=.032):
 poly=np.asarray(poly,float);center=poly.mean(0);N=len(poly)
 if np.sum(poly[:,0]*np.roll(poly[:,1],-1)-poly[:,1]*np.roll(poly[:,0],-1))<0:poly=poly[::-1]
 span=max(np.ptp(poly,axis=0));f=min(.13,bevel/max(.12,span));rings=[]
 for z,shrink in [(zmid-depth/2,f),(zmid-depth/2+min(bevel,depth*.24),0),(zmid+depth/2-min(bevel,depth*.24),0),(zmid+depth/2,f)]:
  pp=center+(poly-center)*(1-shrink);rings.append(np.c_[pp,z+rng.uniform(-.006,.006,N)])
 tile=int(rng.integers(12,16) if wet else rng.integers(12)); start=len(F);c,s=math.cos(rotation),math.sin(rotation);R=np.array([[c,0,s],[0,1,0],[-s,0,c]]);orig=np.array(origin)
 def tri(v,hint):
  v=np.asarray(v);n=np.cross(v[1]-v[0],v[2]-v[0]);a=np.linalg.norm(n)
  if a<1e-10:return
  if n@hint<0:v=v[[0,2,1]];n=-n
  ax=np.argmax(np.abs(n));axes=[i for i in range(3) if i!=ax];uv=(v[:,axes]-np.r_[center,zmid][axes])*min(.9,.78/max(span,depth,.1))+.5
  uv=np.clip(uv,.04,.96);uv[:,0]=(tile%4+uv[:,0])/4;uv[:,1]=1-(tile//4+uv[:,1])/4
  ii=len(V);V.extend((v@R.T+orig).tolist());UV.extend(uv.tolist());F.append([ii,ii+1,ii+2])
 for j in range(3):
  a,b=rings[j],rings[j+1]
  for i in range(N):
   k=(i+1)%N;hint=np.r_[(poly[i]+poly[k])/2-center,0];tri([a[i],a[k],b[k]],hint);tri([a[i],b[k],b[i]],hint)
 for j in (0,3):
  a=rings[j];cc=np.r_[center,a[:,2].mean()]
  for i in range(N):tri([cc,a[i],a[(i+1)%N]],[0,0,-1 if j==0 else 1])
 records.append({'type':label,'triangles':len(F)-start})

def block(x0,x1,y0,y1,zmid,dep,label,wet=False,rotation=0,origin=(0,0,0)):
 w,h=x1-x0,y1-y0;ch=min(w,h)*rng.uniform(.07,.16);j=lambda:rng.uniform(.002,.018)*min(w,h)
 poly=[(x0+ch,y0+j()),(x1-ch,y0+j()),(x1-j(),y0+ch),(x1-j(),y1-ch),(x1-ch,y1-j()),(x0+ch,y1-j()),(x0+j(),y1-ch),(x0+j(),y0+ch)]
 rock(poly,zmid,dep,label,wet,rotation,origin,min(.041,h*.11))
# Side walls: short roofed passage behind entrance, broken wall heads opening toward quest lantern at z=5.
# Local coordinate u along corridor, transform yaw -pi/2 maps local x to +world z.
for s in [-1,1]:
 xwall=s*1.46; origin=(xwall,0,0)
 for j in range(8):
  y0=-.36+j*.36;y1=y0+.35
  end=([3.95,3.95,3.95,3.63,3.27,2.71,2.10,1.56] if s==-1 else [3.75,3.75,3.70,3.30,2.78,2.28,1.70,1.25])[j]
  start=.43
  if end-start<.2:continue
  # Recessed continuous core supports facing, no visual gap through wall.
  block(start-.025,end+.015,y0-.02,y1+.025,0,.42,'side core',j==0,-math.pi/2,origin)
  u=start-(.17 if j%2 else 0)
  while u<end-.13:
   w=min(end-u,float(rng.uniform(.42,.72)))
   if end-u-w<.13:w=end-u
   block(max(start,u)+.008,u+w-.008,y0+.006,y1,0,.58+rng.uniform(-.035,.045),'side ashlar',j<2 and rng.random()<.7,-math.pi/2,origin);u+=w+.016
# Inner vault fragments: roof covers first 1.8m, broken edge catches light; no full roof above the lantern.
R=1.10;spring=1.76
for zi,(z0,z1) in enumerate([(.49,1.07),(1.07,1.66),(1.66,2.24),(2.24,2.78)]):
 for i in range(13):
  if zi==2 and i in (4,5,6,7,8):continue
  if zi==3 and 2<=i<=10:continue
  t0=math.pi*i/13+.001;t1=math.pi*(i+1)/13-.001;r0=R+.014;r1=1.50+rng.uniform(-.024,.035)
  poly=[(r0*math.cos(t0),spring+r0*math.sin(t0)),(r1*math.cos(t0),spring+r1*math.sin(t0)),(r1*math.cos(t1),spring+r1*math.sin(t1)),(r0*math.cos(t1),spring+r0*math.sin(t1))]
  rock(poly,(z0+z1)/2,z1-z0+.012,'vault',False,bevel=.024)
# Pavement remnants on actual sampled terrain. Each slab's top conforms to terrain, not a flat floating floor.
# Slabs kept low (top <= .04 above sampled vertices) and don't cover quest-lantern footprint near z=5.
for iz,z in enumerate(np.arange(-5.2,4.3,.64)):
 for ix,x in enumerate([-0.72,0,.72]):
  if rng.random() < (.27 if z<-2.7 else .12):continue
  w=rng.uniform(.52,.69);d=rng.uniform(.48,.61);corners=np.array([[-.5,-.38],[-.35,-.5],[.36,-.5],[.5,-.36],[.5,.38],[.36,.5],[-.36,.5],[-.5,.36]])*np.array([w,d])+[x+rng.uniform(-.035,.035),z+rng.uniform(-.035,.035)]
  tops=np.c_[corners[:,0],ground(corners[:,0],corners[:,1])+.018,corners[:,1]];ct=tops.mean(0);ct[1]=ground(ct[0],ct[2])+.02;bottom=tops.copy();bottom[:,1]-=.14;tile=int(rng.integers(12));start=len(F)
  def tri(v):
   i=len(V);v=np.array(v);uv=(v[:,[0,2]]-[x,z])*.95+.5;uv=np.clip(uv,.04,.96);uv[:,0]=(tile%4+uv[:,0])/4;uv[:,1]=1-(tile//4+uv[:,1])/4;V.extend(v.tolist());UV.extend(uv.tolist());F.append([i,i+1,i+2])
  for i in range(8):
   k=(i+1)%8;tri([ct,tops[k],tops[i]]);tri([tops[i],tops[k],bottom[k]]);tri([tops[i],bottom[k],bottom[i]])
  records.append({'type':'pavement','triangles':len(F)-start})
# Two asymmetric low courtyard wall remnants framing the lantern without covering its interaction position.
for s in [-1,1]:
 origin=(s*2.35,0,0)
 for j in range(2):
  for z in np.arange(3.25,4.45-(.35 if j else 0),.48):
   y=ground(s*2.35,z);block(z,z+.46,y-.22+j*.30,y+.08+j*.30,0,.55,'courtyard remnant',j==0,-math.pi/2,origin)
# Rubble placed against existing walls/returns, not across the central approach.
for s in [-1,1]:
 for i in range(22):
  x=s*rng.uniform(1.78,3.6);z=rng.uniform(.7,4.3);w=rng.uniform(.15,.39);h=rng.uniform(.13,.29);y=ground(x,z)-.075
  poly=[(x+math.cos(t)*w/2*rng.uniform(.82,1.08),y+h*.5+math.sin(t)*h/2*rng.uniform(.88,1.08)) for t in np.linspace(0,2*math.pi,6,endpoint=False)];rock(poly,z,rng.uniform(.18,.44),'rubble',True,bevel=.025)
V=np.asarray(V,np.float32);F=np.asarray(F,np.int64);UV=np.asarray(UV,np.float32)
# Original facade anchor remains unchanged. No structures inserted past the lantern's local z=5.
assert np.array_equal(V[:len(V0)],V0) and np.array_equal(UV[:len(U0)],U0)
assert np.isfinite(V).all() and np.isfinite(UV).all() and ((UV>=0)&(UV<=1)).all()
area=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1);assert np.all(area>1e-10)
# Strictly reject obstruction by newly generated non-pavement triangles in sampled central low corridor.
# Vertex check only: actual swept capsule/collision not tested.
new=V[len(V0):];h=ground(new[:,0],new[:,2]);central=(np.abs(new[:,0])<1.0)&(new[:,2]>-.55)&(new[:,2]<4.8)&(new[:,1]-h>.08)&(new[:,1]-h<1.70);assert not central.any(),int(central.sum())
mat=PBRMaterial(name='Shrine weathered stone',baseColorTexture=Image.open(p/'stone-basecolor.jpg'),normalTexture=Image.open(p/'stone-normal.png'),metallicRoughnessTexture=Image.open(p/'stone-roughness-metallic.png'),roughnessFactor=1.0,metallicFactor=0.0)
mesh=trimesh.Trimesh(vertices=V,faces=F,visual=TextureVisuals(uv=UV,material=mat),process=False)
scene=trimesh.Scene();scene.add_geometry(mesh,geom_name='shrine_complex_seed42',node_name='shrine_complex_seed42');f=p/'flooded-shrine-complex-seed42.glb';f.write_bytes(scene.export(file_type='glb'))
np.savez_compressed(p/'complex-geometry.npz',vertices=V,faces=F,uv=UV)
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
counts={};
for r in records:counts[r['type']]=counts.get(r['type'],0)+1
report={'seed':42,'site':site['door'],'water_relative_m':site['water'],'quest_lantern_local':next(x for x in site['slots'] if x['name']=='lantern:lake'),'first_spawn_local':next(x for x in site['slots'] if x['name']=='spawn_1'),'original_triangles':len(F0),'triangles':len(F),'vertices':len(V),'added_components':counts,'materials':1,'meshes':1,'bounds':mesh.bounds.tolist(),'zero_area_faces':int((area<=1e-10).sum()),'central_new_vertex_obstructions':int(central.sum()),'glb_sha256':sha(f),'source_sha256':{k:sha(p/k) for k in ['rock_diff.webp','rock_nor.webp','moss.webp','site-survey.json','build_shrine_v1.py']},'scope':'seed42 only, visual prototype, no actual game/physics/renderer, nominal clearance not capsule proof'}
(p/'receipt.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))

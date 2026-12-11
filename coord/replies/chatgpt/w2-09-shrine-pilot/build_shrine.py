"""One visual-only flooded shrine prototype; +Z inward, metres, anchor ground Y=0.
Usage: python build_shrine.py ROCK_DIFF.webp OUTPUT_DIR. Source material belongs to existing project.
No game hook, collision, terrain or quest changes. Deterministic authored masonry geometry.
"""
import sys, math, json, hashlib
from pathlib import Path
import numpy as np
from PIL import Image, ImageEnhance
import trimesh
from trimesh.visual.texture import TextureVisuals
from trimesh.visual.material import PBRMaterial
from scipy.spatial import ConvexHull
rng=np.random.default_rng(80261)
source=Path(sys.argv[1]); out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
base=Image.open(source).convert('RGB').resize((256,256),Image.Resampling.LANCZOS)
# Preserve real rock detail, grade from brown ground rock into weathered grey-brown masonry.
a=np.asarray(base,dtype=float)/255.;l=a@np.array([.2126,.7152,.0722]);l=np.clip((l-l.mean())*1.05+.47,.12,.82)
# 4x4 atlas: coherent stone family, subtle aged mineral and damp/moss variations. No new downloaded resource.
atlas=np.zeros((1024,1024,3),dtype=np.uint8)
for k in range(16):
 q=np.roll(np.roll(l,int(rng.integers(256)),axis=0),int(rng.integers(256)),axis=1)
 if k<12: tint=np.array([1.06,1.035,.96])*rng.uniform(.82,1.14)
 else: tint=np.array([.91,.97,.84])*rng.uniform(.72,.91)
 rgb=np.clip(q[:,:,None]*tint,0,1);atlas[(k//4)*256:(k//4+1)*256,(k%4)*256:(k%4+1)*256]=np.uint8(rgb*255)
tex=Image.fromarray(atlas);tex.save(out/'shrine-stone-atlas.jpg',quality=91)
verts=[]; faces=[]; uvs=[]; stone_records=[]

def stone(poly,zmid,depth,group,wet=False,bevel=.055):
 """Bevelled irregular extruded polygon; chipped edge rings, distinct front/back faces."""
 poly=np.asarray(poly,dtype=float);center=poly.mean(0);N=len(poly)
 # order counterclockwise as viewed from +Z
 if np.sum(poly[:,0]*np.roll(poly[:,1],-1)-poly[:,1]*np.roll(poly[:,0],-1))<0:poly=poly[::-1]
 # Each stone has authored outline; slightly displaced bevel vertices, not cubes.
 span=np.max(np.ptp(poly,axis=0));f=min(.18,bevel/max(.14,span));
 outline=[]
 for i in range(N):
  p,q=poly[i],poly[(i+1)%N]; outline.extend([p,p+(q-p)*.48+(center-(p+q)/2)*rng.uniform(-.025,.025)])
 poly=np.array(outline);N=len(poly);center=poly.mean(0)
 rings=[]
 for z,shrink in [(zmid-depth/2,f),(zmid-depth/2+min(bevel,depth*.25),0),(zmid+depth/2-min(bevel,depth*.25),0),(zmid+depth/2,f)]:
  pp=center+(poly-center)*(1-shrink)
  zz=z+rng.uniform(-.012,.012,N)
  rings.append(np.c_[pp,zz])
 tile=int(rng.integers(12,16) if wet else rng.integers(12))
 def tri(v,normal_hint=None):
  v=np.asarray(v);n=np.cross(v[1]-v[0],v[2]-v[0]);mag=np.linalg.norm(n)
  if mag<1e-9:return
  if normal_hint is not None and n@normal_hint<0:v=v[[0,2,1]];n=-n
  # per-face projected UV, consistent texture scale and random tile offset; padded inset
  ax=np.argmax(np.abs(n));uv=v[:,[j for j in range(3) if j!=ax]]
  # continuous UV within each stone, avoid discontinuous wraps across triangles
  uv=(uv-np.array([center[0],center[1]]) if ax==2 else uv-uv.mean(0))
  uv=uv*min(.9, .77/max(span,depth,.1))+.5
  uv=np.clip(uv,.035,.965);uv[:,0]=(tile%4+uv[:,0])/4;uv[:,1]=1-(tile//4+uv[:,1])/4
  i=len(verts);verts.extend(v.tolist());uvs.extend(uv.tolist());faces.append([i,i+1,i+2])
 for j,r in enumerate(rings):
  if j<3:
   s=rings[j+1]
   for i in range(N):
    k=(i+1)%N;hint=np.r_[((poly[i]+poly[k])/2-center),0]
    tri([r[i],r[k],s[k]],hint);tri([r[i],s[k],s[i]],hint)
 for j in [0,3]:
  r=rings[j];c=np.r_[center,r[:,2].mean()+(-.013 if j==0 else .008)]
  for i in range(N):tri([c,r[i],r[(i+1)%N]],[0,0,-1 if j==0 else 1])
 stone_records.append({'group':group,'center':[*center.tolist(),zmid],'depth':depth})

def block(x0,x1,y0,y1,z,depth,group,wet=False):
 # Irregular corner cuts avoid identical rectangular silhouettes; outer bounds remain inside authored cell.
 w=x1-x0;h=y1-y0;ch=min(w,h)*rng.uniform(.09,.21);j=lambda:rng.uniform(.005,.035)*min(w,h)
 p=[(x0+ch,y0+j()),(x1-ch,y0+j()),(x1-j(),y0+ch),(x1-j(),y1-ch),(x1-ch,y1-j()),(x0+ch,y1-j()),(x0+j(),y1-ch),(x0+j(),y0+ch)]
 stone(p,z,depth,group,wet,bevel=min(.075,h*.13))

# Main arch: 2.20 m clear lower opening, spring 1.76m, inner crown 2.86m.
# 13 genuine wedge-shaped voussoirs; irregular independent joints, outer band.
R=1.10; spring=1.76;outer=1.62;archdepth=1.12
for s in [-1,1]:
 # Structural recessed pier: continuous support behind the facing joints.
 a,b=sorted([s*(R+.035),s*1.62]);block(a,b,-.35,1.77,.07,.84,'pier core',False)
 # structural jambs, 5 uneven ashlar courses with broad base
 ys=[-.34,.08,.49,.94,1.35,1.76]
 for i,(a,b) in enumerate(zip(ys,ys[1:])):
  inner=R+.018; outerx=1.62+(0.15 if i==0 else 0.055 if i==1 else 0)
  x0,x1=sorted([s*inner,s*outerx]);block(x0,x1,a+.012,b-.012,-.05+rng.uniform(-.025,.025),archdepth+rng.uniform(-.06,.08),'jamb',i<2 and rng.random()<.6)
 # broken engaged pilasters outside doorway, lower but deeper than rear wall
 for i,(a,b) in enumerate(zip([-.28,.16,.56,1.02,1.43],[.16,.56,1.02,1.43,1.81])):
  x0,x1=sorted([s*1.65,s*(2.13-.025*i)]);block(x0,x1,a+.01,b-.01,-.39,.78+rng.uniform(-.04,.04),'buttress',i<2 and rng.random()<.6)
for i in range(13):
 # Recessed core, arches overlap at the joint planes, with clear inner radius preserved.
 a0=math.pi*i/13;a1=math.pi*(i+1)/13;ri=R+.025;ro=1.60
 p0=[(ri*math.cos(a0),spring+ri*math.sin(a0)),(ro*math.cos(a0),spring+ro*math.sin(a0)),(ro*math.cos(a1),spring+ro*math.sin(a1)),(ri*math.cos(a1),spring+ri*math.sin(a1))]
 stone(p0,.03,.83,'arch core',False,.012)
 t0=math.pi*i/13+.004;t1=math.pi*(i+1)/13-.004;r0=R+.014;r1=outer+rng.uniform(-.04,.05)
 # keystone taller and slightly deeper, structurally coherent.
 if i==6:r1+=.12
 p=[(r0*math.cos(t0),spring+r0*math.sin(t0)),(r1*math.cos(t0),spring+r1*math.sin(t0)),(r1*math.cos(t1),spring+r1*math.sin(t1)),(r0*math.cos(t1),spring+r0*math.sin(t1))]
 stone(p,-.05,archdepth+(.09 if i==6 else rng.uniform(-.035,.035)),'voussoir',False,.065)
# Secondary weathered arch moulding, offset behind outer facade; thinner stones, no intrusion into opening.
for i in range(15):
 if i in (1,13): continue # broken outer band, asymmetric silhouette elsewhere
 t0=math.pi*i/15+.010;t1=math.pi*(i+1)/15-.010;r0=1.63;r1=1.82+rng.uniform(-.02,.035)
 p=[(r0*math.cos(t0),spring+r0*math.sin(t0)),(r1*math.cos(t0),spring+r1*math.sin(t0)),(r1*math.cos(t1),spring+r1*math.sin(t1)),(r0*math.cos(t1),spring+r0*math.sin(t1))]
 stone(p,-.02,.86,'outer-arch',False,.025)
# Flanking ruins: staggered masonry with deliberate asymmetry, stepped fractured crowns.
# Outside radius only; keep passage unobstructed. Slightly recessed wall behind arch face.
for s in [-1,1]:
 for i in range(8):
  y0=-.31+i*.42;y1=y0+.39
  start=1.77 if i<5 else max(1.85,math.sqrt(max(0,1.82**2-(y0-spring)**2))+.08)
  end=([3.65,3.63,3.52,3.39,3.18,2.89,2.62,2.23] if s==-1 else [3.42,3.40,3.33,3.20,2.95,2.74,2.28,0])[i]
  if end-start<.22:continue
  # Recessed continuous wall core closes open mortar gaps; front ashlar remains irregular.
  # Course overlaps adjacent courses vertically and carries the upper courses.
  a,b=sorted([s*(start-.045),s*(end-.025)])
  block(a,b,y0-.028,y1+.055,.095,.55,'rubble core',False)
  x=start
  while x<end-.20:
   w=min(end-x,float(rng.uniform(.46,.82)))
   if end-(x+w)<.20:w=end-x
   a,b=sorted([s*(x+.012),s*(x+w-.012)]);block(a,b,y0+.012,y1,-.02+rng.uniform(-.045,.045),.73+rng.uniform(-.06,.09),'flanking wall',i<2 and rng.random()<.58);x+=w+.024
# Front return wall stumps: short recessed buttressed wings make entrance read as a structure, not a sign.
for s in [-1,1]:
 for k in range(3):
  for i in range(3-k):
   a,b=sorted([s*3.02,s*(3.55-.06*i)]);block(a,b,-.25+i*.35,.07+i*.35,-.46-k*.48,.44,'return wall',i==0 and rng.random()<.6)
# Subtle rubble fragments outside the central 2.2m approach. Convex, irregular, genuinely three-dimensional.
for s in [-1,1]:
 for i in range(14):
  x=s*rng.uniform(1.95,3.75);y=rng.uniform(-.18,-.025);z=rng.uniform(-1.8,-.65);w=rng.uniform(.16,.39);h=rng.uniform(.12,.32)
  p=[(x+math.cos(t)*w/2*rng.uniform(.8,1.15),y+h*.5+math.sin(t)*h/2*rng.uniform(.8,1.1)) for t in np.linspace(0,2*math.pi,6,endpoint=False)]
  stone(p,z,rng.uniform(.19,.45),'rubble',rng.random()<.6,.045)
V=np.array(verts,dtype=np.float32);F=np.array(faces,dtype=np.int64);UV=np.array(uvs,dtype=np.float32)
assert np.isfinite(V).all() and np.isfinite(UV).all()
assert (V[:,1].max()>3.4) and (V[:,1].max()<3.9)
# Exact sampled central corridor, below spring and within 1.0m lateral, remains clear.
assert not np.any((np.abs(V[:,0])<1.0)&(V[:,1]<1.74)&(V[:,1]>-.2))
mat=PBRMaterial(name='Weathered shrine stone | existing project rock derivative',baseColorTexture=tex,roughnessFactor=.94,metallicFactor=0.0)
mesh=trimesh.Trimesh(vertices=V,faces=F,visual=TextureVisuals(uv=UV,material=mat),process=False)
scene=trimesh.Scene();scene.add_geometry(mesh,geom_name='flooded_shrine_masonry',node_name='flooded_shrine_masonry');(out/'flooded-shrine-masonry.glb').write_bytes(scene.export(file_type='glb'))
np.savez_compressed(out/'shrine-geometry.npz',vertices=V,faces=F,uv=UV)
report={'seed':80261,'stone_count':len(stone_records),'triangles':len(F),'vertices':len(V),'materials':1,'meshes':1,'bounds_m':mesh.bounds.tolist(),'local_opening_m':[2.2,2.86],'source_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'glb_sha256':hashlib.sha256((out/'flooded-shrine-masonry.glb').read_bytes()).hexdigest(),'note':'visual-only review prototype, no game hook, collision, or actual game frame; opening dimension nominal, clearance on terrain not confirmed'}
(out/'receipt.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))

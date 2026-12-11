"""CPU diagnostic, not gameplay. Uses exported actual Three instance transforms and atlas.
Run: python entry-raster.py entry-view-export.json /path/to/dungeon-surfaces.jpg /output
No shadows, PBR, postprocessing, vegetation, characters, water or live camera."""
import json, sys, math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
j,atlas_path,out=sys.argv[1:]; data=json.load(open(j)); out=Path(out);out.mkdir(parents=True,exist_ok=True)
atlas=np.asarray(Image.open(atlas_path).convert('RGB'),dtype=np.float32)/255
W,H=440,300
palette=np.array([[int(c[k:k+2],16)/255 for k in (1,3,5)] for c in data['palette']],dtype=np.float32)
def lin(c): return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def srgb(c): return np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,0)**(1/2.4)-.055)
atlas=lin(atlas);palette=lin(palette)
def norm(v):return v/np.linalg.norm(v)
light=norm(np.array([-0.5,0.85,-0.45])); eye=np.array([2.5,2.25,-7.8]);target=np.array([0,1.25,0]);forward=norm(target-eye);right=norm(np.cross(forward,[0,1,0]));up=np.cross(right,forward); focal=H/(2*math.tan(math.radians(47)/2))
def smooth(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def render(row,mode):
 im=np.zeros((H,W,3),np.float32);im[:]=[.54,.61,.64];depth=np.full((H,W),np.inf,np.float32);fin=row['finish'];tint=np.array(fin['tint'])
 def triangle(world,normal,uv=None,surface=0,pal=0):
  rel=world-eye; zz=rel@forward
  if np.any(zz<=.1):return
  xy=np.c_[W/2+focal*(rel@right)/zz,H/2-focal*(rel@up)/zz];lo=np.maximum(np.floor(xy.min(0)).astype(int),0);hi=np.minimum(np.ceil(xy.max(0)).astype(int),[W-1,H-1]);
  if np.any(hi<lo):return
  x,y=np.meshgrid(np.arange(lo[0],hi[0]+1)+.5,np.arange(lo[1],hi[1]+1)+.5);a,b,c=xy;den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
  if abs(den)<1e-9:return
  l0=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/den;l1=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/den;l2=1-l0-l1;weights=np.stack([l0,l1,l2],axis=-1)/zz; inv=weights.sum(-1); z=np.divide(1,inv,out=np.full_like(inv,np.inf),where=inv>0);sl=(slice(lo[1],hi[1]+1),slice(lo[0],hi[0]+1));mask=(l0>=-1e-6)&(l1>=-1e-6)&(l2>=-1e-6)&(z<depth[sl]);
  if not np.any(mask):return
  ww=weights[mask]/inv[mask,None]; ndl=max(0,np.dot(normal,light));illum=.46+.63*ndl
  if uv is None:
   rgb=np.tile(lin(np.array([.34,.39,.28]))*illum,(len(ww),1))
  else:
   p=ww@uv;u,v=p.T; frac=(p*.74)%1; tx=(surface%4+.018+.964*frac[:,0])/4;ty=(3-surface//4+.018+.964*frac[:,1])/4
   ix=np.clip((tx*(atlas.shape[1]-1)).astype(int),0,atlas.shape[1]-1);iy=np.clip(((1-ty)*(atlas.shape[0]-1)).astype(int),0,atlas.shape[0]-1);paint=atlas[iy,ix]
   wy=(ww@world)[:,1]+row['h0'];wave=np.sin(u*8.2+np.sin(v*3.1)*1.15)*np.cos(v*5.7+np.sin(u*2.6));wood=surface in (1,2,4,5,6)
   grain=np.sin(u*28+np.sin(v*2.1)*1.4) if wood else np.sin(u*21+np.sin(v*12))*np.sin(v*17)
   seam=1-smooth(.015,.085,abs(np.sin(u*3.7+np.sin(v*1.3)*.11))) if wood else 1-smooth(.035,.16,abs(np.sin(v*5.4+np.sin(u*2.1)*.24)))
   damp=fin['wet']*(1-smooth(.15,1.3,wy))*(.45+.55*smooth(-.35,.7,wave));shade=1+fin['relief']*(.065*wave+.035*grain-.13*seam)*(1-smooth(8,22,z[mask]))-.20*damp
   rgb=palette[pal]*(.38+.62*paint)*tint*shade[:,None]*illum
  depth[sl][mask]=z[mask];im[sl][mask]=np.clip(srgb(rgb),0,1)
 # real sampled terrain grid. Flat-shaded diagnostic, not game terrain material.
 h=np.asarray(row['terrain']);xs=-6+np.arange(h.shape[0])*.25;zs=-8+np.arange(h.shape[1])*.25
 for i in range(h.shape[0]-1):
  for k in range(h.shape[1]-1):
   a=np.array([xs[i],h[i,k],zs[k]]);b=np.array([xs[i+1],h[i+1,k],zs[k]]);c=np.array([xs[i+1],h[i+1,k+1],zs[k+1]]);d=np.array([xs[i],h[i,k+1],zs[k+1]])
   for vv in [np.array([a,c,b]),np.array([a,d,c])]:triangle(vv,norm(np.cross(vv[1]-vv[0],vv[2]-vv[0])))
 for batch in row['versions'][mode]:
  pos=np.array(batch['positions']).reshape(-1,3);n=np.array(batch['normals']).reshape(-1,3);idx=np.array(batch['index']).reshape(-1,3)
  for ins in batch['instances']:
   m=np.array(ins['matrix']).reshape(4,4).T;sc=np.linalg.norm(m[:3,:3],axis=0);world=pos@m[:3,:3].T+m[:3,3];scaled=pos*sc
   for face in idx:
    vv=world[face];nn=norm(np.cross(vv[1]-vv[0],vv[2]-vv[0]));
    if np.dot(nn,eye-vv.mean(0))<=0:continue
    gn=np.abs(n[face].mean(0)); axes=[0,2] if gn[1]>=max(gn[0],gn[2]) else [2,1] if gn[0]>gn[2] else [0,1]
    triangle(vv,nn,scaled[face][:,axes],int(ins['surface']),int(ins['palette']))
 return Image.fromarray(np.uint8(np.clip(im*255,0,255)))
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',18); small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',14)
for idx,row in enumerate(data['rows']):
 for mode in ('base','preview','outward'):render(row,mode).save(out/f"{row['id']}-{mode}.png")
 print(row['id'],flush=True)
# 4 rows per sheet, readable at native resolution.
for start in (0,4):
 rows=data['rows'][start:start+4];sheet=Image.new('RGB',(3*W+24,4*(H+25)+72),'#22282e');d=ImageDraw.Draw(sheet);d.text((12,7),'W2-09  |  actual geometry + atlas  /  CPU diagnostic, not game frames',font=font,fill='#eeeeee')
 for col,title in enumerate(('Original','Previous candidate','Outward detail')):d.text((8+col*(W+8),36),title,font=font,fill='#eeeeee')
 for i,row in enumerate(rows):
  y=64+i*(H+25);d.text((8,y),row['id']+'  /  seed 42',font=small,fill='#eeeeee')
  for col,mode in enumerate(('base','preview','outward')):sheet.paste(Image.open(out/f"{row['id']}-{mode}.png"),(8+col*(W+8),y+22))
 sheet.save(out/f'entry-sheet-{start//4+1}.png')

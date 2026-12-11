import json, sys, numpy as np
from numba import njit
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
@njit
def raster(v,idx,depth,mask,shade):
 h,w=depth.shape
 for i in range(0,len(idx),3):
  a,b,c=v[idx[i]],v[idx[i+1]],v[idx[i+2]]
  den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
  if abs(den)<1e-9:continue
  x0=max(0,int(np.floor(min(a[0],b[0],c[0])))); x1=min(w-1,int(np.ceil(max(a[0],b[0],c[0]))))
  y0=max(0,int(np.floor(min(a[1],b[1],c[1])))); y1=min(h-1,int(np.ceil(max(a[1],b[1],c[1]))))
  n=np.cross(b-a,c-a); length=np.sqrt(np.sum(n*n)); s=.55+.45*abs(n[2])/max(length,1e-9)
  for y in range(y0,y1+1):
   for x in range(x0,x1+1):
    u=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/den
    t=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/den
    q=1-u-t
    if u>=-1e-8 and t>=-1e-8 and q>=-1e-8:
     z=u*a[2]+t*b[2]+q*c[2]
     if z>depth[y,x]: depth[y,x]=z;mask[y,x]=True;shade[y,x]=s

def view(row,axis):
 pts=[np.array(m['positions'],dtype=np.float64).reshape(-1,3) for m in row['meshes']]; allp=np.concatenate(pts); center=(allp.max(0)+allp.min(0))/2
 # Orthographic two diagnostic views in elbow-local coordinates, common scale across all cases.
 N=240; scale=800.; d={};ms={};sh={}
 for label in ['skin','glove']:
  d[label]=np.full((N,N),-np.inf);ms[label]=np.zeros((N,N),np.bool_);sh[label]=np.zeros((N,N))
 for m,p in zip(row['meshes'],pts):
  p=p-center; x,depth=(p[:,0],p[:,2]) if axis=='z+' else (-p[:,2],p[:,0]); v=np.column_stack((x*scale+N/2,-p[:,1]*scale+N/2,depth*scale)); label=m['label']; raster(v,np.array(m['indices'],dtype=np.int64),d[label],ms[label],sh[label])
 skin,glove=ms['skin'],ms['glove'];overlap=skin&glove; skinfront=skin&(~glove|(d['skin']>d['glove'])); glovefront=glove&~skinfront
 rgb=np.full((N,N,3),[232,234,237],dtype=np.uint8); rgb[skinfront]=(sh['skin'][skinfront,None]*np.array([230,167,124])).astype(np.uint8);rgb[glovefront]=(sh['glove'][glovefront,None]*np.array([126,82,49])).astype(np.uint8)
 # Color-coded source geometry: skin beige, glove brown, no textures or lighting fidelity.
 return dict(axis=axis,skin=int(skin.sum()),glove=int(glove.sum()),overlap=int(overlap.sum()),skin_visible=int(skinfront.sum()),skin_outside=int((skin&~glove).sum()),skin_in_front=int((overlap&skinfront).sum())),Image.fromarray(rgb)
rows=json.loads(Path(sys.argv[1]).read_text());out=[];panels=[]
for r in rows:
 for axis in ['z+','x+']:
  metrics,im=view(r,axis);meta={k:v for k,v in r.items() if k!='meshes'};out.append({**meta,**metrics})
  if r['name']=='default' and not r['lite'] and r['side']=='r':panels.append((meta,metrics,im))
assert len(out)==96 and all(r['skin']>0 and r['glove']>0 for r in out)
Path(sys.argv[2]).write_text(json.dumps(out,indent=2))
canvas=Image.new('RGB',(1040,640),'#ffffff');draw=ImageDraw.Draw(canvas);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',15);head=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',21)
draw.text((18,12),'Actual posed hand + existing glove meshes | CPU diagnostic',font=head,fill='#17202a');draw.text((18,40),'Skin = tan; glove = brown. Orthographic projections, no game renderer or textures.',font=font,fill='#374151')
for i,(m,r,img) in enumerate(panels):
 x=10+(i%4)*260;y=72+(i//4)*282;canvas.paste(img,(x,y));draw.text((x+4,y+242),f"{m['gloves']} / {m['state']} / {r['axis']}",font=font,fill='#17202a');draw.text((x+4,y+262),f"Visible skin {100*r['skin_visible']/r['skin']:.1f}%",font=font,fill='#17202a')
canvas.save(sys.argv[3]);
print('views',len(out),'skin visible >0',sum(r['skin_visible']>0 for r in out),'skin in front',sum(r['skin_in_front']>0 for r in out),'projected overlap',sum(r['overlap']>0 for r in out))
for k in ['empty','held']:
 a=[r for r in out if r['state']==k];p=[100*r['skin_visible']/r['skin'] for r in a];o=[100*r['skin_outside']/r['skin'] for r in a];print(k, 'visible percent range',min(p),max(p),'outside silhouette',min(o),max(o))

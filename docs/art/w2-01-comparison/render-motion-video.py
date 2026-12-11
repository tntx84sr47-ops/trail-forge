import json, math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from numba import njit
@njit
def raster(vertices, faces, shades, w, h):
    img=np.empty((h,w,3),np.uint8);img[:,:,0]=230;img[:,:,1]=234;img[:,:,2]=239
    depth=np.full((h,w),-1e10)
    for k in range(len(faces)):
        a,b,c=vertices[faces[k,0]],vertices[faces[k,1]],vertices[faces[k,2]]
        xmin=max(0,int(np.floor(min(a[0],b[0],c[0]))));xmax=min(w-1,int(np.ceil(max(a[0],b[0],c[0]))))
        ymin=max(0,int(np.floor(min(a[1],b[1],c[1]))));ymax=min(h-1,int(np.ceil(max(a[1],b[1],c[1]))))
        den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(den)<1e-9:continue
        for y in range(ymin,ymax+1):
            for x in range(xmin,xmax+1):
                u=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/den
                v=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/den
                if min(u,v,1-u-v)<-1e-7:continue
                d=u*a[2]+v*b[2]+(1-u-v)*c[2]
                if d>depth[y,x]:
                    depth[y,x]=d;img[y,x]=shades[k]
    return img
def render(r,deg,extent,w=360,h=520):
    phi=np.deg2rad(deg);cam=np.array([np.sin(phi),0,-np.cos(phi)]);right=np.array([-np.cos(phi),0,-np.sin(phi)]);up=np.array([0,1,0]);scale=(h-35)/extent
    p=[];faces=[];colors=[];offset=0
    for m in r['meshes']:
        q=np.array(m['positions']).reshape(-1,3);f=np.array(m['indices']).reshape(-1,3);p.append(q);faces.append(f+offset);offset+=len(q)
        rgb=np.array([int(m['color'][i:i+2],16) for i in (0,2,4)])/255.
        n=np.cross(q[f[:,1]]-q[f[:,0]],q[f[:,2]]-q[f[:,0]]);n/=np.maximum(np.linalg.norm(n,axis=1)[:,None],1e-12)
        light=(cam*.55+up*.72-right*.3);light/=np.linalg.norm(light)
        brightness=.48+.52*np.maximum(n@light,0)
        # Simple diffuse diagnostic only: not game's PBR shader.
        colors.append(np.clip((rgb[None,:]*brightness[:,None])*255,0,255).astype(np.uint8))
    p=np.concatenate(p);f=np.concatenate(faces);shades=np.concatenate(colors)
    proj=np.column_stack((w/2+(p@right)*scale,h-17-p[:,1]*scale,p@cam))
    return Image.fromarray(raster(proj,f,shades,w,h))

import subprocess
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
fnt=ImageFont.truetype(font,20);sm=ImageFont.truetype(font,16);heading=ImageFont.truetype(bold,26)
w,h=960,640
cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size',f'{w}x{h}','-framerate','12','-i','-','-c:v','libx264','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',sys.argv[2]]
p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
for line in open(sys.argv[1]):
 r=json.loads(line);im=Image.new('RGB',(w,h),'white');d=ImageDraw.Draw(im)
 d.text((18,14),'Adventurer: comparison in motion',font=heading,fill='#1f2937')
 d.text((18,49),f"{r['anim'].upper()} | same model, same scale, same timing",font=fnt,fill='#475569')
 for i,label in enumerate(['Geometry repair only','Geometry + arm-basis repair']):
  x=18+i*470;d.text((x,88),label,font=fnt,fill='#253245');im.paste(render({'meshes':r['frames'][i]},125,2.05,w=454,h=490),(x,117))
 d.text((18,616),'Actual posed meshes, CPU diffuse preview; not game footage or final art.',font=sm,fill='#475569')
 p.stdin.write(im.tobytes())
p.stdin.close();assert p.wait()==0

"""Matched-light CPU comparison of existing V4 export and imported scan.
This is an offline planar swatch, not a Godot screenshot or performance test."""
import argparse
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from m35_scan_import import linear, srgb, decode

def load_baseline(root, ident):
    meta=json.loads((root/"manifest.json").read_text())
    if meta.get("variant")!="detail":
        raise ValueError("expected V4 detail baseline")
    entry=next(x for x in meta["entries"] if x["id"]==ident and x["state"]=="dry")
    maps=[np.asarray(Image.open(root/entry["maps"][key]).convert("RGB"),dtype=np.float32)/255
          for key in ("baseColor","normal","orm")]
    return maps,float(entry["metersPerRepeat"])

def load_scan(root):
    meta=json.loads((root/"manifest.json").read_text())
    maps=[decode(root/meta["maps"][key]["file"],meta["maps"][key]["sha256"])
          for key in ("baseColor","normal","orm")]
    return maps,float(meta["meters"]),meta["id"]

def sample(a,x,y,meters):
    n=a.shape[0];u=x*n/meters-.5;v=y*n/meters-.5
    i=np.floor(u).astype(int);j=np.floor(v).astype(int)
    fx=(u-i)[...,None];fy=(v-j)[...,None]
    return (a[j%n,i%n]*(1-fx)+a[j%n,(i+1)%n]*fx)*(1-fy)+(a[(j+1)%n,i%n]*(1-fx)+a[(j+1)%n,(i+1)%n]*fx)*fy

def shade(maps,meters,span=1.0,size=384):
    base,normal,orm=maps
    xx,yy=np.meshgrid(((np.arange(size)+.5)/size-.5)*span,((np.arange(size)+.5)/size-.5)*span)
    b=linear(base);n=normal*2-1;o=orm.copy();o[:,:,1]**=2
    # 4x4 deterministic supersampling, same physical footprint, light and exposure.
    acc=np.zeros((size,size,3),dtype=np.float64)
    light=np.array([-.73,-.32,.65]);light/=np.linalg.norm(light)
    view=np.array([.50,.28,.75]);view/=np.linalg.norm(view)
    half=light+view;half/=np.linalg.norm(half)
    F=.04+.96*(1-np.clip(view@half,0,1))**5
    for dy in (-.375,-.125,.125,.375):
        for dx in (-.375,-.125,.125,.375):
            x=xx+dx*span/size;y=yy+dy*span/size
            B=sample(b,x,y,meters);N=sample(n,x,y,meters);O=sample(o,x,y,meters)
            N/=np.maximum(np.linalg.norm(N,axis=2,keepdims=True),1e-6)
            nl=np.clip(N@light,0,1);nv=np.clip(N@view,0,1);nh=np.clip(N@half,0,1)
            a2=np.maximum(.04,np.sqrt(np.clip(O[:,:,1],0,1)))**4
            D=a2/(np.pi*(nh*nh*(a2-1)+1)**2)
            def g(t): return 2*t/(t+np.sqrt(a2+(1-a2)*t*t)+1e-8)
            spec=D*g(nl)*g(nv)*F/(4*np.maximum(1e-6,nl*nv))
            acc+=.24*O[:,:,0,None]*B+2.9*nl[...,None]*((1-F)*B/np.pi+spec[...,None])
    return Image.fromarray(np.rint(srgb(acc/16)*255).astype(np.uint8),"RGB")

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("baseline",type=Path);p.add_argument("scan",type=Path);p.add_argument("output",type=Path);a=p.parse_args()
    scan,sm,ident=load_scan(a.scan);old,om=load_baseline(a.baseline,ident)
    size=384;board=Image.new("RGB",(2*size,3*(size+26)),(24,24,24));d=ImageDraw.Draw(board)
    for i,span in enumerate((1.0,5.0,15.0)):
        y=i*(size+26)
        d.text((8,y+6),f"V4 procedural | {span:g} m patch",fill="white")
        d.text((size+8,y+6),f"CC0 candidate | {span:g} m patch",fill="white")
        board.paste(shade(old,om,span,size),(0,y+26));board.paste(shade(scan,sm,span,size),(size,y+26))
    board.save(a.output)

"""Offline scan conversion. Requires Pillow and numpy; no network or game runtime hooks."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import numpy as np
from PIL import Image, PngImagePlugin

def decode(path, expected):
    if not isinstance(expected, str) or len(expected) != 64:
        raise ValueError("SHA-256 required")
    if path.stat().st_size > 128*1024*1024:
        raise ValueError("source file too large")
    if hashlib.sha256(path.read_bytes()).hexdigest() != expected.lower():
        raise ValueError("source hash mismatch: " + str(path))
    with Image.open(path) as im:
        if im.format not in ("PNG", "JPEG") or im.width != im.height or not 256 <= im.width <= 8192:
            raise ValueError("expected square PNG/JPEG, 256..8192 px")
        if im.mode != "RGB":
            raise ValueError("expected RGB source, no implicit channel conversion")
        return np.asarray(im, dtype=np.float32)/255

def linear(x):
    return np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4)

def srgb(x):
    x=np.clip(x,0,1)
    return np.where(x<=.0031308,12.92*x,1.055*x**(1/2.4)-.055)

def downsample(x, size):
    if size>x.shape[0]:
        raise ValueError("do not upsample source")
    return np.stack([np.asarray(Image.fromarray(x[:,:,i]).resize((size,size),Image.Resampling.BOX))
                     for i in range(x.shape[2])],axis=2)

def convert(base,normal,orm,size,convention):
    if base.shape!=normal.shape or base.shape!=orm.shape:
        raise ValueError("source dimensions differ")
    if size not in (256,512,1024) or convention not in ("GL","DX"):
        raise ValueError("invalid output size or normal convention")
    if np.max(orm[:,:,2]) > .04:
        raise ValueError("metallic channel not consistent with dielectric ground")
    n=normal*2-1
    if np.min(n[:,:,2]) < -.04 or np.mean(np.linalg.norm(n,axis=2)<.5) > .01:
        raise ValueError("invalid tangent-space normal map")
    if convention=="DX":
        n[:,:,1]*=-1
    n/=np.maximum(np.linalg.norm(n,axis=2,keepdims=True),1e-6)
    avg=downsample(n,size)
    length=np.linalg.norm(avg,axis=2,keepdims=True)
    avg=np.where(length>1e-6,avg/np.maximum(length,1e-6),[0,0,1])
    material=orm.copy()
    material[:,:,1]**=2
    material=downsample(material,size)
    material[:,:,1]=np.sqrt(np.clip(material[:,:,1],0,1))
    material[:,:,2]=0
    return (srgb(downsample(linear(base),size)),avg*.5+.5,material)

def png(path,data,is_color=False):
    info=PngImagePlugin.PngInfo()
    if is_color:
        info.add(b"sRGB",b"\x00")
    Image.fromarray(np.rint(np.clip(data,0,1)*255).astype(np.uint8),"RGB").save(path,pnginfo=info)

def import_scan(spec, root, out, size):
    required=("id","asset","sourceUrl","license","meters","normalConvention","maps")
    if any(k not in spec for k in required):
        raise ValueError("incomplete provenance")
    import re
    if not all(isinstance(spec[k],str) and re.fullmatch(r"[a-z0-9_]+",spec[k]) for k in ("id","asset")):
        raise ValueError("invalid identifier")
    if spec["license"]!="CC0-1.0" or spec["sourceUrl"]!="https://polyhaven.com/a/"+spec["asset"]:
        raise ValueError("unapproved source/license")
    if not isinstance(spec["meters"],(float,int)) or not math.isfinite(spec["meters"]) or not 0<spec["meters"]<=100:
        raise ValueError("physical source width required")
    root=root.resolve()
    arrays=[]
    for key in ("baseColor","normal","orm"):
        item=spec["maps"][key]
        path=(root/item["file"]).resolve()
        if not path.is_relative_to(root):
            raise ValueError("source escapes input directory")
        arrays.append(decode(path,item["sha256"]))
    result=convert(*arrays,size,spec["normalConvention"])
    out.mkdir(parents=True,exist_ok=False)
    entries={}
    for key,data in zip(("baseColor","normal","orm"),result):
        file=out/(key+".png")
        png(file,data,key=="baseColor")
        entries[key]={"file":file.name,"sha256":hashlib.sha256(file.read_bytes()).hexdigest()}
    manifest={"version":1,"id":spec["id"],"source":spec,"meters":spec["meters"],
              "size":size,"normalConvention":"GL","baseColorSpace":"sRGB","dataSpace":"linear",
              "ormChannels":"R=AO,G=roughness,B=metallic","maps":entries,
              "note":"verified local input hashes; license provenance declaration is not independently authenticated by converter"}
    (out/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
    return manifest

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("spec",type=Path);p.add_argument("input",type=Path);p.add_argument("output",type=Path)
    p.add_argument("--size",type=int,default=512)
    a=p.parse_args()
    print(json.dumps(import_scan(json.loads(a.spec.read_text()),a.input,a.output,a.size),indent=2))

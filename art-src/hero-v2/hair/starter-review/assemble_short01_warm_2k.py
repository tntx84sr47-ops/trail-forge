#!/usr/bin/env python3
"""Reassemble verified H06 warm 2k review atlas from four lossless quadrants."""
from pathlib import Path
import hashlib, json, zlib
import numpy as np
from PIL import Image, PngImagePlugin
import argparse

HERE=Path(__file__).resolve().parent
def blob(p):
    b=p.read_bytes()
    return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("original",type=Path)
    p.add_argument("output",type=Path)
    a=p.parse_args()
    if a.original.resolve()==a.output.resolve() or a.output.exists():
        raise ValueError("output must be a new file, never overwrite source")
    rec=json.loads((HERE/"short01-warm-brown-2k-tiles.json").read_text())
    if blob(a.original)!=rec["sourceBlob"]:
        raise ValueError("source mismatch")
    with Image.open(a.original) as im:
        if im.size!=(2048,2048) or im.mode!="RGBA": raise ValueError("source format")
        original=np.array(im)
    full=np.zeros((2048,2048,4),dtype=np.uint8)
    occupied=np.zeros((2048,2048),dtype=bool)
    for tile in rec["tiles"]:
        path=HERE/tile["name"]
        if blob(path)!=tile["sha"]: raise ValueError("tile blob mismatch")
        with Image.open(path) as im:
            if im.size!=(1024,1024) or im.mode!="RGBA": raise ValueError("tile format")
            arr=np.array(im)
        if zlib.adler32(arr.tobytes())!=tile["rgbaAdler"]: raise ValueError("tile pixel checksum")
        x,y=tile["x"],tile["y"]
        if occupied[y:y+1024,x:x+1024].any(): raise ValueError("tile overlap")
        full[y:y+1024,x:x+1024]=arr
        occupied[y:y+1024,x:x+1024]=True
    if not occupied.all() or zlib.adler32(full.tobytes())!=rec["fullRGBAAdler"]: raise ValueError("full pixels mismatch")
    if not np.array_equal(full[...,3],original[...,3]): raise ValueError("alpha changed")
    from colorize_short01_review import colorize
    if not np.array_equal(full,colorize(original)): raise ValueError("color ramp mismatch")
    info=PngImagePlugin.PngInfo()
    info.add(b"sRGB",b"\x00")
    Image.fromarray(full,"RGBA").save(a.output,pnginfo=info,optimize=True)
    with Image.open(a.output) as im:
        if not np.array_equal(np.array(im),full): raise ValueError("output roundtrip")
    print(json.dumps({"size":[2048,2048],"output_blob":blob(a.output),"alpha_exact":True,"pixels_exact":True}))
if __name__=="__main__": main()

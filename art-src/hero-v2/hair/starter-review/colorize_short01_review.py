#!/usr/bin/env python3
"""H06 review colorway, not assembly approval. Requires Pillow + numpy."""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, PngImagePlugin

PIN = "20840decbe0122de4a465599218443c5b5d8f5af"
RAMP = np.array([[0,7,4,3],[16,24,13,8],[32,47,29,18],
                 [64,78,50,32],[96,112,77,50],[160,170,128,86],
                 [255,242,206,158]], dtype=np.float64)


def colorize(rgba):
    if rgba.dtype != np.uint8 or rgba.ndim != 3 or rgba.shape[2] != 4:
        raise ValueError("expected RGBA8")
    result = rgba.copy()
    luminance = np.floor(rgba[..., :3] @ np.array([.2126,.7152,.0722]) + .5).astype(np.uint8)
    lut = np.floor(np.stack([np.interp(np.arange(256), RAMP[:,0], RAMP[:,c]) for c in (1,2,3)], axis=1) + .5).astype(np.uint8)
    result[..., :3] = lut[luminance]
    if not np.array_equal(result[...,3], rgba[...,3]):
        raise AssertionError("alpha changed")
    return result


def review_mip(rgba, scale=4):
    h,w,_ = rgba.shape
    if h % scale or w % scale:
        raise ValueError("nondivisible dimensions")
    values = rgba[...,:3].astype(np.float64) / 255
    linear = np.where(values <= .04045, values/12.92, ((values+.055)/1.055)**2.4)
    alpha = rgba[...,3].astype(np.float64)
    def blocksum(a):
        return a.reshape((h//scale,scale,w//scale,scale)+a.shape[2:]).sum(axis=(1,3))
    total = blocksum(alpha)
    weighted = blocksum(linear*alpha[...,None])
    fallback = blocksum(linear)/(scale*scale)
    mean = np.divide(weighted,total[...,None],out=fallback.copy(),where=total[...,None]>0)
    srgb = np.where(mean<=.0031308,12.92*mean,1.055*mean**(1/2.4)-.055)
    return np.concatenate((np.floor(np.clip(srgb,0,1)*255+.5).astype(np.uint8),
        np.floor(total/(scale*scale)+.5).astype(np.uint8)[...,None]),axis=2)


def save_png(path, rgba):
    meta = PngImagePlugin.PngInfo()
    meta.add(b"sRGB", b"\x00")
    Image.fromarray(rgba,"RGBA").save(path,pnginfo=meta,optimize=True)
    with Image.open(path) as check:
        if not np.array_equal(np.asarray(check),rgba):
            raise AssertionError("PNG roundtrip mismatch")


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("source",type=Path)
    p.add_argument("full_output",type=Path)
    p.add_argument("review_output",type=Path)
    a=p.parse_args()
    if len({x.resolve() for x in (a.source,a.full_output,a.review_output)}) != 3:
        raise ValueError("input/output paths must be distinct")
    data=a.source.read_bytes()
    sha=hashlib.sha1(b"blob "+str(len(data)).encode()+b"\0"+data).hexdigest()
    if sha != PIN:
        raise ValueError("source Git blob mismatch")
    with Image.open(a.source) as im:
        if im.mode!="RGBA" or im.size!=(2048,2048):
            raise ValueError("unexpected input format")
        original=np.array(im)
    colored=colorize(original)
    mip=review_mip(colored)
    save_png(a.full_output,colored)
    save_png(a.review_output,mip)
    visible=original[...,3]>=90
    print(json.dumps({"source_blob":sha,"full_alpha_exact":True,
        "visible_texels":int(visible.sum()),
        "before_rgb":original[...,:3][visible].mean(axis=0).tolist(),
        "after_rgb":colored[...,:3][visible].mean(axis=0).tolist(),
        "review_visible_texels":int((mip[...,3]>=90).sum())},indent=2))


if __name__=="__main__":
    main()

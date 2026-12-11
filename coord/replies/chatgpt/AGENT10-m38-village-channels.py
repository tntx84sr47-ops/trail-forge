#!/usr/bin/env python3
"""Existing models.ts boxProject(1.7)/classifyVillageSurfaces, review channels only."""
import base64, copy, hashlib, json, math, struct, sys
from pathlib import Path
src, dst, report = map(Path, sys.argv[1:])
raw=src.read_bytes()
assert hashlib.sha256(raw).hexdigest()=="9d0a5aedb38bf23e0c646d6025c4d15e5b47b33fd3478a340fa155093c61c769"
a=json.loads(raw); b=copy.deepcopy(a)
roof={"house_a":2.55,"house_b":2.65,"house_c":2.50,"hall":3.32,"barn":2.80,"workshop":2.50,"tower":5.35}
def rows(i):
    ac=a["accessors"][i];v=a["bufferViews"][ac["bufferView"]]
    assert ac["componentType"]==5126 and ac["type"]=="VEC3" and "sparse" not in ac
    data=base64.b64decode(a["buffers"][v["buffer"]]["uri"].split(",",1)[1],validate=True)
    off=v.get("byteOffset",0)+ac.get("byteOffset",0)
    return [struct.unpack_from("<fff",data,off+j*v.get("byteStride",12)) for j in range(ac["count"])]
def append_uv(values):
    assert all(math.isfinite(x) for row in values for x in row)
    payload=struct.pack("<"+"f"*(2*len(values)),*(x for row in values for x in row))
    bi,vi,ai=len(b["buffers"]),len(b["bufferViews"]),len(b["accessors"])
    b["buffers"].append({"byteLength":len(payload),"uri":"data:application/octet-stream;base64,"+base64.b64encode(payload).decode("ascii")})
    b["bufferViews"].append({"buffer":bi,"byteLength":len(payload),"target":34962})
    b["accessors"].append({"bufferView":vi,"componentType":5126,"count":len(values),"type":"VEC2"})
    return ai
stats=[]
for i in range(8,14):
    nodes=[n for n in a["nodes"] if n.get("mesh")==i]
    name=nodes[0]["name"]
    assert name in roof and all(n["name"]==name and not any(k in n for k in ("matrix","rotation","scale","translation")) for n in nodes)
    assert len(a["meshes"][i]["primitives"])==3
    hist=[0]*5
    for j,p in enumerate(a["meshes"][i]["primitives"]):
        mat=a["materials"][p["material"]]["name"]
        assert mat==["main","wall","glass"][j]
        if mat=="glass": continue
        attrs=p["attributes"];assert "TEXCOORD_0" not in attrs and "TEXCOORD_1" not in attrs
        pos,nor,col=[rows(attrs[k]) for k in ("POSITION","NORMAL","COLOR_0")]
        assert len(pos)==len(nor)==len(col)
        uv=[];kind=[]
        for (x,y,z),(nx,ny,nz),(r,g,bl) in zip(pos,nor,col):
            nx,ny,nz=abs(nx),abs(ny),abs(nz)
            uv.append(((z if nx>ny and nx>nz else x)/1.7,(z if ny>=nx and ny>=nz else y)/1.7))
            if mat=="main":
                neutral=max(r,g,bl)-min(r,g,bl)<.095
                isroof=y>roof[name] and ny>.27
                k=(3 if name in ("house_b","barn") else 2) if isroof else ((4 if max(r,g,bl)<.045 and y>=.48 else 1) if neutral else 0)
                hist[k]+=1
                kind.append((float(k),0.0))
        target=b["meshes"][i]["primitives"][j]["attributes"]
        target["TEXCOORD_0"]=append_uv(uv)
        if mat=="main":target["TEXCOORD_1"]=append_uv(kind)
    stats.append({"mesh":i,"name":name,"instances":len(nodes),"main_vertex_classes":hist})
assert sum(x["instances"] for x in stats)==12
assert len(b["accessors"])-len(a["accessors"])==18
for i,m in enumerate(b["meshes"]):
    m=copy.deepcopy(m)
    if 8<=i<14:
        for j,p in enumerate(m["primitives"]):
            if j<2:assert p["attributes"].pop("TEXCOORD_0")>=len(a["accessors"])
            if j==0:assert p["attributes"].pop("TEXCOORD_1")>=len(a["accessors"])
    assert m==a["meshes"][i]
for key in a:
    if key in ("buffers","accessors","bufferViews"):assert b[key][:len(a[key])]==a[key]
    elif key!="meshes":assert b[key]==a[key]
dst.write_text(json.dumps(b,separators=(",",":"),allow_nan=False))
result={"scope":"review-only UV and existing surface-class channels; all original geometry/materials unchanged","instances":12,"templates":6,"added_uv_accessors":18,"source_sha256":hashlib.sha256(raw).hexdigest(),"output_sha256":hashlib.sha256(dst.read_bytes()).hexdigest(),"rows":stats}
report.write_text(json.dumps(result,indent=2)+"\n")
print("M38_VILLAGE_CHANNEL_FIXTURE_PASS "+json.dumps(result))

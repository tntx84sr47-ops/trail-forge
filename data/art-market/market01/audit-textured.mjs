// Independent readback checks for MARKET-01 generated files. Run: node audit-textured.mjs
function auditExports(models){
  const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function decode(uri){let s=uri.slice(uri.indexOf(",")+1),a=[];if(s.length%4)throw Error("base64 alignment");for(let i=0;i<s.length;i+=4){let v=s.slice(i,i+4).split("").map(c=>c==="="?0:alphabet.indexOf(c));if(v.some(x=>x<0))throw Error("base64 alphabet");let n=v[0]<<18|v[1]<<12|v[2]<<6|v[3];a.push(n>>16&255);if(s[i+2]!=="=")a.push(n>>8&255);if(s[i+3]!=="=")a.push(n&255)}return Uint8Array.from(a)}
  function crc(bytes){let c=0xffffffff;for(let x of bytes){c^=x;for(let k=0;k<8;k++)c=c>>>1^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
  function png(uri){const a=decode(uri),d=new DataView(a.buffer);if([137,80,78,71,13,10,26,10].some((x,i)=>x!==a[i]))throw Error("PNG signature");let i=8,ids=[],w,h,end=false;
    while(i<a.length){let len=d.getUint32(i),name=String.fromCharCode(...a.slice(i+4,i+8)),p=i+8;if(p+len+4>a.length||crc(a.slice(i+4,p+len))!==d.getUint32(p+len))throw Error("PNG CRC");if(name==="IHDR"){w=d.getUint32(p);h=d.getUint32(p+4);if(a[p+8]!==8||a[p+9]!==2)throw Error("PNG format")}if(name==="IDAT")ids.push(...a.slice(p,p+len));if(name==="IEND")end=true;i=p+len+4}
    if(!end||w!==128||h!==64)throw Error("PNG dimensions");
    if((ids[0]*256+ids[1])%31||ids[0]!==0x78)throw Error("zlib header");
    let pos=2,raw=[],last=false;while(!last){let flag=ids[pos++];last=!!(flag&1);if(flag&6)throw Error("expected stored blocks");let n=ids[pos]|ids[pos+1]<<8,m=ids[pos+2]|ids[pos+3]<<8;pos+=4;if((n^m)!==65535)throw Error("deflate complement");raw.push(...ids.slice(pos,pos+n));pos+=n}
    let s1=1,s2=0;for(let x of raw){s1=(s1+x)%65521;s2=(s2+s1)%65521}let checksum=(ids[pos]<<24|ids[pos+1]<<16|ids[pos+2]<<8|ids[pos+3])>>>0;if(((s2<<16|s1)>>>0)!==checksum||pos+4!==ids.length||raw.length!==h*(1+w*3))throw Error("zlib adler/length");
    let pixels=[];for(let y=0;y<h;y++){let q=y*(1+w*3);if(raw[q]!==0)throw Error("PNG filter");pixels.push(...raw.slice(q+1,q+1+w*3))}
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){let offset=x<64?0:64,cx=offset+Math.max(4,Math.min(59,x-offset)),cy=Math.max(4,Math.min(59,y));for(let k=0;k<3;k++)if(pixels[(y*w+x)*3+k]!==pixels[(cy*w+cx)*3+k])throw Error("atlas gutter mismatch")}
    return {width:w,height:h,bytes:a.length,crc32:crc(a),pixels};
  }
  const results=[];
  for(let [lod,g] of models.entries()){let buf=decode(g.buffers[0].uri);if(buf.length!==g.buffers[0].byteLength)throw Error("mesh buffer length");let d=new DataView(buf.buffer),tris=0,verts=0;
    function accessor(id){let a=g.accessors[id],v=g.bufferViews[a.bufferView],width={SCALAR:1,VEC2:2,VEC3:3}[a.type],size=a.componentType===5126?4:2,off=(v.byteOffset||0)+(a.byteOffset||0);if(!width||![5126,5123].includes(a.componentType)||off%size||a.count*size*width>v.byteLength||off+a.count*size*width>buf.length)throw Error("accessor bounds");let arr=[];for(let i=0;i<a.count*width;i++)arr.push(size===4?d.getFloat32(off+i*size,true):d.getUint16(off+i*size,true));if(arr.some(x=>!Number.isFinite(x)))throw Error("accessor finite");return {count:a.count,arr}}
    for(let p of g.meshes[0].primitives){let pos=accessor(p.attributes.POSITION),uv=accessor(p.attributes.TEXCOORD_0),n=accessor(p.attributes.NORMAL),c=accessor(p.attributes.COLOR_0),ix=accessor(p.indices);if([uv,n,c].some(a=>a.count!==pos.count)||ix.count%3||ix.arr.some(x=>x>=pos.count))throw Error("primitive count");verts+=pos.count;tris+=ix.count/3;
      for(let i=0;i<uv.arr.length;i+=2){let lo=(p.material===1?68.5:4.5)/128,hi=lo+55/128;if(uv.arr[i]<lo-1e-7||uv.arr[i]>hi+1e-7||uv.arr[i+1]<4.5/64-1e-7||uv.arr[i+1]>59.5/64+1e-7)throw Error("UV tile")}
    }
    if(tris!==[3928,744][lod])throw Error("triangle regression");
    let images=g.images.map(x=>({name:x.name,...png(x.uri)}));if(images.length!==3||images.map(x=>x.name).join(",")!=="baseColor,normal,orm")throw Error("maps");
    for(let i=0;i<images[1].pixels.length;i+=3){let n=images[1].pixels.slice(i,i+3).map(x=>x/255*2-1);if(Math.abs(Math.hypot(...n)-1)>.012||n[2]<=0)throw Error("encoded normal")}
    for(let i=0;i<images[2].pixels.length;i+=3)if(images[2].pixels[i]!==255||images[2].pixels[i+2]!==0)throw Error("ORM channels");
    for(let m of g.materials.slice(0,2))if(m.pbrMetallicRoughness.baseColorTexture.index!==0||m.pbrMetallicRoughness.metallicRoughnessTexture.index!==2||m.normalTexture.index!==1)throw Error("material bindings");
    results.push({lod,tris,verts,meshBytes:buf.length,images:images.map(({pixels,...info})=>info)});
  }
  if(models[0].images.some((x,i)=>x.uri!==models[1].images[i].uri))throw Error("LOD texture mismatch");return results;
}
import {readFileSync} from 'node:fs';
const models=[0,1].map(lod=>JSON.parse(readFileSync(new URL('potato-crate-lod'+lod+'.gltf',import.meta.url),'utf8')));
console.log(JSON.stringify(auditExports(models),null,2));

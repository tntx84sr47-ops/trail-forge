// Check generated regional PNGs independently of exporter metadata.
import {readFileSync,readdirSync} from "node:fs";
import {resolve,join,basename} from "node:path";
import {createHash} from "node:crypto";
import {inflateSync} from "node:zlib";
import {fileURLToPath} from "node:url";
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
export function inspectPng(buf,role,size){
 if(buf.length<33||!buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error("PNG signature");
 let offset=8,header=null,srgb=0,end=false;const data=[];
 while(offset+12<=buf.length){const n=buf.readUInt32BE(offset),type=buf.toString("ascii",offset+4,offset+8),start=offset+8,stop=start+n;if(stop+4>buf.length)throw Error("chunk length");
 if(crc32(buf.subarray(offset+4,stop))!==buf.readUInt32BE(stop))throw Error("CRC "+type);
 const b=buf.subarray(start,stop);offset=stop+4;
 if(type==="IHDR"){if(header||n!==13)throw Error("IHDR");header=b;}
 if(type==="sRGB"){if(n!==1||b[0]>3)throw Error("sRGB");srgb++}
 if(type==="IDAT")data.push(b);
 if(type==="IEND"){if(n!==0)throw Error("IEND");end=true;break}
 }
 if(!end||offset!==buf.length||!header||header.readUInt32BE(0)!==size||header.readUInt32BE(4)!==size||header[8]!==8||header[9]!==6||header[10]||header[11]||header[12]||srgb!==(role==="albedo"?1:0))throw Error("PNG format/color");
 const raw=inflateSync(Buffer.concat(data),{maxOutputLength:size*(size*4+1)});if(raw.length!==size*(size*4+1))throw Error("raw size");
 let pixels=0;for(let y=0;y<size;y++){const start=y*(size*4+1);if(raw[start]!==0)throw Error("unexpected row filter");for(let x=0;x<size;x++){const i=start+1+x*4;if(raw[i+3]!==255)throw Error("alpha");if(role==="orm"&&raw[i+2]!==0)throw Error("nonzero metallic");if(role==="normal"&&Math.abs(Math.hypot(...[0,1,2].map(k=>raw[i+k]/127.5-1))-1)>.014)throw Error("normal length");pixels++}}
 return pixels;
}
export function verifyRegional(dir){
 const m=JSON.parse(readFileSync(join(dir,"manifest.json"),"utf8")),seen=new Set(),states=new Set();let pixels=0,bytes=0;
 if(m.entries.length!==8||m.size!==128)throw Error("expected eight states at 128");
 for(const e of m.entries){const state=e.kind+":"+e.wetness;if(states.has(state)||!["tropical","boreal","temperate","arid"].includes(e.kind)||![0,1].includes(e.wetness))throw Error("state");states.add(state);
 let size=m.size;for(const level of e.levels){if(level.size!==size)throw Error("mip order");for(const role of ["albedo","normal","orm"]){const f=level.files[role];if(f.file!==basename(f.file)||seen.has(f.file))throw Error("file name");seen.add(f.file);const b=readFileSync(join(dir,f.file));if(b.length!==f.bytes||createHash("sha256").update(b).digest("hex")!==f.sha256)throw Error("file hash");pixels+=inspectPng(b,role,size);bytes+=b.length;}size/=2}
 if(size!==.5)throw Error("incomplete mip chain");
 }
 if(readdirSync(dir).filter(p=>p.endsWith(".png")).length!==seen.size)throw Error("unexpected PNG files");
 return {states:states.size,files:seen.size,pixels,bytes};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){if(!process.argv[2])throw Error("regional directory required");console.log("M35_PNG_RESULT "+JSON.stringify(verifyRegional(resolve(process.argv[2]))))}

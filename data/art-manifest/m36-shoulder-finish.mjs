// Deterministic procedural PBR finish study; original textures, no external assets.
export function shoulderFinish(kind,size=128){
 if(!["steel","bronze","leather"].includes(kind)||size!==128)throw Error("finish variant");
 const fract=x=>x-Math.floor(x),cl=x=>Math.round(Math.max(0,Math.min(255,x))),wrap=x=>(x+size)%size;
 const hash=(x,y)=>{let h=Math.imul(wrap(x)+117,374761393)^Math.imul(wrap(y)+211,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;};
 const smooth=(x,y,scale)=>{const u=x/scale,v=y/scale,i=Math.floor(u),j=Math.floor(v),a=fract(u),b=fract(v),f=a*a*(3-2*a),g=b*b*(3-2*b),period=size/scale,h=(i,j)=>hash((i+period)%period,(j+period)%period);return (h(i,j)*(1-f)+h(i+1,j)*f)*(1-g)+(h(i,j+1)*(1-f)+h(i+1,j+1)*f)*g;};
 const marks=Array.from({length:kind==="leather"?16:28},(_,i)=>({x:hash(i,7)*size,y:hash(i,19)*size,l:4+hash(i,31)*14,a:hash(i,43)*Math.PI,w:.32+hash(i,59)*.45}));
 const height=[],base=[],orm=[],normal=[],scratch=[];const leather=kind==="leather",bronze=kind==="bronze";
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const n=hash(x,y),b=smooth(x,y,16),c=smooth(x,y,4);let mark=0;
  for(const s of marks){const dx=x-s.x-Math.round((x-s.x)/size)*size,dy=y-s.y-Math.round((y-s.y)/size)*size,u=dx*Math.cos(s.a)+dy*Math.sin(s.a),v=-dx*Math.sin(s.a)+dy*Math.cos(s.a);if(Math.abs(u)<s.l/2)mark=Math.max(mark,Math.exp(-v*v/(s.w*s.w))*Math.max(0,1-(2*u/s.l)**4));}
  const h=leather?.5+.11*(c-.5)+.06*(n-.5)-.03*mark:.5+.035*(b-.5)+.025*(n-.5)-.055*mark;
  height.push(h);scratch.push(mark);
  const brightness=leather? .87+.18*b+.08*c-.10*mark:.88+.14*b+.06*c+.09*mark;
  // Neutral modulation retains the existing vertex color; bronze hue comes from geometry tint.
  base.push(cl(255*brightness),cl(255*brightness*(bronze?.97:1)),cl(255*brightness*(bronze?.92:1)));
  const rough=leather?.76+.12*b+.05*c:bronze?.51+.18*b-.12*mark:.43+.17*b-.13*mark;
  orm.push(255,cl(rough*255),leather?0:255);
 }
 const h=(x,y)=>height[wrap(y)*size+wrap(x)];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const a=(h(x-1,y)-h(x+1,y))*.9,b=(h(x,y-1)-h(x,y+1))*.9,l=Math.hypot(a,b,1);normal.push(cl(127.5+127.5*a/l),cl(127.5+127.5*b/l),cl(127.5+127.5/l));}
 function png(rgb){
  const bytes=[137,80,78,71,13,10,26,10],be=n=>[n>>>24&255,n>>>16&255,n>>>8&255,n&255];
  const crc=a=>{let c=0xffffffff;for(const v of a){c^=v;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;};
  function chunk(name,data){const body=[...name].map(c=>c.charCodeAt(0)).concat(data);bytes.push(...be(data.length),...body,...be(crc(body)));}
  const rows=[];for(let y=0;y<size;y++)rows.push(0,...rgb.slice(y*size*3,(y+1)*size*3));
  const z=[0x78,0x01];let a=1,b=0;for(const v of rows){a=(a+v)%65521;b=(b+a)%65521;}
  for(let i=0;i<rows.length;i+=65535){const block=rows.slice(i,i+65535),n=block.length;z.push(i+n===rows.length?1:0,n&255,n>>>8,(~n)&255,((~n)>>>8)&255,...block);}
  z.push(...be((b<<16)|a));chunk("IHDR",[...be(size),...be(size),8,2,0,0,0]);chunk("IDAT",z);chunk("IEND",[]);
  const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";let enc="";for(let i=0;i<bytes.length;i+=3){const v=(bytes[i]<<16)|((bytes[i+1]||0)<<8)|(bytes[i+2]||0);enc+=abc[v>>18&63]+abc[v>>12&63]+(i+1<bytes.length?abc[v>>6&63]:"=")+(i+2<bytes.length?abc[v&63]:"=");}
  return {uri:"data:image/png;base64,"+enc,bytes:bytes.length};
 }
 const rough=orm.filter((_,i)=>i%3===1),covered=scratch.filter(x=>x>.25).length;
 return {base:png(base),orm:png(orm),normal:png(normal),audit:{kind,size,marks:marks.length,scratchPixels:covered,roughnessMin:Math.min(...rough),roughnessMax:Math.max(...rough),metallic:leather?0:255}};
}
export function auditFinishPNG(uri,size=128){
 const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",s=uri.split(",")[1],bytes=[];for(let i=0;i<s.length;i+=4){const [a,b,c,e]=s.slice(i,i+4).split("").map(v=>abc.indexOf(v)),v=a<<18|b<<12|Math.max(c,0)<<6|Math.max(e,0);bytes.push(v>>16&255);if(c>=0)bytes.push(v>>8&255);if(e>=0)bytes.push(v&255);}
 const u32=(b,i)=>((b[i]<<24)|(b[i+1]<<16)|(b[i+2]<<8)|b[i+3])>>>0,crc=a=>{let c=0xffffffff;for(const v of a){c^=v;for(let k=0;k<8;k++)c=c>>>1^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;};
 if(bytes.slice(0,8).join()!=="137,80,78,71,13,10,26,10")throw Error("png signature");let at=8,z=[],ended=false;
 while(at<bytes.length){const n=u32(bytes,at),type=String.fromCharCode(...bytes.slice(at+4,at+8)),data=bytes.slice(at+8,at+8+n);if(crc(bytes.slice(at+4,at+8+n))!==u32(bytes,at+8+n))throw Error("PNG CRC");if(type==="IHDR"&&(u32(data,0)!==size||u32(data,4)!==size||data[8]!==8||data[9]!==2))throw Error("PNG format");if(type==="IDAT")z.push(...data);if(type==="IEND")ended=true;at+=12+n;}
 if(!ended||at!==bytes.length||z[0]!==120||z[1]!==1)throw Error("PNG format");
 let p=2,rows=[],final=false;while(!final){const flag=z[p++];final=!!(flag&1);if(flag&6)throw Error("not stored");const len=z[p]|z[p+1]<<8,inv=z[p+2]|z[p+3]<<8;p+=4;if((len^inv)!==65535)throw Error("stored length");rows.push(...z.slice(p,p+len));p+=len;}
 let a=1,b=0;for(const v of rows){a=(a+v)%65521;b=(b+a)%65521;}if(((b<<16)|a)>>>0!==u32(z,p)||p+4!==z.length||rows.length!==size*(size*3+1))throw Error("adler/length");
 for(let y=0;y<size;y++)if(rows[y*(size*3+1)]!==0)throw Error("filter");return {bytes:bytes.length,pixels:size*size,crcAndAdler:true};
}

export function applyShoulderFinish(base){
 const d=JSON.parse(JSON.stringify(base)),rules={"M36 shoulders":"steel","M36 shoulderLames":"steel","M36 shoulderTrim":"bronze","M36 shoulderStraps":"leather","M36 shoulderLinks":"leather"},kinds=new Map(),applied=[];
 d.images??=[];d.textures??=[];d.samplers??=[];
 if(d.asset.extras?.m36ShoulderFinish)throw Error("finish already applied");
 const sampler=d.samplers.push({magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497})-1;
 for(const m of d.materials){const kind=rules[m.name];if(!kind)continue;
  if(!kinds.has(kind)){const maps=shoulderFinish(kind),indices={},checks=[];for(const k of ["base","orm","normal"]){checks.push({map:k,...auditFinishPNG(maps[k].uri)});const source=d.images.push({name:"M36 shoulder "+kind+" "+k,uri:maps[k].uri})-1;indices[k]=d.textures.push({source,sampler})-1;}kinds.set(kind,{...indices,audit:maps.audit,checks});}
  const t=kinds.get(kind);m.pbrMetallicRoughness={...m.pbrMetallicRoughness,baseColorTexture:{index:t.base},metallicRoughnessTexture:{index:t.orm},roughnessFactor:1};m.normalTexture={index:t.normal,scale:kind==="leather"?.52:.38};
  applied.push({name:m.name,kind,textures:[t.base,t.orm,t.normal]});
 }
 if(!applied.length)throw Error("no shoulder material");
 const audit={applied,kinds:[...kinds.values()],textureCount:kinds.size*3,pngBytes:[...kinds.values()].flatMap(k=>k.checks).reduce((a,x)=>a+x.bytes,0),estimatedRGBA8BaseBytes:kinds.size*3*128*128*4};
 d.asset.extras={...d.asset.extras,m36ShoulderFinish:audit};return {doc:d,audit};
}

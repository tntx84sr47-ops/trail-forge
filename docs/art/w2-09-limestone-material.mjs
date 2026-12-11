// W2-09 isolated limestone material study. Periodic 2 x 2 metre tile, no runtime hooks.
export function limestoneTile({size=128,seed=913,wet=0}={}){
  if(!Number.isInteger(size)||size<32||size>512||!Number.isSafeInteger(seed)||!Number.isFinite(wet)||wet<0||wet>1)throw Error('Invalid tile parameters');
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
  const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
  const mod=(x,n)=>((x%n)+n)%n;
  function hash(x,y,s=0){let v=Math.imul(x+seed,0x45d9f3b)^Math.imul(y+311,0x119de1f3)^Math.imul(s+77,0x27d4eb2d);v=Math.imul(v^(v>>>16),0x45d9f3b);return ((v^(v>>>16))>>>0)/4294967295;}
  function noise(u,v,n,s){let x=u*n,y=v*n,i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);const h=(dx,dy)=>hash(mod(i+dx,n),mod(j+dy,n),s);return mix(mix(h(0,0),h(1,0),a),mix(h(0,1),h(1,1),a),b);}
  const courses=[0,.143,.302,.477,.625,.81,1];
  const color=new Uint8Array(size*size*3),orm=new Uint8Array(color.length),normal=new Uint8Array(color.length);
  const height=new Float32Array(size*size),mortar=new Float32Array(height.length);
  const sample=(u,v)=>{
    u=mod(u,1);v=mod(v,1);
    const warp=(noise(u,v,12,1)-.5)*.012;
    const vy=mod(v+warp,1);
    const row=courses.findIndex((x,i)=>i<6&&vy>=x&&vy<courses[i+1]);
    const bounds=courses[row],dh=courses[row+1]-bounds;
    const shift=(row%2)*.125+(hash(row,0,2)-.5)*.10;
    const ux=mod(u+shift+(noise(u,v,10,3)-.5)*.014,1);
    const cuts=[0,.20+(hash(row,1,4)-.5)*.05,.49+(hash(row,2,4)-.5)*.06,.75+(hash(row,3,4)-.5)*.07,1];
    const col=cuts.findIndex((x,i)=>i<4&&ux>=x&&ux<cuts[i+1]);
    const d=Math.min(ux-cuts[col],cuts[col+1]-ux,vy-bounds,bounds+dh-vy)*2;
    const grain=noise(u,v,64,5),broad=noise(u,v,8,6),pore=noise(u,v,96,7);
    const chipped=.006+ .013*smooth(.65,.9,noise(u,v,24,8));
    const stone=smooth(.008,.025+chipped,d);
    const edge=smooth(.012,.075,d);
    const pit=smooth(.73,.96,pore)*smooth(.30,.78,broad)*.0055;
    const h=-.010*(1-stone)+stone*(.010*edge+.0035*(grain-.5)+.006*(broad-.5)-pit);
    const variation=hash(row,col,9)-.5;
    const limestone=[.59,.57,.51].map((c,k)=>c+variation*.11+(broad-.5)*.095+(grain-.5)*.04+(k===2?.008:0));
    const lichen=smooth(.69,.90,noise(u,v,14,10))*smooth(.50,.72,broad)*stone;
    const salt=smooth(.70,.92,noise(u,v,28,11))*(1-edge)*stone*.28;
    const damp=wet*(.30+.70*noise(u,v,5,12))*(.65+.35*(1-edge));
    const rgb=limestone.map((c,k)=>mix(mix(mix([.34,.32,.28][k],c,stone),[.40,.45,.32][k],lichen*.48),[.80,.79,.69][k],salt)*(1-.25*damp));
    const ao=clamp(.58+.42*stone-.08*(1-edge)*stone);
    const rough=clamp(mix(.92,mix(.80,.64,edge),stone)-damp*.35,.34,.98);
    return {h,rgb,ao,rough,stone};
  };
  const byte=x=>Math.round(clamp(x)*255);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x,s=sample((x+.5)/size,(y+.5)/size);height[i]=s.h;mortar[i]=1-s.stone;
    for(let k=0;k<3;k++)color[3*i+k]=byte(s.rgb[k]);
    orm.set([byte(s.ao),byte(s.rough),0],3*i);
  }
  const at=(x,y)=>height[mod(y,size)*size+mod(x,size)],spacing=2/size;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const dx=(at(x+1,y)-at(x-1,y))/(2*spacing),dy=(at(x,y+1)-at(x,y-1))/(2*spacing);
    // glTF V grows down the image; tangent-space green is -dH/dV.
    const n=[-dx,-dy,1],l=Math.hypot(...n);
    normal.set(n.map(v=>byte(v/l*.5+.5)),3*(y*size+x));
  }
  return {size,seed,wet,meters:2,color,normal,orm,height,mortar,sample};
}
// Tiny dependency-free PNG encoder for portable review artifacts. RGB, uncompressed zlib.
export function rgbPng(width,height,rgb){
  if(rgb.length!==width*height*3)throw Error('RGB length');
  const be=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
  const crc=bytes=>{let c=0xffffffff;for(const b of bytes){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
  const chunk=(name,data)=>{const a=Array.from(name,c=>c.charCodeAt(0)),p=[...a,...data];return [...be(data.length),...p,...be(crc(p))];};
  const raw=[];for(let y=0;y<height;y++){raw.push(0);for(let x=0;x<width*3;x++)raw.push(rgb[y*width*3+x]);}
  const z=[0x78,0x01];let a=1,b=0;
  for(let i=0;i<raw.length;i+=65535){const n=Math.min(65535,raw.length-i);z.push(i+n===raw.length?1:0,n&255,n>>8,(~n)&255,((~n)>>8)&255);for(let j=i;j<i+n;j++){const v=raw[j];z.push(v);a=(a+v)%65521;b=(b+a)%65521;}}
  z.push(...be((b<<16)|a));
  return Uint8Array.from([137,80,78,71,13,10,26,10,...chunk('IHDR',[...be(width),...be(height),8,2,0,0,0]),...chunk('IDAT',z),...chunk('IEND',[])]);
}
export function base64(bytes){const a='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';let s='';for(let i=0;i<bytes.length;i+=3){const x=(bytes[i]<<16)|((bytes[i+1]??0)<<8)|(bytes[i+2]??0);s+=a[(x>>18)&63]+a[(x>>12)&63]+(i+1<bytes.length?a[(x>>6)&63]:'=')+(i+2<bytes.length?a[x&63]:'=');}return s;}
export function shadedPreview(tile,light=[-.42,.62,.66]){
  const rgb=new Uint8Array(tile.color.length),l=Math.hypot(...light),L=light.map(x=>x/l);
  for(let i=0;i<rgb.length;i+=3){
    const n=Array.from(tile.normal.slice(i,i+3),v=>v/255*2-1);
    n[1]=-n[1]; // CPU light is expressed in world-up coordinates.
    const d=Math.max(0,n.reduce((s,x,k)=>s+x*L[k],0)/Math.hypot(...n));
    const ao=tile.orm[i]/255,r=tile.orm[i+1]/255;
    const H=[L[0],L[1],L[2]+1],hl=Math.hypot(...H);
    const spec=Math.pow(Math.max(0,n.reduce((s,x,k)=>s+x*H[k]/hl,0)/Math.hypot(...n)),8+64*(1-r))*.08*(1-r);
    for(let k=0;k<3;k++)rgb[i+k]=Math.round(255*Math.min(1,(Math.pow(tile.color[i+k]/255,2.2)*(.28+.72*d)*ao+spec)**(1/2.2)));
  }
  return rgb;
}

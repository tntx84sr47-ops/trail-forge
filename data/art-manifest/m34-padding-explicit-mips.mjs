/** Explicit RGBA8 mip chains for M34 padding. Offline review; PNG import does not preserve these mips.
 * Level 0/1 retain detail, 2 fades, 3+ uniform neutral. No extra shader samples.
 */
export function paddingMipGain(level){
 if(!Number.isInteger(level)||level<0)throw Error('invalid mip level');
 return level<=1?1:level===2?.5:0;
}
export function buildPaddingMipChain(atlas){
 const n=atlas?.size;if(![256,512].includes(n))throw Error('invalid atlas size');
 for(const key of ['normal','orm'])if(!(atlas[key] instanceof Uint8Array)||atlas[key].length!==n*n*4)throw Error('invalid atlas channel');
 let normal=atlas.normal.slice(),orm=atlas.orm.slice(),size=n;
 const levels=[{level:0,size,normal,orm,gain:1}];
 for(let level=1;size>1;level++){
  const prev=size;size>>=1;
  const nextNormal=new Uint8Array(size*size*4),nextOrm=new Uint8Array(nextNormal.length);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const at=(y*size+x)*4;let nx=0,ny=0,nz=0,ao=0,rough=0;
   for(let j=0;j<2;j++)for(let i=0;i<2;i++){const k=((2*y+j)*prev+2*x+i)*4;nx+=normal[k]/127.5-1;ny+=normal[k+1]/127.5-1;nz+=normal[k+2]/127.5-1;ao+=orm[k];rough+=orm[k+1];}
   const l=Math.hypot(nx,ny,nz)||1;
   nextNormal.set([Math.round(127.5*(1+nx/l)),Math.round(127.5*(1+ny/l)),Math.round(127.5*(1+nz/l)),255],at);
   nextOrm.set([Math.round(ao/4),Math.round(rough/4),0,255],at);
  }
  // Keep an ordinary filtered chain for next level; apply fade only to emitted copies.
  normal=nextNormal;orm=nextOrm;
  const gain=paddingMipGain(level),outN=normal.slice(),outO=orm.slice();
  if(gain!==1)for(let k=0;k<outN.length;k+=4){
   if(gain===0){outN.set([128,128,255,255],k);outO.set([255,232,0,255],k);continue;}
   const a=(normal[k]/127.5-1)*gain,b=(normal[k+1]/127.5-1)*gain,c=1+(normal[k+2]/127.5-2)*gain,l=Math.hypot(a,b,c)||1;
   outN.set([Math.round(127.5*(1+a/l)),Math.round(127.5*(1+b/l)),Math.round(127.5*(1+c/l)),255],k);
   outO.set([Math.round(255+(orm[k]-255)*gain),Math.round(232+(orm[k+1]-232)*gain),0,255],k);
  }
  levels.push({level,size,normal:outN,orm:outO,gain});
 }
 return levels;
}
export function packPaddingMipChain(levels,key){
 if(!['normal','orm'].includes(key)||!Array.isArray(levels)||!levels.length||![256,512].includes(levels[0].size)||levels.at(-1).size!==1)throw Error('invalid chain');
 let bytes=0;const offsets=[];
 for(let i=0;i<levels.length;i++){const l=levels[i];if(l.level!==i||l.size!==levels[0].size/2**i||!(l[key] instanceof Uint8Array)||l[key].length!==l.size*l.size*4)throw Error('invalid level');offsets.push({level:i,size:l.size,offset:bytes,bytes:l[key].length});bytes+=l[key].length;}
 const data=new Uint8Array(bytes);for(let i=0;i<levels.length;i++)data.set(levels[i][key],offsets[i].offset);
 return {data,offsets};
}

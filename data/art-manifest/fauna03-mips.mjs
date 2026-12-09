// Bounded CPU-generated mip chain: linear-light color, renormalized tangent normals, linear ORM.
export function faunaMipChain(atlas,maxLevel=3){
 if(!Number.isInteger(maxLevel)||maxLevel<0||maxLevel>3)throw Error("bounded mip levels 0..3");
 const decode=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;},encode=x=>Math.round(255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055)),levels=[{size:atlas.size,baseColor:atlas.baseColor,normal:atlas.normal,orm:atlas.orm,owner:atlas.owner}],stats=[];
 for(let l=1;l<=maxLevel;l++){const p=levels.at(-1),size=p.size/2,a={size,baseColor:new Uint8Array(size*size*3),normal:new Uint8Array(size*size*3),orm:new Uint8Array(size*size*3),owner:new Int32Array(size*size)};let mixed=0,unowned=0;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const ids=[(2*y)*p.size+2*x,(2*y)*p.size+2*x+1,(2*y+1)*p.size+2*x,(2*y+1)*p.size+2*x+1],i=y*size+x,owners=ids.map(j=>p.owner[j]);a.owner[i]=owners.every(v=>v===owners[0])?owners[0]:-2;if(a.owner[i]===-2)mixed++;if(a.owner[i]===-1)unowned++;
 const n=[0,1,2].map(k=>ids.reduce((s,j)=>s+(p.normal[j*3+k]/255*2-1),0)/4),len=Math.hypot(...n);
 for(let k=0;k<3;k++){a.baseColor[i*3+k]=encode(ids.reduce((s,j)=>s+decode(p.baseColor[j*3+k]),0)/4);a.normal[i*3+k]=Math.round(255*((len>1e-9?n[k]/len:k===2?1:0)*.5+.5));a.orm[i*3+k]=Math.round(ids.reduce((s,j)=>s+p.orm[j*3+k],0)/4);}
 }levels.push(a);stats.push({level:l,size,mixed,unowned});
 }return {levels,stats,maxLevel};
}
export function auditBoundedMip(atlas,chain){
 const m=atlas.mesh,fail=Array(chain.levels.length).fill(0);let probes=0;
 // A triangle is convex, so containment of its three UV corners' full bilinear footprints
 // in one rectangular owner region proves containment of all interior footprints.
 for(let i=0;i<m.indices.length;i+=3){const ids=m.indices.slice(i,i+3),owner=atlas.chartOfVertex[ids[0]];if(ids.some(j=>atlas.chartOfVertex[j]!==owner))throw Error("mixed triangle chart");
 for(let l=0;l<chain.levels.length;l++){const a=chain.levels[l],uv=ids.map(j=>m.uv.slice(j*2,j*2+2)),lo=[0,1].map(k=>Math.floor(Math.min(...uv.map(p=>p[k]))*a.size-.5)),hi=[0,1].map(k=>Math.floor(Math.max(...uv.map(p=>p[k]))*a.size-.5)+1);let bad=false;
 for(let y=lo[1];y<=hi[1]&&!bad;y++)for(let x=lo[0];x<=hi[0];x++){if(x<0||y<0||x>=a.size||y>=a.size||a.owner[y*a.size+x]!==owner){bad=true;break;}}if(bad)fail[l]++;probes++;}
 }return {triangles:m.indices.length/3,probes,fail};
}

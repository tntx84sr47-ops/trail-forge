 // Compare exact source pigment samples to bilinear atlas lookups. Mip footprints assume aligned box reduction, not native filtering.
export function auditChartPair(m,a,old,sample,variant,seed){
 let checks=0;const ok=(x,msg)=>{checks++;if(!x)throw Error(msg);},v=a.mesh,N=v.positions.length/3,oldN=old.mesh.positions.length/3;
 const srgb=x=>255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055);
 const tex=(a,uv,size)=>{let x=uv[0]*size-.5,y=uv[1]*size-.5,i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j;return [0,1,2].map(k=>a[(j*size+i)*3+k]*(1-fx)*(1-fy)+a[(j*size+i+1)*3+k]*fx*(1-fy)+a[((j+1)*size+i)*3+k]*(1-fx)*fy+a[((j+1)*size+i+1)*3+k]*fx*fy);};
 ok(v.indices.length===m.indices.length&&N<oldN*.45,"vertex reduction");ok(a.overlapPixels===0,"raster overlap");ok(JSON.stringify(v.bones)===JSON.stringify(m.bones),"rig");
 for(let i=0;i<v.indices.length;i++)ok(v.sourceVertices[v.indices[i]]===m.indices[i],"triangle order");
 for(let i=0;i<N;i++){const j=v.sourceVertices[i];for(const [k,n] of [["positions",3],["normals",3],["joints",4],["weights",4]])ok(v[k].slice(i*n,i*n+n).every((x,q)=>x===m[k][j*n+q]),"seam "+k);const t=v.tangents.slice(i*4,i*4+3),n=v.normals.slice(i*3,i*3+3);ok(Math.abs(Math.hypot(...t)-1)<1e-8&&Math.abs(t.reduce((s,x,k)=>s+x*n[k],0))<1e-8&&v.tangents[i*4+3]===1,"tangent");ok(v.uv.slice(i*2,i*2+2).every(x=>x>0&&x<1),"UV");}
 let oldErr=0,newErr=0,oldMax=0,newMax=0,count=0,mipProbes=0,mipForeign=[0,0,0,0,0],roughErr=0,oldRough=0;
 for(let f=0;f<m.indices.length/3;f++)for(const weights of [[1/3,1/3,1/3],[.6,.2,.2],[.2,.6,.2],[.2,.2,.6]]){
 const ids=m.indices.slice(f*3,f*3+3),p=[0,1,2].map(k=>ids.reduce((s,j,i)=>s+weights[i]*m.positions[j*3+k],0)),ref=sample(p,variant,seed,f),rgb=ref.color.map(srgb);
 const getUV=mesh=>[0,1].map(k=>[0,1,2].reduce((s,i)=>s+weights[i]*mesh.uv[mesh.indices[f*3+i]*2+k],0)),uv=getUV(v),ou=getUV(old.mesh),c=tex(a.baseColor,uv,a.size),oc=tex(old.baseColor,ou,old.size);
 for(let j=0;j<3;j++){const e=Math.abs(c[j]-rgb[j]),o=Math.abs(oc[j]-rgb[j]);newErr+=e;oldErr+=o;newMax=Math.max(newMax,e);oldMax=Math.max(oldMax,o);count++;}
 roughErr+=Math.abs(tex(a.orm,uv,a.size)[1]-ref.roughness*255);oldRough+=Math.abs(tex(old.orm,ou,old.size)[1]-ref.roughness*255);
 const owner=a.chartOfVertex[v.indices[f*3]],x=uv[0]*a.size,y=uv[1]*a.size;for(let level=0;level<5;level++){const step=2**level,ix=Math.floor(x/step-.5),iy=Math.floor(y/step-.5);let foreign=false;for(let yy=iy*step;yy<(iy+2)*step&&!foreign;yy++)for(let xx=ix*step;xx<(ix+2)*step;xx++){if(xx<0||yy<0||xx>=a.size||yy>=a.size||a.owner[yy*a.size+xx]!==owner){foreign=true;break;}}if(foreign)mipForeign[level]++;}mipProbes++;
 }
 ok(mipForeign[0]===0,"base bilinear chart ownership");
 return {checks,kind:m.kind,tier:m.tier,oldN,N,tri:m.indices.length/3,charts:a.charts,emptyFaces:a.emptyFaces,covered:a.covered,pad:a.pad,oldColorMAE:oldErr/count,newColorMAE:newErr/count,oldMax,newMax,oldRoughMAE:oldRough/(count/3),newRoughMAE:roughErr/(count/3),mipProbes,mipForeign,geometrySavedBytes:(oldN-N)*84};
}

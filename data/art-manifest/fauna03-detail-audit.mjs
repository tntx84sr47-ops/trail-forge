// Compare B to exact A source bake, including face and tooth regions.
export function detailAudit(mesh,old,a,sample,variant,seed){
 const clamp=x=>Math.max(0,Math.min(1,x)),srgb=x=>255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055),head=mesh.kind==="deer"?.62:mesh.kind==="boar"?.53:.215,groups={all:{n:0,old:0,new:0,oldMax:0,newMax:0},face:{n:0,old:0,new:0,oldMax:0,newMax:0},dental:{n:0,old:0,new:0,oldMax:0,newMax:0}};
 function tex(a,f,w){const ids=a.mesh.indices.slice(f*3,f*3+3),uv=[0,1].map(k=>ids.reduce((s,i,j)=>s+w[j]*a.mesh.uv[i*2+k],0)),x=uv[0]*a.size-.5,y=uv[1]*a.size-.5,i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j;return [0,1,2].map(k=>a.baseColor[(j*a.size+i)*3+k]*(1-fx)*(1-fy)+a.baseColor[(j*a.size+i+1)*3+k]*fx*(1-fy)+a.baseColor[((j+1)*a.size+i)*3+k]*(1-fx)*fy+a.baseColor[((j+1)*a.size+i+1)*3+k]*fx*fy);}
 let checks=0;const ok=(v,m)=>{checks++;if(!v)throw Error(m);};
 ok(a.mesh.positions.length===old.mesh.positions.length,"vertex budget");ok(a.overlapPixels===0,"interior overlap");
 for(let i=0;i<mesh.indices.length;i++)ok(a.mesh.sourceVertices[a.mesh.indices[i]]===mesh.indices[i],"index");
 for(let i=0;i<a.mesh.sourceVertices.length;i++){const id=a.mesh.sourceVertices[i];for(const [k,n] of [["positions",3],["normals",3],["joints",4],["weights",4]])ok(a.mesh[k].slice(i*n,i*n+n).every((v,q)=>v===mesh[k][id*n+q]),"skin");}
 for(let f=0;f<mesh.indices.length/3;f++)for(const w of [[1/3,1/3,1/3],[.6,.2,.2],[.2,.6,.2],[.2,.2,.6],[.8,.1,.1],[.1,.8,.1],[.1,.1,.8]]){const ids=mesh.indices.slice(f*3,f*3+3),p=[0,1,2].map(k=>ids.reduce((s,i,j)=>s+w[j]*mesh.positions[i*3+k],0)),ref=sample(p,variant,seed,f).color.map(x=>srgb(clamp(x))),o=tex(old,f,w),n=tex(a,f,w),g=[groups.all];if(p[2]>head)g.push(groups.face);if(mesh.kind==="boar"&&f>=mesh.parts[0].count)g.push(groups.dental);
 for(let k=0;k<3;k++){const e=Math.abs(o[k]-ref[k]),v=Math.abs(n[k]-ref[k]);ok(Number.isFinite(e)&&Number.isFinite(v),"finite error");for(const a of g){a.n++;a.old+=e;a.new+=v;a.oldMax=Math.max(a.oldMax,e);a.newMax=Math.max(a.newMax,v);}}}
 for(const g of Object.values(groups)){if(g.n){g.old/=g.n;g.new/=g.n;}}return {checks,groups,oldEmpty:old.emptyFaces,newEmpty:a.emptyFaces,oldScale:old.scale,newScale:a.scale};
}

// Rasterize shared UV charts, smooth tangent basis and isolated chart dilation.
export function bakeFaunaCharts(mesh,charts,pack,sample,{variant,seed}={}){
 const {size,pad,scale,rects}=pack,baseColor=new Uint8Array(size*size*3),normal=new Uint8Array(size*size*3),orm=new Uint8Array(size*size*3),owner=new Int32Array(size*size);owner.fill(-1);
 for(let i=0;i<size*size;i++){normal[i*3]=normal[i*3+1]=128;normal[i*3+2]=255;orm[i*3]=255;orm[i*3+1]=205;}
 const out={...mesh,positions:[],normals:[],colors:[],joints:[],weights:[],indices:[],uv:[],tangents:[],sourceVertices:[]},faceIndices=Array(mesh.indices.length),chartOfVertex=[];
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.max(1e-12,Math.hypot(...a))),slice=(a,i,n)=>a.slice(i*n,(i+1)*n),cl=x=>Math.max(0,Math.min(1,x)),srgb=x=>Math.round(255*(cl(x)<=.0031308?12.92*cl(x):1.055*cl(x)**(1/2.4)-.055)),blend=(a,b,c,u,v)=>a.map((x,i)=>x*(1-u-v)+b[i]*u+c[i]*v);
 let covered=0,filled=0,emptyFaces=0,overlapPixels=0;
 for(let k=0;k<charts.length;k++){const c=charts[k],r=rects[k],ids=new Map(),pixel=p=>[r.x+pad+.5+(p[0]-c.lo[0])*scale,r.y+pad+.5+(p[1]-c.lo[1])*scale],tangent=n=>unit(cross(c.v,n)),local=new Int32Array(r.w*r.h);local.fill(-1);const queue=[];
 for(const [i,xy] of c.vertices){const v=out.positions.length/3,n=slice(mesh.normals,i,3),t=tangent(n),p=pixel(xy);ids.set(i,v);out.positions.push(...slice(mesh.positions,i,3));out.normals.push(...n);out.colors.push(1,1,1);out.joints.push(...slice(mesh.joints,i,4));out.weights.push(...slice(mesh.weights,i,4));out.uv.push(p[0]/size,p[1]/size);out.tangents.push(...t,1);out.sourceVertices.push(i);chartOfVertex.push(k);}
 function write(x,y,m,u,v){const idx=y*size+x,li=(y-r.y)*r.w+x-r.x;if(local[li]>=0)return false;
 const ps=m.ids.map(i=>slice(mesh.positions,i,3)),ns=m.ids.map(i=>slice(mesh.normals,i,3)),p=blend(...ps,u,v),n=unit(blend(...ns,u,v)),t=unit(sub(blend(...ns.map(tangent),u,v),mul(n,dot(blend(...ns.map(tangent),u,v),n)))),bt=cross(n,t),s=sample(p,variant,seed,m.face),eps=.0015,hT=sample(add(p,mul(t,eps)),variant,seed,m.face).height,hB=sample(add(p,mul(bt,eps)),variant,seed,m.face).height,nn=unit([-(hT-s.height)/eps,-(hB-s.height)/eps,1]);
 for(let q=0;q<3;q++){baseColor[idx*3+q]=srgb(s.color[q]);normal[idx*3+q]=Math.round(255*(nn[q]*.5+.5));}orm[idx*3]=255;orm[idx*3+1]=Math.round(255*cl(s.roughness));orm[idx*3+2]=0;local[li]=idx;owner[idx]=k;queue.push(li);covered++;return true;}
 for(const m of c.members){for(let j=0;j<3;j++)faceIndices[m.face*3+j]=ids.get(m.ids[j]);const [a,b,c]=m.xy.map(pixel),den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);let hits=0;
 for(let y=Math.max(r.y,Math.floor(Math.min(a[1],b[1],c[1])));y<=Math.min(r.y+r.h-1,Math.ceil(Math.max(a[1],b[1],c[1])));y++)for(let x=Math.max(r.x,Math.floor(Math.min(a[0],b[0],c[0])));x<=Math.min(r.x+r.w-1,Math.ceil(Math.max(a[0],b[0],c[0])));x++){const u=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/den,v=1-u-((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/den;if(u>=-1e-9&&v>=-1e-9&&u+v<=1+1e-9){hits++;if(!write(x,y,m,u,v)&&Math.min(u,v,1-u-v)>1e-7)overlapPixels++;}}
 if(!hits)emptyFaces++;
 }
 // Extremely small charts can have no pixel centers inside; seed with one centroid.
 if(!queue.length){const m=c.members[0],p=pixel([0,1].map(q=>m.xy.reduce((s,v)=>s+v[q],0)/3));write(Math.floor(p[0]),Math.floor(p[1]),m,1/3,1/3);}
 // Multi-source dilation strictly within each allocated rectangle, no cross-chart copying.
 for(let h=0;h<queue.length;h++){const a=queue[h],x=a%r.w,y=Math.floor(a/r.w),src=local[a];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=r.w||yy>=r.h)continue;const b=yy*r.w+xx;if(local[b]>=0)continue;local[b]=src;queue.push(b);const i=(r.y+yy)*size+r.x+xx;for(const tex of [baseColor,normal,orm])tex.set(tex.subarray(src*3,src*3+3),i*3);owner[i]=k;filled++;}}
 }
 out.indices=faceIndices;
 return {mesh:out,size,pad,variant,seed,baseColor,normal,orm,owner,chartOfVertex,covered,filled,emptyFaces,overlapPixels,charts:charts.length,scale};
}
